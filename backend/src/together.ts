import type { Config } from './config.ts';
import { ApiError } from './errors.ts';
import { newPairingCode, sha256, type FamilyLimit, type FamilyRequest, type FamilyRoute, type FamilyRpc } from './family.ts';
import type { Identity } from './gateway.ts';
import { supportReplyPreview, type PushMessage, type PushSender } from './push.ts';
import type { SupportRelay } from './telegram.ts';
import { messageProblem } from './togetherFilter.ts';
import { backSchema, breakSchema, codeParamSchema, createGroupSchema, cursorSchema, idParamSchema, joinGroupSchema, leaveGroupSchema, muteSchema, reportSchema, sendMessageSchema, statusSchema } from './togetherSchemas.ts';

/**
 * OwnMinute Together routes, shared by the Fastify app and the production Edge Function, like family.ts.
 * Every route needs a verified account, and every database step is one server-role function
 * (supabase/migrations/202612300001_together.sql).
 */

const errors: Record<string, [number, string]> = {
  TOGETHER_NOT_MEMBER: [409, 'You are not in this group.'],
  TOGETHER_ALREADY_IN_GROUP: [409, 'You are already in a group.'],
  TOGETHER_CODE_INVALID: [404, 'This invite code is wrong or no longer works.'],
  TOGETHER_CANNOT_JOIN: [403, "You can't join this group."],
  TOGETHER_BANNED: [403, "You can't use groups."],
  TOGETHER_FULL: [409, 'This group is full.'],
  TOGETHER_START_INVALID: [400, 'Pick another start time.'],
  TOGETHER_NOT_ACTIVE: [409, 'The challenge is not running.'],
  TOGETHER_BREAK_RUNNING: [409, 'A break is already running.'],
  TOGETHER_NOT_CREATOR: [403, 'Only the creator can do this.'],
  TOGETHER_MESSAGE_NOT_FOUND: [404, 'This message is gone.'],
};

/** Maps database errors raised as `TOGETHER_*` messages; everything else is an outage. */
export function togetherDatabaseError(error: { message?: string } | null | undefined): ApiError {
  const code = error?.message && /^TOGETHER_[A-Z_]+$/.test(error.message) ? error.message : '';
  const known = errors[code];
  return known ? new ApiError(known[0], code, known[1]) : new ApiError(503, 'DATABASE_UNAVAILABLE', 'Groups are temporarily unavailable.');
}

type Target = { locale: 'uz' | 'ru' | 'en'; utcOffset: number };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (value: number) => String(value).padStart(2, '0');
/** The one push text the server writes itself: enough people joined, and when it starts on this person's clock. */
export function readyText({ locale, utcOffset }: Target, startsAt: string): string {
  const local = new Date(Date.parse(startsAt) + utcOffset * 60_000);
  const time = `${two(local.getUTCHours())}:${two(local.getUTCMinutes())}`;
  const day = `${two(local.getUTCDate())}.${two(local.getUTCMonth() + 1)}`;
  if (locale === 'uz') return `Guruh yig‘ildi! Boshlanishi: ${day}, soat ${time}.`;
  if (locale === 'ru') return `Группа собралась! Старт: ${day} в ${time}.`;
  return `Your group is ready! It starts on ${MONTHS[local.getUTCMonth()]} ${local.getUTCDate()} at ${time}.`;
}

type Written = { message: { id: number }; senderName: string; tokens: string[] };
type Options = { config: Config; rpc: FamilyRpc | null; limit: FamilyLimit; push: PushSender; forgetTokens: (tokens: string[]) => Promise<void>; relay: SupportRelay };

export function createTogetherApi({ config, rpc, limit, push, forgetTokens, relay }: Options) {
  const call = async (name: string, args: Record<string, unknown>) => {
    if (!rpc) throw new ApiError(503, 'TOGETHER_UNAVAILABLE', 'Groups are not available on this server.');
    return rpc(name, args);
  };
  const requireOpen = () => { if (config.TOGETHER_ENABLED !== 'true') throw new ApiError(503, 'TOGETHER_CLOSED', 'Groups are not open yet.'); };
  const requireClean = (...texts: string[]) => {
    if (texts.some((text) => messageProblem(text))) throw new ApiError(400, 'TOGETHER_TEXT_REFUSED', 'Links and offensive words are not allowed.');
  };
  // A missed push must never fail the request: the message is saved and the chat shows it.
  const notify = async (tokens: string[], message: PushMessage) => {
    if (!tokens.length) return;
    try {
      const gone = await push(tokens, message);
      if (gone.length) await forgetTokens(gone);
    } catch { /* Ignored. */ }
  };
  const data = { kind: 'together', url: '/together' };
  const written = async (result: unknown, body: string) => {
    const { message, senderName, tokens } = result as Written;
    await notify(tokens, { title: senderName, body: supportReplyPreview(body), data });
    return { status: 201, data: message };
  };

  const routes: FamilyRoute[] = [];
  const route = (method: FamilyRoute['method'], path: string, perMinute: number, run: (user: Identity, request: FamilyRequest) => ReturnType<FamilyRoute['run']>, body = false) => {
    const name = `${method.toLowerCase()}-${path.replace(/^\/v1\/together\/?/, '').replace(/:[a-z]+/g, 'id').replace(/\//g, '-') || 'root'}`;
    // `parent` is family.ts's word for a verified account.
    routes.push({ method, path, auth: 'parent', body, limit: perMinute, run: async (request) => {
      if (!request.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
      await limit(`edge:together:${name}:${(await sha256(`together-limit:${request.user.id}`)).slice(0, 40)}`, perMinute);
      return run(request.user, request);
    } });
  };
  const done = async (work: Promise<unknown>) => { await work; return { status: 204 }; };

  route('GET', '/v1/together', 60, async (user, request) => ({ data: await call('together_state', { p_user: user.id, p_after: cursorSchema.parse(request.query?.after ?? 0) }) }));
  route('GET', '/v1/together/messages', 30, async (user, request) => ({ data: await call('together_older', { p_user: user.id, p_before: cursorSchema.parse(request.query?.before ?? 0) }) }));
  route('POST', '/v1/together', 5, async (user, request) => {
    const body = createGroupSchema.parse(request.body);
    requireOpen(); requireClean(body.name, body.displayName);
    return { status: 201, data: await call('together_create', {
      p_user: user.id, p_display_name: body.displayName, p_name: body.name, p_starts_at: body.startsAt, p_min_people: body.minPeople,
      p_code: newPairingCode(), p_locale: body.locale, p_utc_offset: body.utcOffset, p_rules_version: body.rulesVersion,
    }) };
  }, true);
  route('GET', '/v1/together/invite/:code', 10, async (user, request) => {
    requireOpen();
    const parsed = codeParamSchema.safeParse(request.params);
    if (!parsed.success) throw togetherDatabaseError({ message: 'TOGETHER_CODE_INVALID' });
    return { data: await call('together_invite', { p_user: user.id, p_code: parsed.data.code }) };
  });
  route('POST', '/v1/together/join', 10, async (user, request) => {
    const body = joinGroupSchema.parse(request.body);
    requireOpen(); requireClean(body.displayName);
    const { view, ready } = await call('together_join', { p_user: user.id, p_display_name: body.displayName, p_code: body.code, p_locale: body.locale, p_utc_offset: body.utcOffset, p_rules_version: body.rulesVersion }) as
      { view: unknown; ready: null | { name: string; startsAt: string; targets: (Target & { tokens: string[] })[] } };
    if (ready) await Promise.all((ready.targets ?? []).map((target) => notify(target.tokens, { title: ready.name, body: readyText(target, ready.startsAt), data })));
    return { data: view };
  }, true);
  route('POST', '/v1/together/leave', 20, async (user, request) => done(call('together_leave', { p_user: user.id, p_group: leaveGroupSchema.parse(request.body).groupId })), true);
  route('POST', '/v1/together/messages', 20, async (user, request) => {
    const body = sendMessageSchema.parse(request.body);
    requireClean(body.body);
    return written(await call('together_send', { p_user: user.id, p_client: body.clientId, p_body: body.body }), body.body);
  }, true);
  route('POST', '/v1/together/status', 20, async (user, request) => done(call('together_status', { p_user: user.id, p_protected: statusSchema.parse(request.body).protected })), true);
  route('POST', '/v1/together/break', 10, async (user, request) => {
    const body = breakSchema.parse(request.body);
    requireClean(body.body);
    return written(await call('together_break', { p_user: user.id, p_group: body.groupId, p_break: body.breakId, p_seconds_ago: body.secondsAgo, p_body: body.body }), body.body);
  }, true);
  route('POST', '/v1/together/back', 10, async (user, request) => {
    const body = backSchema.parse(request.body);
    return done(call('together_back', { p_user: user.id, p_group: body.groupId, p_break: body.breakId, p_seconds_ago: body.secondsAgo }));
  }, true);
  route('POST', '/v1/together/report', 10, async (user, request) => {
    const report = await call('together_report', { p_user: user.id, p_message: reportSchema.parse(request.body).messageId }) as
      { reportId: string; posted: boolean; body: string; reporterName: string; reportedName: string; groupName: string };
    if (report.posted) return { status: 204 };
    // The report is saved either way. If Telegram is down this answers 503, and reporting again posts it.
    const telegramId = await relay.post([`🚩 Group report: ${report.groupName}`, `${report.reporterName} reported ${report.reportedName}:`, '', report.body, '', '↩️ Reply /delete to remove the message, or /ban to also remove the person from groups.'].join('\n'));
    return done(call('together_report_posted', { p_report: report.reportId, p_telegram: telegramId }));
  }, true);
  route('PUT', '/v1/together/blocks/:id', 20, async (user, request) => done(call('together_block', { p_user: user.id, p_member: idParamSchema.parse(request.params).id })));
  route('DELETE', '/v1/together/blocks/:id', 20, async (user, request) => done(call('together_unblock', { p_user: user.id, p_block: idParamSchema.parse(request.params).id })));
  route('DELETE', '/v1/together/members/:id', 20, async (user, request) => done(call('together_remove', { p_user: user.id, p_member: idParamSchema.parse(request.params).id })));
  route('PUT', '/v1/together/mute', 20, async (user, request) => done(call('together_mute', { p_user: user.id, p_muted: muteSchema.parse(request.body).muted })), true);

  // Until launch the server may run without the group tables; support replies and account exports must not depend on them.
  const optional = async <Result>(work: () => Promise<Result>): Promise<Result | null> => {
    if (!rpc) return null;
    try { return await work(); } catch (error) { if (config.TOGETHER_ENABLED === 'true') throw error; return null; }
  };
  return {
    routes,
    /** This person's groups, own messages and breaks for the account export. */
    exportFor: (user: Identity): Promise<unknown> => optional(() => call('together_export', { p_user: user.id })),
    /** The team's reply to a report post: what to answer in Telegram, or null when the post is not a report. */
    async moderate(telegramMessageId: number, text: string): Promise<string | null> {
      const action = /^\/(delete|ban)(?:@\w+)?\s*$/i.exec(text.trim())?.[1]?.toLowerCase() ?? 'help';
      const outcome = await optional(() => call('together_moderate', { p_telegram: telegramMessageId, p_action: action })) as { result: 'deleted' | 'banned' | 'help' } | null;
      if (!outcome) return null;
      if (outcome.result === 'deleted') return 'Message deleted.';
      return outcome.result === 'banned' ? 'Message deleted. This person can no longer use groups.' : 'Reply /delete or /ban to this report.';
    },
  };
}

import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test, type TestContext } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { buildApp } from '../src/app.ts';
import { readConfig } from '../src/config.ts';
import { createEdgeHandler } from '../src/edge.ts';
import { ApiError } from '../src/errors.ts';
import type { PushMessage } from '../src/push.ts';
import type { SupportRelay } from '../src/telegram.ts';
import { readyText, togetherDatabaseError } from '../src/together.ts';
import { messageProblem } from '../src/togetherFilter.ts';
import { fakeGateway } from './fixtures.js';

const RULES = '2027-01';
const T = Date.parse('2027-01-10T04:00:00Z');
/** A time after the fixed moment T. Groups start one day after it unless a test says otherwise. */
const at = (days: number, hours = 0) => new Date(T + days * 86_400_000 + hours * 3_600_000).toISOString();
const same = (value: string | null | undefined, expected: string) => assert.equal(value ? new Date(value).toISOString() : value, expected);
const USERS = Array.from({ length: 10 }, (_, index) => `${index}${index}${index}${index}${index}${index}${index}${index}-1111-4111-8111-111111111111`);
const [ANA, BEK, DINA, EMIR] = USERS as [string, string, string, string, ...string[]];

type Person = { memberId: string; name: string; status: string; breakEndsAt: string | null; breaks: number };
type Message = { id: number; clientId: string | null; memberId: string | null; name: string | null; kind: string; body: string | null; startsAt: string | null; createdAt: string };
type View = {
  serverTime: string; me: { memberId: string; muted: boolean } | null; people: Person[]; messages: Message[]; cursor: number; more: boolean; deletedIds: number[]; blocks: { id: string; name: string }[];
  group: { id: string; name: string; code: string | null; state: string; startsAt: string; endsAt: string | null; minPeople: number; moves: number; creatorMemberId: string } | null;
};
type Rpc = <Result = unknown>(name: string, args: Record<string, unknown>) => Promise<Result>;

type Sent = { message: Message; senderName: string; tokens: string[] };
const tokenOf = (user: string) => `ExponentPushToken[${user.slice(0, 8)}]`;

async function database(t: TestContext) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, raw_app_meta_data jsonb not null default '{}');
    create table auth.identities (user_id uuid not null references auth.users(id) on delete cascade, provider text not null, provider_id text not null);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid; $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
  `);
  for (const id of USERS) await db.query('insert into auth.users (id) values ($1)', [id]);
  const migrations = new URL('../../supabase/migrations/', import.meta.url);
  for (const file of (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(file, migrations), 'utf8'));
  // Same calling convention as Supabase's rpc(): named arguments, JSON values, the server role.
  const rpc: Rpc = async <Result>(name: string, args: Record<string, unknown>) => {
    const keys = Object.keys(args);
    try {
      await db.exec('set role service_role');
      const result = await db.query<{ result: Result }>(`select public.${name}(${keys.map((key, index) => `${key} => $${index + 1}`).join(', ')}) as result`, keys.map((key) => args[key]));
      return (result.rows[0]?.result ?? null) as Result;
    } finally { await db.exec('reset role'); }
  };
  let codes = 0;
  const create = (user: string, options: { now?: string; startsAt?: string; min?: number; name?: string } = {}) => rpc<View>('together_create', {
    p_user: user, p_display_name: `P${USERS.indexOf(user)}`, p_name: options.name ?? 'No Reels', p_starts_at: options.startsAt ?? at(1), p_min_people: options.min ?? 3,
    p_code: `ABCDEFG${'ABCDEFGHJ'[codes++]}`, p_locale: 'uz', p_utc_offset: 300, p_rules_version: RULES, p_now: options.now ?? at(0),
  });
  // Each join is a little later than the one before, as in real life.
  let joins = 0;
  const join = (user: string, code: string, now = at(0, 1 + joins++ / 100)) => rpc<{ view: View; ready: null | { name: string; startsAt: string; targets: { locale: string; utcOffset: number; tokens: string[] }[] } }>('together_join', {
    p_user: user, p_display_name: `P${USERS.indexOf(user)}`, p_code: code, p_locale: 'en', p_utc_offset: 0, p_rules_version: RULES, p_now: now,
  });
  const state = (user: string, now: string, after = 0) => rpc<View>('together_state', { p_user: user, p_after: after, p_now: now });
  const leave = (user: string, group: string, now: string) => rpc('together_leave', { p_user: user, p_group: group, p_now: now });
  /** Ana's group with Bek and Dina, gathering until at(1). */
  const three = async () => {
    const view = await create(ANA);
    await join(BEK, view.group!.code!); await join(DINA, view.group!.code!);
    return view.group!;
  };
  const send = (user: string, body: string, now: string, client = crypto.randomUUID() as string) => rpc<Sent>('together_send', { p_user: user, p_client: client, p_body: body, p_now: now });
  const takeBreak = (user: string, group: string, now: string, options: { id?: string; ago?: number } = {}) => rpc<Sent>('together_break', { p_user: user, p_group: group, p_break: options.id ?? crypto.randomUUID(), p_seconds_ago: options.ago ?? 0, p_body: 'I need a day', p_now: now });
  const back = (user: string, group: string, id: string, now: string, ago = 0) => rpc('together_back', { p_user: user, p_group: group, p_break: id, p_seconds_ago: ago, p_now: now });
  const status = (user: string, isProtected: boolean, now: string) => rpc('together_status', { p_user: user, p_protected: isProtected, p_now: now });
  const phone = (user: string) => db.query("insert into public.support_push_tokens (token, user_id, platform) values ($1, $2, 'ios')", [tokenOf(user), user]);
  /** Reports Bek's message and links it to Telegram post 900. */
  const report = async (reporter: string, message: number, now: string, telegram = 900) => {
    const made = await rpc<{ reportId: string; posted: boolean; body: string; reporterName: string; reportedName: string; groupName: string }>('together_report', { p_user: reporter, p_message: message, p_now: now });
    await rpc('together_report_posted', { p_report: made.reportId, p_telegram: telegram });
    return made;
  };
  const moderate = (telegram: number, action: string, now: string) => rpc<{ result: string } | null>('together_moderate', { p_telegram: telegram, p_action: action, p_now: now });
  return { db, rpc, create, join, state, leave, three, send, takeBreak, back, status, phone, report, moderate };
}
const person = (view: View, name: string) => view.people.find((item) => item.name === name)!;
const kinds = (view: View) => view.messages.map((message) => message.kind);

test('a group starts when enough people joined', async (t) => {
  const { create, join, state } = await database(t);
  const created = await create(ANA);
  assert.equal(created.group?.state, 'gathering');
  assert.equal(created.group?.code, 'ABCDEFGA');
  assert.equal(created.me?.memberId, created.group?.creatorMemberId);
  assert.equal((await join(BEK, 'ABCDEFGA')).ready, null);
  const last = await join(DINA, 'ABCDEFGA');
  assert.equal(last.ready?.targets.length, 3);
  assert.equal(last.ready?.name, 'No Reels');
  same(last.ready?.startsAt, at(1));
  assert.equal((await join(EMIR, 'ABCDEFGA')).ready, null);

  assert.equal((await state(BEK, at(0, 23))).group?.state, 'gathering');
  const active = await state(BEK, at(1, 1));
  assert.equal(active.group?.state, 'active');
  assert.equal(active.group?.code, null);
  same(active.group?.endsAt, at(15));
  same(active.serverTime, at(1, 1));
  assert.deepEqual(active.people.map((person) => person.name), ['P0', 'P1', 'P2', 'P3']);
  assert.equal(kinds(active).at(-1), 'started');
  same(active.messages.at(-1)?.createdAt, at(1));
  const finished = await state(BEK, at(15));
  assert.equal(finished.group?.state, 'finished');
  assert.equal(kinds(finished).at(-1), 'finished');
});

test('the start moves by a day, and the group closes after seven moves', async (t) => {
  const { create, state } = await database(t);
  await create(ANA);
  const once = await state(ANA, at(1));
  assert.equal(once.group?.moves, 1);
  same(once.group?.startsAt, at(2));
  same(once.messages.at(-1)?.startsAt, at(2));
  // Nobody opens the group for a week: one request goes through every step that was due.
  const view = await state(ANA, at(8, 1));
  assert.equal(view.group?.state, 'closed');
  assert.equal(view.group?.moves, 7);
  assert.equal(kinds(view).filter((kind) => kind === 'moved').length, 7);
  assert.equal(kinds(view).filter((kind) => kind === 'closed').length, 1);
  const order = view.messages.map((message) => Date.parse(message.createdAt));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  const ids = view.messages.map((message) => message.id);
  assert.deepEqual(ids, [...ids].sort((a, b) => a - b));
});

test('leaving at the last minute counts', async (t) => {
  const { three, leave, state } = await database(t);
  const group = await three();
  await leave(DINA, group.id, at(0, 23));
  const view = await state(ANA, at(1, 1));
  assert.equal(view.group?.state, 'gathering');
  assert.equal(view.group?.moves, 1);
  same(view.group?.startsAt, at(2));
});

test('a leave after the start does not undo it, even when nobody looked in between', async (t) => {
  const { three, leave, state } = await database(t);
  const group = await three();
  await leave(DINA, group.id, at(1, 2));
  assert.deepEqual(kinds(await state(ANA, at(1, 3))).slice(-2), ['started', 'left']);
});

test('codes stop at the start, and at eight people', async (t) => {
  const { three, join, create, rpc } = await database(t);
  const group = await three();
  const invite = await rpc<Record<string, unknown>>('together_invite', { p_user: EMIR, p_code: group.code, p_now: at(0, 2) });
  assert.deepEqual({ ...invite, startsAt: new Date(String(invite.startsAt)).toISOString() }, { name: 'No Reels', creatorName: 'P0', startsAt: at(1), people: 3, minPeople: 3 });
  for (const user of USERS.slice(3, 8)) await join(user, group.code!);
  await assert.rejects(join(USERS[8]!, group.code!), /TOGETHER_FULL/);
  await assert.rejects(rpc('together_invite', { p_user: USERS[8], p_code: 'ZZZZZZZZ', p_now: at(0) }), /TOGETHER_CODE_INVALID/);
  const other = await create(USERS[8]!, { min: 2 });
  await join(USERS[9]!, other.group!.code!);
  await assert.rejects(join(USERS[9]!, group.code!, at(1, 1)), /TOGETHER_ALREADY_IN_GROUP|TOGETHER_CODE_INVALID/);
  await assert.rejects(rpc('together_invite', { p_user: EMIR, p_code: group.code, p_now: at(1, 1) }), /TOGETHER_CODE_INVALID/);
});

test('someone who left on their own may come back before the start', async (t) => {
  const { three, leave, join, db } = await database(t);
  const group = await three();
  await leave(BEK, group.id, at(0, 2));
  assert.equal((await join(BEK, group.code!, at(0, 3))).view.people.length, 3);
  assert.equal((await db.query('select 1 from public.together_members where user_id = $1', [BEK])).rows.length, 1);
});

test('one group at a time, but a finished group does not hold anyone', async (t) => {
  const { three, create, state } = await database(t);
  const group = await three();
  await assert.rejects(create(ANA), /TOGETHER_ALREADY_IN_GROUP/);
  const next = await create(ANA, { now: at(15, 1), startsAt: at(16) });
  assert.notEqual(next.group?.id, group.id);
  const old = await state(BEK, at(15, 2));
  assert.equal(old.group?.id, group.id);
  assert.deepEqual(old.people.map((person) => person.name), ['P0', 'P1', 'P2']);
});

test('a start must be ahead and within 15 days', async (t) => {
  const { create } = await database(t);
  await assert.rejects(create(ANA, { startsAt: at(0) }), /TOGETHER_START_INVALID/);
  await assert.rejects(create(ANA, { startsAt: at(15, 1) }), /TOGETHER_START_INVALID/);
});

test('the oldest member takes over, and an empty group disappears', async (t) => {
  const { three, leave, state, db } = await database(t);
  const group = await three();
  const bek = (await state(BEK, at(0, 2))).me!.memberId;
  await leave(ANA, group.id, at(0, 3));
  assert.equal((await state(DINA, at(0, 4))).group?.creatorMemberId, bek);
  await db.query('delete from auth.users where id = $1', [BEK]);
  const view = await state(DINA, at(0, 5));
  assert.equal(view.group?.creatorMemberId, view.me?.memberId);
  await leave(DINA, group.id, at(0, 6));
  assert.equal((await db.query('select 1 from public.together_groups')).rows.length, 0);
});

test('an account deletion that empties a group removes the group', async (t) => {
  const { create, db } = await database(t);
  await create(ANA);
  await db.query('delete from auth.users where id = $1', [ANA]);
  assert.equal((await db.query('select 1 from public.together_groups')).rows.length, 0);
});

test('leaving an old group never touches the new one', async (t) => {
  const { three, leave, create, state } = await database(t);
  const old = await three();
  await leave(ANA, old.id, at(0, 2));
  const next = await create(ANA, { now: at(0, 3) });
  await leave(ANA, old.id, at(0, 4));
  assert.equal((await state(ANA, at(0, 5))).group?.id, next.group?.id);
  const none = await state(EMIR, at(0, 5));
  assert.deepEqual([none.group, none.me, none.people, none.messages], [null, null, [], []]);
});

test('nobody but the server role can read or call anything', async (t) => {
  const { db } = await database(t);
  const tables = (await db.query<{ name: string }>("select tablename as name from pg_tables where schemaname = 'public' and tablename like 'together%'")).rows;
  assert.equal(tables.length, 7);
  const functions = (await db.query<{ name: string }>("select p.oid::regprocedure::text as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'api_private') and p.proname like 'together%'")).rows;
  assert.ok(functions.length >= 6);
  for (const role of ['anon', 'authenticated']) {
    for (const { name } of tables) {
      const allowed = await db.query<{ ok: boolean }>("select has_table_privilege($1, 'public.' || $2, 'select, insert, update, delete') as ok", [role, name]);
      assert.equal(allowed.rows[0]?.ok, false, `${role} ${name}`);
    }
    for (const { name } of functions) assert.equal((await db.query<{ ok: boolean }>("select has_function_privilege($1, $2::regprocedure, 'execute') as ok", [role, name])).rows[0]?.ok, false, `${role} ${name}`);
  }
});

test('messages arrive in order, once, and only for the group', async (t) => {
  const { three, send, state, rpc } = await database(t);
  await three();
  const client = crypto.randomUUID();
  const first = await send(BEK, 'Salom', at(0, 2), client);
  assert.deepEqual([first.message.kind, first.message.body, first.message.name, first.senderName, first.message.clientId], ['text', 'Salom', 'P1', 'P1', client]);
  const again = await send(BEK, 'Salom', at(0, 2), client);
  assert.equal(again.message.id, first.message.id);
  assert.deepEqual(again.tokens, []);
  for (let index = 0; index < 230; index++) await send(ANA, `m${index}`, at(0, 3));

  const newest = await state(DINA, at(0, 4));
  assert.equal(newest.messages.length, 100);
  assert.equal(newest.messages.at(-1)?.body, 'm229');
  assert.equal(newest.cursor, newest.messages.at(-1)?.id);
  assert.equal(newest.more, true);
  const older = await rpc<{ messages: Message[]; more: boolean }>('together_older', { p_user: DINA, p_before: newest.messages[0]!.id, p_now: at(0, 4) });
  assert.deepEqual([older.messages.length, older.messages.at(-1)?.body, older.more], [100, 'm129', true]);
  const next = await state(DINA, at(0, 4), older.messages[0]!.id);
  assert.deepEqual([next.messages.length, next.messages[0]?.body, next.more], [100, 'm31', true]);
  const end = await state(DINA, at(0, 4), newest.cursor);
  assert.deepEqual([end.messages, end.cursor, end.more], [[], newest.cursor, false]);

  await assert.rejects(send(EMIR, 'hi', at(0, 4)), /TOGETHER_NOT_MEMBER/);
  await assert.rejects(rpc('together_older', { p_user: EMIR, p_before: 999, p_now: at(0, 4) }), /TOGETHER_NOT_MEMBER/);
});

test('pushes skip the sender, the muted and people who blocked the sender', async (t) => {
  const { three, join, send, rpc, state, phone } = await database(t);
  const group = await three();
  const emir = (await join(EMIR, group.code!)).view;
  for (const user of [ANA, BEK, DINA, EMIR]) await phone(user);
  assert.deepEqual((await send(ANA, 'one', at(0, 3))).tokens.sort(), [BEK, DINA, EMIR].map(tokenOf).sort());
  await rpc('together_mute', { p_user: BEK, p_muted: true });
  assert.equal((await state(BEK, at(0, 3))).me?.muted, true);
  await rpc('together_block', { p_user: DINA, p_member: person(emir, 'P0').memberId });
  assert.deepEqual((await send(ANA, 'two', at(0, 4))).tokens, [tokenOf(EMIR)]);
});

test('blocking hides messages but not the status, and can be undone', async (t) => {
  const { three, send, state, rpc } = await database(t);
  await three();
  await send(BEK, 'rude', at(0, 3));
  const before = await state(ANA, at(0, 3));
  await rpc('together_block', { p_user: ANA, p_member: person(before, 'P1').memberId });
  await rpc('together_block', { p_user: ANA, p_member: person(before, 'P1').memberId });
  await assert.rejects(rpc('together_block', { p_user: ANA, p_member: before.me!.memberId }), /TOGETHER_NOT_MEMBER/);
  const blocked = await state(ANA, at(0, 4));
  assert.ok(!blocked.messages.some((message) => message.body === 'rude'));
  assert.equal(blocked.cursor, before.cursor);
  assert.equal(person(blocked, 'P1').status, 'in');
  assert.deepEqual(blocked.blocks.map((block) => block.name), ['P1']);
  assert.ok((await state(DINA, at(0, 4))).messages.some((message) => message.body === 'rude'));
  await rpc('together_unblock', { p_user: DINA, p_block: blocked.blocks[0]!.id });
  assert.equal((await state(ANA, at(0, 4))).blocks.length, 1);
  await rpc('together_unblock', { p_user: ANA, p_block: blocked.blocks[0]!.id });
  assert.ok((await state(ANA, at(0, 4))).messages.some((message) => message.body === 'rude'));
});

test('a break counts once and ends by itself', async (t) => {
  const { three, takeBreak, back, state, phone } = await database(t);
  const group = await three();
  await phone(ANA);
  const id = crypto.randomUUID();
  const sent = await takeBreak(BEK, group.id, at(2), { id });
  assert.deepEqual([sent.message.kind, sent.message.body, sent.senderName, sent.tokens], ['break', 'I need a day', 'P1', [tokenOf(ANA)]]);
  assert.deepEqual((await takeBreak(BEK, group.id, at(2, 1), { id })).tokens, []);
  await assert.rejects(takeBreak(BEK, group.id, at(2, 5)), /TOGETHER_BREAK_RUNNING/);
  const during = person(await state(ANA, at(2, 5)), 'P1');
  assert.deepEqual([during.status, during.breaks], ['break', 1]);
  same(during.breakEndsAt, at(3));
  const after = await state(ANA, at(3, 1));
  assert.deepEqual([person(after, 'P1').status, person(after, 'P1').breaks, person(after, 'P1').breakEndsAt], ['in', 1, null]);
  assert.deepEqual(kinds(after).slice(-3), ['started', 'break', 'back']);
  // Early return: the group sees it once, and a late or repeated "back" changes nothing.
  const second = crypto.randomUUID();
  await takeBreak(BEK, group.id, at(4), { id: second });
  await back(BEK, group.id, second, at(4, 3));
  await back(BEK, group.id, second, at(4, 4));
  await back(BEK, group.id, crypto.randomUUID(), at(4, 4));
  const early = await state(ANA, at(4, 5));
  assert.deepEqual([person(early, 'P1').status, person(early, 'P1').breaks], ['in', 2]);
  assert.equal(kinds(early).filter((kind) => kind === 'back').length, 2);
  await takeBreak(BEK, group.id, at(4, 6));
});

test('nobody comes back from a break after leaving, being removed or being banned', async (t) => {
  for (const way of ['leave', 'remove', 'ban'] as const) {
    const { three, takeBreak, leave, rpc, send, report, moderate, state, db } = await database(t);
    const group = await three();
    const { message } = await send(BEK, 'rude', at(1, 1));
    await report(ANA, message.id, at(1, 2));
    await takeBreak(BEK, group.id, at(2));
    if (way === 'leave') await leave(BEK, group.id, at(2, 1));
    if (way === 'remove') await rpc('together_remove', { p_user: ANA, p_member: person(await state(ANA, at(2)), 'P1').memberId, p_now: at(2, 1) });
    if (way === 'ban') await moderate(900, 'ban', at(2, 1));
    const lines = kinds(await state(ANA, at(4)));
    assert.deepEqual([way, lines.includes('back'), lines.at(-1)], [way, false, 'left']);
    same((await db.query<{ ended_at: string }>('select ended_at from public.together_breaks')).rows[0]?.ended_at, at(2, 1));
  }
});

test('late and wrongly dated breaks are safe', async (t) => {
  const { three, takeBreak, back, state, leave, create, join } = await database(t);
  const group = await three();
  await assert.rejects(takeBreak(BEK, group.id, at(0, 5)), /TOGETHER_NOT_ACTIVE/);
  await takeBreak(BEK, group.id, at(5), { ago: 172_800 });
  const late = await state(ANA, at(5));
  assert.deepEqual(kinds(late).slice(-2), ['break', 'back']);
  assert.deepEqual([person(late, 'P1').status, person(late, 'P1').breaks], ['in', 1]);
  // A phone clock that runs ahead cannot date a break in the future, nor before the start.
  await takeBreak(DINA, group.id, at(5), { ago: -99_999 });
  same(person(await state(ANA, at(5)), 'P2').breakEndsAt, at(6));
  await takeBreak(ANA, group.id, at(5), { ago: 999_999 });
  assert.deepEqual([person(await state(ANA, at(5)), 'P0').status, person(await state(ANA, at(5)), 'P0').breaks], ['in', 1]);
  const times = (await state(ANA, at(5))).messages.map((message) => Date.parse(message.createdAt));
  assert.deepEqual(times, [...times].sort((x, y) => x - y));
  const id = crypto.randomUUID();
  await takeBreak(BEK, group.id, at(6), { id });
  await back(BEK, group.id, id, at(6, 2), -500);
  assert.equal(person(await state(ANA, at(6, 2)), 'P1').status, 'in');
  // After the end nobody can start one, but one from before the end still counts.
  await assert.rejects(takeBreak(BEK, group.id, at(15, 2)), /TOGETHER_NOT_ACTIVE/);
  await takeBreak(BEK, group.id, at(15, 2), { ago: 4 * 3600 });
  assert.equal(person(await state(ANA, at(15, 2)), 'P1').breaks, 3);
  // Sent late, after moving on to another group: only the old group is named, and nothing changes.
  await leave(BEK, group.id, at(16));
  const next = await create(EMIR, { now: at(16), startsAt: at(17), min: 2 });
  await join(BEK, next.group!.code!, at(16, 1));
  await assert.rejects(takeBreak(BEK, group.id, at(18)), /TOGETHER_NOT_MEMBER/);
  await assert.rejects(back(BEK, group.id, id, at(18)), /TOGETHER_NOT_MEMBER/);
  assert.equal(person(await state(EMIR, at(18)), 'P1').breaks, 0);
});

test('status follows the last report', async (t) => {
  const { three, status, state } = await database(t);
  await three();
  await status(BEK, false, at(0, 3));
  assert.equal(person(await state(ANA, at(0, 4)), 'P1').status, 'unprotected');
  await status(BEK, true, at(0, 5));
  assert.equal(person(await state(ANA, at(2, 4)), 'P1').status, 'in');
  assert.equal(person(await state(ANA, at(2, 6)), 'P1').status, 'unseen');
  await status(EMIR, true, at(0, 5));
});

test('reports lead to delete and ban', async (t) => {
  const { three, send, report, moderate, state, create, db } = await database(t);
  await three();
  const { message } = await send(BEK, 'very rude', at(0, 3));
  const made = await report(ANA, message.id, at(0, 4));
  assert.deepEqual([made.body, made.reporterName, made.reportedName, made.groupName, made.posted], ['very rude', 'P0', 'P1', 'No Reels', false]);
  assert.equal((await report(ANA, message.id, at(0, 4))).posted, true);
  assert.equal(await moderate(123, 'delete', at(0, 5)), null);
  assert.equal((await moderate(900, 'hello', at(0, 5)))?.result, 'help');
  assert.equal((await moderate(900, 'delete', at(0, 5)))?.result, 'deleted');
  const view = await state(DINA, at(0, 6));
  assert.ok(!view.messages.some((item) => item.id === message.id));
  assert.deepEqual(view.deletedIds, [message.id]);
  assert.equal((await db.query<{ body: string }>('select body from public.together_reports')).rows[0]?.body, 'very rude');
  assert.equal((await moderate(900, 'ban', at(0, 7)))?.result, 'banned');
  assert.equal((await state(BEK, at(0, 8))).group, null);
  assert.equal(kinds(await state(ANA, at(0, 8))).at(-1), 'left');
  await assert.rejects(create(BEK, { now: at(0, 9) }), /TOGETHER_BANNED/);
  await assert.rejects(report(ANA, 999_999, at(0, 9)), /TOGETHER_MESSAGE_NOT_FOUND/);
  await assert.rejects(report(BEK, message.id, at(0, 9)), /TOGETHER_NOT_MEMBER/);
});

test('only the creator removes people, and a removed or blocked person cannot come back', async (t) => {
  const { three, rpc, state, join, leave } = await database(t);
  const group = await three();
  const view = await state(ANA, at(0, 2));
  const remove = (user: string, name: string) => rpc('together_remove', { p_user: user, p_member: person(view, name).memberId, p_now: at(0, 3) });
  await assert.rejects(remove(BEK, 'P2'), /TOGETHER_NOT_CREATOR/);
  await assert.rejects(remove(ANA, 'P0'), /TOGETHER_NOT_MEMBER/);
  await remove(ANA, 'P2');
  assert.equal((await state(DINA, at(0, 4))).group, null);
  await assert.rejects(join(DINA, group.code!, at(0, 5)), /TOGETHER_CANNOT_JOIN/);
  await rpc('together_block', { p_user: ANA, p_member: person(view, 'P1').memberId });
  await leave(BEK, group.id, at(0, 5));
  await assert.rejects(join(BEK, group.code!, at(0, 6)), /TOGETHER_CANNOT_JOIN/);
});

test('old data disappears, also for groups nobody opens', async (t) => {
  const { create, three, send, report, state, status, db } = await database(t);
  await create(EMIR);
  await three();
  const { message } = await send(BEK, 'rude', at(0, 3));
  await report(ANA, message.id, at(0, 4));
  await create(USERS[8]!, { now: at(38), startsAt: at(39) });
  const states = await db.query<{ state: string }>('select state from public.together_groups order by created_at, state');
  assert.deepEqual(states.rows.map((row) => row.state).sort(), ['finished', 'gathering']);
  // Finished at at(15), so it is gone after at(45); the report outlives the group and goes after 90 days.
  await status(USERS[8]!, true, at(46));
  assert.equal((await state(ANA, at(46))).group, null);
  assert.equal((await db.query('select 1 from public.together_reports')).rows.length, 1);
  await db.query('update public.together_reports set created_at = $1', [at(0)]);
  await status(USERS[8]!, true, at(91));
  assert.equal((await db.query('select 1 from public.together_reports')).rows.length, 0);
});

test('a group is gone 30 days after its end, also for the people who still look at it', async (t) => {
  const { three, send, report, moderate, state, create, rpc, db } = await database(t);
  await three();
  const { message } = await send(BEK, 'private', at(1, 1));
  await report(ANA, message.id, at(1, 2));
  // Finished at at(15).
  assert.equal((await state(ANA, at(44))).messages.some((item) => item.body === 'private'), true);
  assert.deepEqual([(await state(ANA, at(45, 1))).group, (await state(ANA, at(45, 1))).messages], [null, []]);
  assert.equal((await db.query('select 1 from public.together_messages')).rows.length, 0);
  await assert.rejects(rpc('together_older', { p_user: BEK, p_before: 999, p_now: at(45, 1) }), /TOGETHER_NOT_MEMBER/);
  await create(BEK, { now: at(45, 2), startsAt: at(46) });
  assert.equal((await moderate(900, 'ban', at(46)))?.result, 'banned');
  // Looking at any group is enough to clear out old reports and other people's old groups.
  await create(ANA, { now: at(46), startsAt: at(47), min: 2 });
  await db.query('update public.together_reports set created_at = $1', [at(0)]);
  await state(ANA, at(91));
  assert.equal((await db.query('select 1 from public.together_reports')).rows.length, 0);
});

test('a ban works when the old group is due for deletion', async (t) => {
  const { three, send, report, moderate } = await database(t);
  await three();
  const { message } = await send(BEK, 'rude', at(1, 1));
  await report(ANA, message.id, at(1, 2));
  assert.equal((await moderate(900, 'ban', at(50)))?.result, 'banned');
});

test('deleting an account removes its messages, breaks, blocks and membership', async (t) => {
  const { three, send, takeBreak, rpc, state, db } = await database(t);
  const group = await three();
  await send(BEK, 'mine', at(1, 1));
  await takeBreak(BEK, group.id, at(2));
  await rpc('together_block', { p_user: BEK, p_member: person(await state(BEK, at(2)), 'P0').memberId });
  await db.query('delete from auth.users where id = $1', [BEK]);
  for (const table of ['breaks', 'blocks']) assert.equal((await db.query(`select 1 from public.together_${table}`)).rows.length, 0, table);
  const view = await state(ANA, at(2, 1));
  assert.ok(!view.messages.some((message) => message.name === 'P1'));
  assert.deepEqual(view.people.map((item) => item.name), ['P0', 'P2']);
});

test("the export holds only the person's own messages", async (t) => {
  const { three, send, takeBreak, rpc } = await database(t);
  const group = await three();
  await send(BEK, 'mine', at(1, 1)); await send(ANA, 'theirs', at(1, 1));
  await takeBreak(BEK, group.id, at(2));
  const data = await rpc<{ groups: { name: string; displayName: string }[]; messages: { body: string }[]; breaks: unknown[] }>('together_export', { p_user: BEK });
  assert.deepEqual([data.groups.map((item) => [item.name, item.displayName]), data.messages.map((item) => item.body), data.breaks.length], [[['No Reels', 'P1']], ['mine', 'I need a day'], 1]);
  assert.deepEqual(await rpc('together_export', { p_user: EMIR }), { groups: [], messages: [], breaks: [] });
});

// --- Routes -------------------------------------------------------------------------------------

/** What the app sends for a break (src/translations/together.ts). The filter must never refuse them. */
const breakPhrases = [
  "I couldn't control myself today. I'm taking a 1-day break and coming back tomorrow.",
  "Men bugun o'zimni tuta olmadim. 1 kunlik tanaffus olaman va ertaga qaytaman.",
  '\u0421\u0435\u0433\u043e\u0434\u043d\u044f \u044f \u043d\u0435 \u043c\u043e\u0433\u0443 \u0443\u0434\u0435\u0440\u0436\u0430\u0442\u044c\u0441\u044f. \u0411\u0435\u0440\u0443 \u043f\u0435\u0440\u0435\u0440\u044b\u0432 \u043d\u0430 1 \u0434\u0435\u043d\u044c \u0438 \u0432\u0435\u0440\u043d\u0443\u0441\u044c \u0437\u0430\u0432\u0442\u0440\u0430.',
];
const WEBHOOK_SECRET = 'webhook-secret-0123456789abcdef';
const env = { NODE_ENV: 'test', SUPABASE_URL: 'https://project.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'public-test-key', SUPABASE_SECRET_KEY: 'server-test-secret' };

async function server(t: TestContext, options: { enabled?: boolean; failPush?: boolean } = {}) {
  const data = await database(t);
  const togetherRpc = async (name: string, args: Record<string, unknown>) => {
    try { return await data.rpc(name, args); } catch (error) { throw togetherDatabaseError(error as { message?: string }); }
  };
  const pushes: { tokens: string[]; message: PushMessage }[] = [], posts: string[] = [], replies: string[] = [], support: string[] = [], forgotten: string[] = [];
  const telegram = { down: false };
  const relay: SupportRelay = {
    configured: true,
    post: async (text) => { if (telegram.down) throw new ApiError(503, 'SUPPORT_UNAVAILABLE', 'Down.'); posts.push(text); return 900 + posts.length; },
    reply: async (_chat, _message, text) => { replies.push(text); },
    acknowledge: async () => undefined, isTeamChat: (id) => id === -1001, verifyWebhook: (secret) => secret === WEBHOOK_SECRET,
  };
  const gateway = fakeGateway({
    authenticate: async (token) => { const id = USERS[Number(token)]; if (!id) throw new ApiError(401, 'INVALID_TOKEN', 'Invalid token.'); return { id, email: null, token }; },
    getProfile: async () => ({ displayName: '', updatedAt: null }),
    forgetSupportPushTokens: async (tokens) => { forgotten.push(...tokens); },
    listSupportPushTokens: async () => [],
    findSupportThread: async (id) => id === 77 ? ANA : null,
    addSupportMessage: async (_user, sender, body) => { support.push(body); return { id: 1, sender, body, createdAt: '' }; },
  });
  const config = readConfig({ ...env, ...(options.enabled === false ? {} : { TOGETHER_ENABLED: 'true' }) });
  const handler = createEdgeHandler(config, async () => undefined, gateway, relay, async (tokens, message) => {
    if (options.failPush) throw new Error('push down');
    pushes.push({ tokens, message }); return tokens.slice(0, 1);
  }, null, null, async () => undefined, togetherRpc);
  const base = 'https://project.supabase.co/functions/v1/focusup-api';
  const api = async (who: number | null, method: string, path: string, body?: unknown) => {
    const response = await handler(new Request(base + path, { method, headers: { ...(who === null ? {} : { Authorization: `Bearer ${who}` }), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }));
    const text = await response.text();
    return { status: response.status, json: text ? JSON.parse(text) : null };
  };
  const team = (text: string, to = 901) => handler(new Request(base + '/v1/support/telegram', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': WEBHOOK_SECRET },
    body: JSON.stringify({ message: { message_id: 5000, chat: { id: -1001 }, text, reply_to_message: { message_id: to } } }),
  }));
  const person = { displayName: 'Ana', locale: 'uz', utcOffset: 300, rulesVersion: RULES };
  const create = (who: number, extra: object = {}) => api(who, 'POST', '/v1/together', { ...person, displayName: `P${who}`, name: 'No Reels', startsAt: new Date(Date.now() + 86_400_000).toISOString(), minPeople: 2, ...extra });
  const join = (who: number, code: string) => api(who, 'POST', '/v1/together/join', { ...person, displayName: `P${who}`, code });
  const say = (who: number, body: string) => api(who, 'POST', '/v1/together/messages', { clientId: crypto.randomUUID(), body });
  return { ...data, api, team, create, join, say, pushes, posts, replies, support, forgotten, telegram, config, gateway, togetherRpc };
}

test('from an invite to a chat through the API', async (t) => {
  const { api, create, join, say, pushes, phone, forgotten } = await server(t);
  await phone(ANA); await phone(BEK);
  assert.equal((await api(null, 'GET', '/v1/together')).status, 401);
  assert.equal((await api(0, 'GET', '/v1/together')).json.group, null);
  const created = await create(0);
  assert.equal(created.status, 201);
  const code: string = created.json.group.code;
  assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
  const typed = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
  assert.deepEqual([(await api(1, 'GET', `/v1/together/invite/${typed}`)).json.creatorName, (await api(1, 'GET', '/v1/together/invite/zzzz')).status], ['P0', 404]);
  const joined = await join(1, typed);
  assert.equal(joined.status, 200);
  assert.equal(joined.json.people.length, 2);
  // Two people were enough: both hear when it starts.
  assert.equal(pushes.length, 2);
  assert.deepEqual([pushes[0]!.message.title, pushes[0]!.message.data], ['No Reels', { kind: 'together', url: '/together' }]);
  pushes.length = 0;
  const sent = await say(0, '  Salom  ');
  assert.deepEqual([sent.status, sent.json.body], [201, 'Salom']);
  assert.deepEqual(pushes, [{ tokens: [tokenOf(BEK)], message: { title: 'P0', body: 'Salom', data: { kind: 'together', url: '/together' } } }]);
  assert.ok(forgotten.includes(tokenOf(BEK)));
  const view = (await api(1, 'GET', '/v1/together?after=0')).json as View;
  assert.equal(view.messages.at(-1)?.body, 'Salom');
  assert.deepEqual((await api(1, 'GET', `/v1/together?after=${view.cursor}`)).json.messages, []);
  assert.equal((await api(1, 'GET', `/v1/together/messages?before=${view.cursor}`)).json.messages.length, 1);
  assert.equal((await api(1, 'GET', '/v1/together?after=-3')).status, 400);
  assert.equal((await create(1)).json.error.code, 'TOGETHER_ALREADY_IN_GROUP');
  const exported = await api(0, 'GET', '/v1/me/export');
  assert.deepEqual(exported.json.together.messages.map((item: { body: string }) => item.body), ['Salom']);
});

test('the smaller routes reach the group', async (t) => {
  const { api, create, join, say, db } = await server(t);
  const group = (await create(0)).json.group;
  const bek = (await join(1, group.code)).json.me.memberId as string;
  await join(2, group.code);
  assert.equal((await api(1, 'PUT', '/v1/together/mute', { muted: true })).status, 204);
  assert.equal((await api(1, 'POST', '/v1/together/status', { protected: false })).status, 204);
  assert.equal((await api(0, 'PUT', `/v1/together/blocks/${bek}`)).status, 204);
  await say(1, 'hidden');
  let view = (await api(0, 'GET', '/v1/together')).json as View;
  assert.equal(person(view, 'P1').status, 'unprotected');
  assert.ok(!view.messages.some((message) => message.body === 'hidden'));
  assert.equal((await api(0, 'DELETE', `/v1/together/blocks/${view.blocks[0]!.id}`)).status, 204);
  assert.equal((await api(1, 'POST', '/v1/together/break', { groupId: group.id, breakId: crypto.randomUUID(), secondsAgo: 0, body: breakPhrases[0] })).json.error.code, 'TOGETHER_NOT_ACTIVE');
  await db.query("update public.together_groups set starts_at = now() - interval '1 hour'");
  const breakId = crypto.randomUUID();
  for (const phrase of breakPhrases.slice(0, 1)) assert.equal((await api(1, 'POST', '/v1/together/break', { groupId: group.id, breakId, secondsAgo: 60, body: phrase })).status, 201);
  assert.equal((await api(1, 'POST', '/v1/together/back', { groupId: group.id, breakId, secondsAgo: 0 })).status, 204);
  assert.equal((await api(1, 'DELETE', `/v1/together/members/${bek}`)).status, 403);
  assert.equal((await api(0, 'DELETE', `/v1/together/members/${bek}`)).status, 204);
  assert.equal((await api(2, 'POST', '/v1/together/leave', { groupId: group.id })).status, 204);
  view = (await api(0, 'GET', '/v1/together')).json as View;
  assert.deepEqual(view.people.map((item) => item.name), ['P0']);
});

test('ordinary text passes, links and slurs do not', async (t) => {
  for (const ok of ['soat 9.30 da', 'bugun.ertaga', '3.5 soat', 'zo\u2018r!', 'ok.me too', 'cool.app bor', 'a.b.c', '9.30/10.30', 'uka.top shuni', 'ha/yo\u2018q', 'tamom.', ...breakPhrases]) assert.equal(messageProblem(ok), null, ok);
  for (const bad of ['https://a.b', 'www.site.uz', 't.me/abc', 'kir: example.com', 'EXAMPLE.COM/x', 'site.link/abc', 'go to evil.com.', 'bit.ly.', 'evil.com.Kir', 'site.com.ua', 'a@b.com.', 'youtu.be/dQw4', 'casino.top/win', 'mysite.xyz']) assert.equal(messageProblem(bad), 'link', bad);
  assert.equal(messageProblem('You WHORE!'), 'words');
  const { create, say } = await server(t);
  assert.equal((await create(0, { name: 'www.spam.com' })).json.error.code, 'TOGETHER_TEXT_REFUSED');
  await create(0);
  assert.deepEqual([(await say(0, 'https://spam.com')).status, (await say(0, 'x'.repeat(501))).status, (await say(0, '   ')).status, (await say(0, 'x'.repeat(500))).status], [400, 400, 400, 201]);
});

test('a closed server starts nothing new but lets people leave', async (t) => {
  const { create, join, api } = await server(t, { enabled: false });
  assert.deepEqual([(await create(0)).json.error.code, (await join(0, 'ABCDEFGH')).status, (await api(0, 'GET', '/v1/together/invite/ABCDEFGH')).status], ['TOGETHER_CLOSED', 503, 503]);
  assert.equal((await api(0, 'POST', '/v1/together/leave', { groupId: crypto.randomUUID() })).status, 204);
});

test('reports reach the team, and its commands work', async (t) => {
  const { create, join, say, api, team, posts, replies, support, telegram } = await server(t);
  const code = (await create(0)).json.group.code;
  await join(1, code);
  const id = (await say(1, 'very rude')).json.id;
  telegram.down = true;
  assert.equal((await api(0, 'POST', '/v1/together/report', { messageId: id })).status, 503);
  telegram.down = false;
  assert.equal((await api(0, 'POST', '/v1/together/report', { messageId: id })).status, 204);
  assert.equal((await api(0, 'POST', '/v1/together/report', { messageId: id })).status, 204);
  assert.equal(posts.length, 1);
  for (const part of ['No Reels', 'P1', 'very rude', '/delete', '/ban']) assert.ok(posts[0]!.includes(part), part);
  assert.equal((await team('ok, looking')).status, 200);
  assert.match(replies.at(-1)!, /\/delete/);
  await team('/delete@VaqtimBot');
  assert.deepEqual((await api(0, 'GET', '/v1/together')).json.deletedIds, [id]);
  await team('/ban');
  assert.equal((await create(1)).json.error.code, 'TOGETHER_BANNED');
  assert.deepEqual(support, []);
  await team('Hello from support', 77);
  assert.deepEqual(support, ['Hello from support']);
});

test('a failed push does not fail sending', async (t) => {
  const { create, join, say, phone } = await server(t, { failPush: true });
  await phone(ANA); await phone(BEK);
  assert.equal((await join(1, (await create(0)).json.group.code)).status, 200);
  assert.equal((await say(0, 'hi')).status, 201);
});

test('the start is written in each phone\'s language and time', () => {
  const startsAt = '2027-01-11T22:30:00Z';
  assert.match(readyText({ locale: 'uz', utcOffset: 300 }, startsAt), /12\.01.*03:30/);
  assert.match(readyText({ locale: 'ru', utcOffset: 180 }, startsAt), /12\.01.*01:30/);
  assert.match(readyText({ locale: 'en', utcOffset: -300 }, startsAt), /Jan 11.*17:30/);
});

test('Fastify serves the same routes', async (t) => {
  const { config, gateway, togetherRpc } = await server(t);
  const app = await buildApp(config, gateway, null, null, async () => undefined, togetherRpc); t.after(() => app.close());
  const headers = { authorization: 'Bearer 0' };
  const created = await app.inject({ method: 'POST', url: '/v1/together', headers, payload: { displayName: 'Ana', name: 'No Reels', startsAt: new Date(Date.now() + 86_400_000).toISOString(), minPeople: 2, locale: 'en', utcOffset: 0, rulesVersion: RULES } });
  assert.equal(created.statusCode, 201);
  const view = await app.inject({ method: 'GET', url: '/v1/together?after=1', headers });
  assert.equal(view.json().group.id, created.json().group.id);
  assert.equal((await app.inject({ method: 'GET', url: '/v1/together' })).statusCode, 401);
});

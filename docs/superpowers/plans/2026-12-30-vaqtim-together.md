# Vaqtim Together Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Friends form a group of 2 to 8, leave short videos together for 14 days, talk in a group chat, and can take a one-day break that the group sees.

**Architecture:** New Postgres tables, changed only by server-role functions, behind new routes shared by the Fastify app and the Edge Function (the `family.ts` pattern). There is no server timer: every request first brings the group up to date from the clock. The app asks for news while the chat is open, gets a push otherwise, and keeps an ordered outbox so breaks and leaving work offline.

**Tech Stack:** Expo SDK 58, React Native 0.88, expo-router, zustand, i18next; Supabase Postgres and Edge Functions, Fastify, zod 4; Expo push; Telegram bot; Cloudflare Pages Functions. Tests: jest (app), node:test with PGlite (backend).

**Spec:** `docs/superpowers/specs/2026-12-30-vaqtim-together-design.md`

## Global Constraints

- Read `AGENTS.md` first. Its section 2 rules win over this plan.
- Work on branch `feat/together`, created from `feat/hide-family`, in its own worktree. The main checkout holds someone else's uncommitted price changes; never touch, stage or commit them. Copy this plan and the spec into the worktree. Never stage `founder/`.
- `TOGETHER_ENABLED` is `false` in the app and on the server when this work ends. With it off, nothing of this feature shows.
- No deploy, migration on a real project, store build or over-the-air update. Each needs the owner's OK.
- No native code changes and no new packages (`expo-crypto`, `expo-linking` and `expo-clipboard` are already installed).
- The app never waits for the group server outside the group screens. A group error never blocks launch, Home, Protect, the browser or a break.
- Every user-facing text exists in uz, ru and en, in `src/translations/together.ts` under the key `together`.
- No message text, person name or group name in analytics, logs or error reports. Group screens sit inside `PostHogMaskView`.
- Values: 2 to 8 people, default minimum 3, 14 days of 24 hours, start moves by 24 hours at most 7 times, break 24 hours, "Not seen" after 48 hours, message 1 to 500 characters, names 1 to 40 characters, group data kept 30 days after the end, reports 90 days.
- UI uses `src/theme` and `src/components/ui.tsx`, works in light and dark mode and on a 320-point-wide phone.
- Jest runs only `**/__tests__/**/*.test.ts`, and the project has no component renderer: a `.test.tsx` file would silently never run. Screen decisions therefore live in plain `.ts` modules, which the tests call; the screens only draw them. Static drawing can be checked with `react-dom/server`, as in `src/features/subscription/__tests__/proScreen.test.ts`.
- Before each commit: the task's own tests, plus `npm run typecheck` and `npm run lint` (app tasks) or `npm run backend:check` (backend tasks).

## Review Focus

1. A "leave" or "break" sent late, after the person already joined another group, must change only the old group (Tasks 2 and 6).
2. A phone with a wrong clock must still show the right day and break end, and must not post a break dated in the future (Tasks 2 and 5).
3. A group nobody opens for weeks must go through all its due steps in one request, and must still be deleted later (Tasks 1 and 2).
4. When a break ends with Vaqtim closed, friends must see "In", not "Not protected" (Task 6).
5. Ordinary text such as "soat 9.30 da", "bugun.ertaga" or "3.5 soat" must not be refused as a link (Task 3).

## Files

| File | Responsibility |
|---|---|
| `supabase/migrations/202612300001_together.sql` | Tables, settling, all `together_*` functions, retention |
| `backend/src/togetherSchemas.ts` | zod bodies |
| `backend/src/togetherFilter.ts` | Links and word list |
| `backend/src/together.ts` | Routes, pushes, Telegram reports |
| `backend/test/together.test.ts` | Database and route tests |
| `src/services/together/types.ts`, `logic.ts` | Server types; pure rules (phase, day, results, invite codes, polling) |
| `src/store/togetherStore.ts` | Cached group, outbox, seen id, waiting invite |
| `src/services/together/sync.ts` | Refresh, outbox sending, status reports, group actions |
| `src/features/together/` | Screen pieces, chat hook, invite catcher |
| `src/app/together/` | `index`, `create`, `join`, `break`, `rules` |
| `src/app/onboarding/together.tsx` | Solo or group |
| `website/src/content/invite.ts`, `website/functions/g/[code].ts` | Invite page |
| `src/translations/together.ts` | Texts |

---

### Task 1: Database: groups, start, joining and leaving

**Files:**
- Create: `supabase/migrations/202612300001_together.sql`
- Create: `backend/test/together.test.ts`

**Interfaces:**
- Produces, all `security definer`, `search_path = ''`, returning jsonb, executable by `service_role` only, with a last argument `p_now timestamptz default now()` so tests can move time:
  - `together_create(p_user uuid, p_display_name text, p_name text, p_starts_at timestamptz, p_min_people int, p_code text, p_locale text, p_utc_offset int, p_rules_version text, p_now)` returns the view
  - `together_invite(p_user, p_code, p_now)` returns `{name, creatorName, startsAt, people, minPeople}`
  - `together_join(p_user, p_display_name, p_code, p_locale, p_utc_offset, p_rules_version, p_now)` returns `{view, ready}`; `ready` is null, or `{name, startsAt, targets: [{locale, utcOffset, tokens}]}` when this join reached the minimum
  - `together_leave(p_user, p_group uuid, p_now)` returns null
  - `together_state(p_user, p_after bigint, p_now)` returns the view
  - `api_private.together_settle(p_group uuid, p_now)` returns the group row
- The view is `TogetherView` in Task 5, field for field. `p_utc_offset` is minutes east of UTC.
- Errors are raised as messages: `TOGETHER_BANNED`, `TOGETHER_ALREADY_IN_GROUP`, `TOGETHER_CODE_INVALID`, `TOGETHER_CANNOT_JOIN`, `TOGETHER_FULL`, `TOGETHER_START_INVALID`.

**Tables** (in `public`, RLS on, no policies, everything revoked from `anon` and `authenticated`, as in `202611080001_family.sql`):

| Table | Columns beyond an id and `created_at` |
|---|---|
| `together_groups` | `name`, `code` unique, `state` (`gathering`, `active`, `finished`, `closed`), `starts_at`, `ends_at`, `min_people`, `moves`, `creator_member_id`, `ended_at` |
| `together_members` | `group_id`, `user_id`, `display_name`, `locale`, `utc_offset`, `rules_version`, `joined_at`, `left_at`, `removed`, `muted`, `protected`, `reported_at`; unique `(group_id, user_id)`; unique `(user_id) where left_at is null` |
| `together_messages` | bigint identity id, `group_id`, `member_id`, `client_id uuid`, `kind`, `body`, `meta jsonb`, `deleted_at`; unique `(member_id, client_id)`; index `(group_id, id)` |
| `together_breaks` | `id uuid` made on the phone, `member_id`, `starts_at`, `ends_at`, `ended_at` |
| `together_reports` | `message_id` (set null on delete), `reporter_id` (set null), `reported_user_id` (cascade), `body`, `telegram_message_id` unique; unique `(message_id, reporter_id)` |
| `together_blocks` | `user_id`, `blocked_user_id`, `name`; unique pair |
| `together_bans` | `user_id` primary key |

Everything that names a user or a group cascades on delete, except where noted. Message kinds: `text`, `break`, `joined`, `left`, `started`, `moved`, `back`, `finished`, `closed`. Only `text` and `break` have a body.

**Settling.** Lock the group row `for update`, then repeat until nothing is due at `p_now`, always taking the earliest due event, and writing its line with `created_at` set to the event's time:

1. `gathering` and `starts_at <= p_now`: count members with `left_at is null`. At least `min_people`: `active`, `ends_at = starts_at + 14 days`, line `started`. Fewer and `moves < 7`: `starts_at + 24 hours`, `moves + 1`, line `moved` with `meta = {"startsAt": …}`. Fewer and `moves = 7`: `closed`, `ended_at = starts_at`, line `closed`.
2. A break with `ended_at is null` and `ends_at <= p_now`: `ended_at = ends_at`, line `back`.
3. `active` and `ends_at <= p_now`: `finished`, `ended_at = ends_at`, line `finished`.

Afterwards, if `creator_member_id` is not a current member, the current member with the oldest `joined_at` takes over. Every function that reads or changes a group settles it first, so a join or a leave can never slip in between a due start and its count.

**Other rules:**
- Create and join first set `left_at` on the person's membership in a `finished` or `closed` group (no line). A membership in a `gathering` or `active` group raises `TOGETHER_ALREADY_IN_GROUP`.
- `p_starts_at` must be after `p_now` and at most 15 days ahead, else `TOGETHER_START_INVALID` (the app limits it to 14 local days).
- A code works only while the group is `gathering`. Unknown or started: `TOGETHER_CODE_INVALID`. Removed earlier, or blocked by the creator: `TOGETHER_CANNOT_JOIN`. Eight members: `TOGETHER_FULL`. Someone who left on their own may come back; the same row is reused.
- Creating and joining set `protected = true` and `reported_at = p_now`.
- Leaving a group one is not in does nothing. When no current member is left, the group is deleted; an `after delete` trigger on members does the same after an account deletion.
- `people` in the view: members with `left_at is null`, plus, in a `finished` group, those with `left_at >= ended_at`, so results stay complete. The view shows `code` only while `gathering`.

- [ ] **Step 1: Write the failing tests** in `backend/test/together.test.ts`. Copy the `database()` helper of `family.test.ts` with eight users and an `rpc(name, args)` that lets database errors through. `at(days, hours = 0)` is a time after a fixed start `T`; groups below start at `at(1)` with a minimum of 3 unless noted.

```ts
test('a group starts when enough people joined', …)
  // create + 2 joins → second join: ready.targets.length === 3; first join: ready === null
  // state at at(0,23): group.state === 'gathering', group.code set
  // state at at(1,1): 'active', code === null, endsAt === at(15), kinds end with 'started'
test('the start moves by a day, and the group closes after seven moves', …)
  // one member only; one state call at at(8,1), nothing in between (Review Focus 3)
  // state 'closed', moves === 7, seven 'moved' lines, one 'closed', ids and createdAt both ascending
test('leaving at the last minute counts', …)
  // 3 joined, one leaves at at(0,23) → at at(1,1) still 'gathering', moves === 1, startsAt === at(2)
test('codes stop at the start, and at eight people', …)
  // join after the start → /TOGETHER_CODE_INVALID/; the ninth person → /TOGETHER_FULL/
test('one group at a time, but a finished group does not hold anyone', …)
  // second create while gathering → /TOGETHER_ALREADY_IN_GROUP/
  // after at(15,1) create works; for the others the old group still lists all 3 people
test('the oldest member takes over, and an empty group disappears', …)
  // creator leaves → group.creatorMemberId === second member
  // deleting the creator's auth.users row gives the same result; all leave → 0 rows in together_groups
test('leaving an old group never touches the new one', …) // Review Focus 1
test('nobody but the server role can read or call anything', …)
  // as authenticated: select on each table and each function → /permission denied/
```

- [ ] **Step 2: Run** `cd backend && node --import tsx --test test/together.test.ts`. Expected: FAIL, `function public.together_create(...) does not exist`.
- [ ] **Step 3: Write the migration** as specified above. Leave `people[].status`, breaks and blocks in the view at `'in'`, `0` and `[]` for now; Task 2 fills them.
- [ ] **Step 4: Run** the same command and `npm run test:database`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): add group tables, start rule and joining`.

### Task 2: Database: chat, breaks, status, moderation and retention

**Files:** Modify the Task 1 migration (it is not deployed anywhere) and `backend/test/together.test.ts`.

**Interfaces:**
- Consumes: `api_private.together_settle`, the tables and the view from Task 1.
- Produces, with the same conventions:
  - `together_send(p_user, p_client uuid, p_body text, p_now)` returns `{message, senderName, tokens}`
  - `together_older(p_user, p_before bigint, p_now)` returns `{messages, more}`
  - `together_status(p_user, p_protected boolean, p_now)`
  - `together_break(p_user, p_group, p_break uuid, p_seconds_ago int, p_body, p_now)` returns `{message, senderName, tokens}`
  - `together_back(p_user, p_group, p_break, p_seconds_ago, p_now)`
  - `together_remove(p_user, p_member uuid, p_now)`, `together_mute(p_user, p_muted boolean)`
  - `together_block(p_user, p_member)`, `together_unblock(p_user, p_block uuid)`
  - `together_report(p_user, p_message bigint, p_now)` returns `{reportId, posted, body, reporterName, reportedName, groupName}`
  - `together_report_posted(p_report uuid, p_telegram bigint)`
  - `together_moderate(p_telegram bigint, p_action text, p_now)` returns null for an unknown post, else `{result: 'deleted' | 'banned' | 'help'}`
  - `together_export(p_user)` returns `{groups, messages, breaks}`, only this person's own rows
- New errors: `TOGETHER_NOT_MEMBER`, `TOGETHER_NOT_ACTIVE`, `TOGETHER_BREAK_RUNNING`, `TOGETHER_NOT_CREATOR`, `TOGETHER_MESSAGE_NOT_FOUND`.

**Rules:**
- Messages in the view: `p_after = 0` gives the newest 100, otherwise the oldest 100 after that id; ascending, with `cursor` = highest id looked at (hidden ones included) and `more`. `deletedIds` lists the newest 100 ids with `deleted_at` set.
- `tokens`: from `support_push_tokens`, for current members except the sender, the muted, and people who blocked the sender. A repeated `p_client` or `p_break` returns the first message with `tokens: []`.
- `text` and `break` messages of a blocked person are left out for the one who blocked them; the person's status still shows.
- Status, first match wins: `break` (a break is running), `unseen` (`reported_at` older than 48 hours), `unprotected`, `in`.
- A break starts at `p_now - p_seconds_ago`; negative seconds count as 0, and a start before the group's start counts as the group's start. A start after the challenge's end, or a group that never started, raises `TOGETHER_NOT_ACTIVE`. It ends 24 hours after it starts. Overlap with another break of the same person raises `TOGETHER_BREAK_RUNNING`. After inserting, settle again, so a break delivered two days late gets its `back` line at once.
- `together_back` ends the break at `p_now - p_seconds_ago`, never before its start, and writes `back`. An unknown or ended break is a quiet no-op.
- `together_moderate`: `delete` sets `deleted_at` and empties the body; `ban` also adds to `together_bans` and ends the current membership with a `left` line; anything else returns `help`.
- `api_private.together_cleanup(p_now)`, called by create, join and status: settles up to 20 groups that are overdue (`gathering` with `starts_at < p_now`, `active` with `ends_at < p_now`), deletes up to 20 groups with `ended_at` older than 30 days and up to 50 reports older than 90 days. It uses `for update skip locked`.

- [ ] **Step 1: Write the failing tests**

```ts
test('messages arrive in order, once, and only for the group', …)
  // same client id twice → one row, second tokens === []; 230 messages: after=0 → newest 100;
  // together_older(before=first id) → previous 100, more === true; an outsider → /TOGETHER_NOT_MEMBER/
test('pushes skip the sender, the muted and people who blocked the sender', …)
test('a break counts once and ends by itself', …)
  // break at at(2) → status 'break', breakEndsAt === at(3); state at at(3,1) → 'in', breaks === 1, line 'back'
  // a second break during the first → /TOGETHER_BREAK_RUNNING/; same id again → no error, one row
test('late and wrongly dated breaks are safe', …) // Review Focus 2
  // secondsAgo = 172800 at at(5) → starts at(3), 'break' line then 'back' line, status 'in'
  // secondsAgo = -99999 → starts at p_now; start in 'gathering' → /TOGETHER_NOT_ACTIVE/
  // a break and a back for a group left earlier → /TOGETHER_NOT_MEMBER/, and the new group is unchanged
test('status follows the last report', …) // false → 'unprotected'; 48 h without a report → 'unseen'
test('reports lead to delete and ban', …)
  // deleted: body gone, id in deletedIds; banned: membership ended, create → /TOGETHER_BANNED/
  // the report keeps its copy of the text; unknown telegram id → null; 'hello' → 'help'
test('only the creator removes people, and a removed or blocked person cannot come back', …)
test('old data disappears, also for groups nobody opens', …) // Review Focus 3
  // gathering group untouched; a stranger's create at at(40) → that group is 'closed' and deleted
  // reports older than 90 days are deleted
test('deleting an account removes its messages, breaks, blocks and membership', …)
test('the export holds only the person\'s own messages', …)
```

- [ ] **Step 2: Run** the Task 1 command. Expected: the new tests FAIL with "does not exist".
- [ ] **Step 3: Implement** the functions and complete the view.
- [ ] **Step 4: Run** `npm run backend:check` in the repository root. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): add chat, breaks, reports and retention`.

### Task 3: Server routes

**Files:**
- Create: `backend/src/together.ts`, `backend/src/togetherSchemas.ts`, `backend/src/togetherFilter.ts`
- Modify: `backend/src/family.ts` (`createFamilyRpc(config, toError = familyDatabaseError)`; `FamilyRequest` gains `query?: Record<string, string>`), `backend/src/app.ts`, `backend/src/edge.ts`, `backend/src/config.ts`, `supabase/functions/focusup-api/index.ts`, `backend/.env.example`
- Test: `backend/test/together.test.ts`

**Interfaces:**
- Consumes: the functions of Tasks 1 and 2; `newPairingCode()`, `matchFamilyPath`, `FamilyRoute`, `FamilyRpc` from `family.ts`; `PushSender` and `supportReplyPreview` from `push.ts`.
- Produces:
  - `createTogetherApi(options: { config: Config; rpc: FamilyRpc | null; limit: FamilyLimit; push: PushSender; forgetTokens: (tokens: string[]) => Promise<void>; relay: SupportRelay }): { routes: FamilyRoute[]; exportFor(user: Identity): Promise<unknown>; moderate(telegramMessageId: number, text: string): Promise<string | null> }`
  - `togetherDatabaseError(error): ApiError`, `messageProblem(text: string): 'link' | 'words' | null`, `readyText(target: { locale: 'uz' | 'ru' | 'en'; utcOffset: number }, name: string, startsAt: string): string`
  - Config `TOGETHER_ENABLED: 'true' | 'false'`, default `'false'`
- `buildApp` and `createEdgeHandler` build the API from the arguments they already take, plus one new last argument `togetherRpc` for tests.

| Route | Body | Per minute | Answer |
|---|---|---|---|
| `GET /v1/together?after=` | | 60 | 200 view |
| `GET /v1/together/messages?before=` | | 30 | 200 `{messages, more}` |
| `POST /v1/together` | `{displayName, name, startsAt, minPeople, locale, utcOffset, rulesVersion}` | 5 | 201 view |
| `GET /v1/together/invite/:code` | | 10 | 200 |
| `POST /v1/together/join` | `{displayName, code, locale, utcOffset, rulesVersion}` | 10 | 200 view |
| `POST /v1/together/leave` | `{groupId}` | 20 | 204 |
| `POST /v1/together/messages` | `{clientId, body}` | 20 | 201 message |
| `POST /v1/together/status` | `{protected}` | 20 | 204 |
| `POST /v1/together/break` | `{groupId, breakId, secondsAgo, body}` | 10 | 201 message |
| `POST /v1/together/back` | `{groupId, breakId, secondsAgo}` | 10 | 204 |
| `POST /v1/together/report` | `{messageId}` | 10 | 204 |
| `PUT /v1/together/blocks/:id` (member), `DELETE` (block) | | 20 | 204 |
| `DELETE /v1/together/members/:id` | | 20 | 204 |
| `PUT /v1/together/mute` | `{muted}` | 20 | 204 |

**Decisions:**
- All routes use `auth: 'parent'` (a verified account). While `TOGETHER_ENABLED` is not `'true'`, create, invite and join answer 503 `TOGETHER_CLOSED`; the rest keep working, so nobody gets stuck in a group.
- Codes go through the transform of `claimSchema` (spaces, dashes and lower case allowed). `rulesVersion` is `z.literal('2027-01')`. `secondsAgo` is an integer from -86400 to 2592000.
- `messageProblem` runs on messages, break texts, group names and display names; a problem is 400 `TOGETHER_TEXT_REFUSED`. Links: `http://`, `https://`, `www.`, `t.me/`, or a word, a dot and one of `com net org ru uz io me app dev ly link site online info gg tv co`, followed by the end, a space or `/`. Words: whole-word match after lower-casing and unifying apostrophes, from three short arrays in the file.
- Pushes go out with `data: { kind: 'together', url: '/together' }`. Messages and breaks: title = sender's name, body = `supportReplyPreview(body)`. Minimum reached: title = group name, body = `readyText`. Push errors are swallowed; dead tokens go to `forgetTokens`.
- A report is stored, then posted: group, reported person, text, "Reply /delete or /ban". If the post fails, answer 503 and keep the row; reporting again posts it. An already posted report answers 204 without a second post.
- In the Telegram webhook, `togetherApi.moderate` runs before the support-thread lookup. It accepts `/delete` and `/ban`, with or without `@BotName`. A non-null result is sent with `relay.reply`, and the webhook stops there.
- `GET /v1/me/export` gains `together`. Deleting an account needs nothing extra (cascades and the trigger).

- [ ] **Step 1: Write the failing tests**, through `createEdgeHandler` with the real database, a recording `push` and a fake relay:

```ts
test('invite to chat through the API', …)
  // create 201 → join with 'abcd-efgh' style code 200 → message 201 → GET shows it; push recorded once
  // with title = the sender's name; without a token → 401
test('text checks', …)
  for (const ok of ['soat 9.30 da', 'bugun.ertaga', '3.5 soat', 'zo‘r!', ...breakPhrases]) assert.equal(messageProblem(ok), null) // Review Focus 5
  for (const bad of ['https://a.b', 'www.site.uz', 't.me/abc', 'kir: example.com', 'example.com/x']) assert.equal(messageProblem(bad), 'link')
  // 501 characters → 400 VALIDATION_ERROR; only spaces → 400
test('closed server', …) // TOGETHER_ENABLED unset: create 503 TOGETHER_CLOSED, leave still 204
test('reports and team commands', …)
  // report → one post; report again → still one; relay failing → 503, next try posts
  // webhook reply '/delete@VaqtimBot' → message gone; '/ban' → create 403; 'ok' → help text sent
  // a reply to a support post still reaches the support chat
test('a failed push does not fail sending', …)
test('readyText', …) // uz, ru, en; startsAt 04:00Z with utcOffset 300 shows 09:00
test('Fastify serves the same routes', …) // create and GET through buildApp().inject
```

`breakPhrases` are the three sentences in Task 8.

- [ ] **Step 2: Run** the test file. Expected: FAIL, cannot find `../src/together.ts`.
- [ ] **Step 3: Implement.** Error statuses: `NOT_MEMBER` 409, `ALREADY_IN_GROUP` 409, `CODE_INVALID` 404, `CANNOT_JOIN` 403, `BANNED` 403, `FULL` 409, `START_INVALID` 400, `NOT_ACTIVE` 409, `BREAK_RUNNING` 409, `NOT_CREATOR` 403, `MESSAGE_NOT_FOUND` 404.
- [ ] **Step 4: Run** `npm run backend:check`, then `npx --yes deno@2.9.6 check --config supabase/functions/focusup-api/deno.json supabase/functions/focusup-api/index.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): add group routes, pushes and reports`.

### Task 4: Break on the phone

**Files:**
- Modify: `src/services/protection/types.ts` (`kind?: 'break' | 'post' | 'group'`), `engine.ts`, `controller.ts`, `src/store/wellbeingStore.ts`, `src/app/native-app/[appId].tsx`, `src/app/temporary-access.tsx`
- Test: `src/services/protection/__tests__/groupBreak.test.ts`, `src/store/__tests__/groupBreakRestore.test.ts`

**Interfaces:**
- Produces: `GROUP_BREAK_MINUTES = 1440` and `runningGroupBreak(temporary: TemporaryAccess | null, now?: number): TemporaryAccess | null` in `engine.ts`; `startGroupBreak(platform: SocialAppId): Promise<TemporaryAccess>` in `controller.ts`. `endTemporaryAccess()` already ends any kind.

**Decisions:**
- 1440 minutes is allowed only for the kind `group`; everything else keeps the 120-minute limit, in `createTemporaryAccess` and in the store's restore check. The id starts with `group-`.
- `usableTemporary` lets `group` through without Pro, but not while Hard Mode covers that app. Turning Hard Mode on during a group break therefore closes the app at once.
- `startGroupBreak` throws `supervised`, `strictActive`, `nativeUnavailable`, `selectProtectedApp` (the app is not blocked now) or `groupBreakRunning`, checked like in `startPostMode`. It does not count as a post or a Pro break.
- `startPostMode` and `startTemporaryAccess` throw `groupBreakRunning` while any group break runs, also for the same app, because either would cut the day short. Both screens show `together.breakRunning` for that error.

- [ ] **Step 1: Write the failing tests**

```ts
it('lasts a day, without Pro', …)
  // createTemporaryAccess('instagram', 1440, 5, now, 'group').endsAt === now + 86_400_000
  // protectionReason → 'temporary'; buildNativePlan(...).temporary equals it
it('keeps 120 minutes for everything else', …) // 1440 with 'break' and 'post' → RangeError
it('gives way to Hard Mode', …) // strict covering instagram, isPro true → reason 'strict', plan.temporary null
it('blocks Post mode and breaks while it runs', …) // both reject with 'groupBreakRunning', temporary unchanged
it('needs a blocked app and no strict schedule', …)
it('survives a restart', …) // a persisted 24 h 'group' is kept; a 24 h 'break' is dropped; 25 h 'group' is dropped
```

- [ ] **Step 2: Run** `npx jest groupBreak`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest src/services/protection src/store`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): allow a one-day group break for one app`.

### Task 5: App types, pure rules and API client

**Files:**
- Create: `src/services/together/types.ts`, `src/services/together/logic.ts`, `src/services/together/__tests__/logic.test.ts`
- Modify: `src/services/backend/client.ts`, `src/services/backend/types.ts` (`AccountExport.together?: unknown`), `src/config/release.ts` (`TOGETHER_ENABLED: boolean = false`)

**Interfaces:** Produces:

```ts
export type TogetherState = 'gathering' | 'active' | 'finished' | 'closed';
export type TogetherKind = 'text' | 'break' | 'joined' | 'left' | 'started' | 'moved' | 'back' | 'finished' | 'closed';
export type TogetherMessage = { id: number; clientId: string | null; memberId: string | null; name: string | null; kind: TogetherKind; body: string | null; startsAt: string | null; createdAt: string };
export type TogetherPerson = { memberId: string; name: string; status: 'in' | 'break' | 'unprotected' | 'unseen'; breakEndsAt: string | null; breaks: number };
export type TogetherGroup = { id: string; name: string; code: string | null; state: TogetherState; startsAt: string; endsAt: string | null; minPeople: number; moves: number; creatorMemberId: string };
export type TogetherView = { serverTime: string; group: TogetherGroup | null; me: { memberId: string; muted: boolean } | null; people: TogetherPerson[]; messages: TogetherMessage[]; cursor: number; more: boolean; deletedIds: number[]; blocks: { id: string; name: string }[] };

// logic.ts
export function phaseAt(group: TogetherGroup, now: number): 'gathering' | 'starting' | 'active' | 'finished' | 'closed';
export function challengeDay(group: TogetherGroup, now: number): number;          // 1..14
export function daysHeld(breaks: number): number;                                 // max(0, 14 - breaks)
export function startDate(dayOffset: number, time: string, now: Date): Date;      // local day, 1..14
export function inviteCode(text: string): string | null;
export function inviteLink(code: string): string;                                 // https://vaqtim.pages.dev/g/ABCD2345
export function pollDelay(lastActivityAt: number, now: number): 4000 | 15000;
export function mergeTogether(current: TogetherMessage[], view: Pick<TogetherView, 'messages' | 'deletedIds'>): TogetherMessage[];
export function unreadCount(messages: TogetherMessage[], seenId: number, myMemberId: string): number;
```

`now` is always the server's clock: phone time plus the offset from the last answer's `serverTime`. `phaseAt` returns `starting` when a cached `gathering` group is past its start, because only the server knows whether it started; it returns `finished` once `endsAt` has passed, also offline.

Client methods, one per route of Task 3: `getTogether(after)`, `getOlderTogether(before)`, `createTogether(body)`, `getTogetherInvite(code)`, `joinTogether(body)`, `leaveTogether(groupId)`, `sendTogetherMessage(clientId, body)`, `reportTogetherStatus(isProtected)`, `sendTogetherBreak(body)`, `sendTogetherBack(body)`, `reportTogetherMessage(messageId)`, `blockTogetherMember(memberId)`, `unblockTogether(blockId)`, `removeTogetherMember(memberId)`, `muteTogether(muted)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('counts days from the start', …) // start+0 → 1; +23h59m → 1; +24h → 2; +14d-1ms → 14; later → 14
it('knows the phase without the server', …) // gathering before the start, 'starting' after; active past endsAt → 'finished'
it('reads codes from anything people paste', …)
  // 'ABCD-EFGH', ' abcdefgh ', 'https://vaqtim.pages.dev/g/ABCDEFGH', 'focusup://together/join?code=ABCDEFGH' → 'ABCDEFGH'
  // 'ABCD', 'ABCDEFG0', 'focusup://auth/callback?code=ABCDEFGH' → null
it('builds the start on the local day', …) // 31 December, offset 1, '09:00' → 1 January 09:00
it('polls slower when quiet', …) // under 60 s → 4000, from 60 s → 15000
it('merges, deletes and counts unread', …) // own messages and system lines never count as unread
```

- [ ] **Step 2: Run** `npx jest src/services/together`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** it again, and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): add app types, rules and API client`.

### Task 6: App state, outbox and status reports

**Files:**
- Create: `src/store/togetherStore.ts`, `src/services/together/sync.ts`, `src/services/together/__tests__/sync.test.ts`
- Modify: `src/app/_layout.tsx` (start and stop), `src/services/backend/accountSession.ts` (`forgetAccountSession` clears the cache), `src/services/privacy/clearFocusUpData.ts`, `src/services/analytics/productAnalytics.ts` (events)

**Interfaces:**
- Consumes: Tasks 4 and 5.
- Produces:

```ts
export type OutboxItem = { userId: string; groupId: string } & (
  | { type: 'break'; id: string; app: SocialAppId; startedAt: number; body: string }
  | { type: 'back'; id: string; endedAt: number }
  | { type: 'leave' });
// useTogetherStore, persisted as 'focusup-together-v1':
//   userId, group, me, people, blocks, clockOffset, seenId, outbox, localBreak: { id, groupId, app, accessId } | null,
//   pendingInvite, rulesVersion, choicePending, lastStatus: { value, at } | null
// kept in memory only: messages, cursor
export function startTogetherSync(): () => void;
export function refreshTogether(options?: { maxAgeMs?: number }): Promise<void>;   // never throws
export function flushOutbox(): Promise<boolean>;                                    // true when empty
export function takeGroupBreak(app: SocialAppId, body: string): Promise<void>;      // throws what startGroupBreak throws
export function comeBack(): Promise<void>;
export function leaveGroup(): void;
export function inActiveChallenge(): boolean;                                       // from the cache, no network
export function phoneProtected(): boolean;
```

**Decisions:**
- `takeGroupBreak` calls `startGroupBreak` first and adds to the outbox only when it succeeds. `leaveGroup` clears the group on the phone at once, then adds to the outbox.
- One flush runs at a time, oldest item first. Answers 400, 403, 404 and 409 drop the item; no network, 401, 429 and 5xx keep it and stop. The outbox is flushed on launch, on returning to the foreground, after adding, and before every refresh, create and join. `secondsAgo` is worked out when sending, from the phone's own clock.
- While a `leave` for a group waits, a refresh ignores that group.
- Signing out clears everything except outbox items, which are sent only when the same `userId` is signed in. "Clear Vaqtim data" removes all of it.
- When `localBreak` is set and `runningGroupBreak` no longer returns that access, for any reason, add `back` and clear `localBreak`. The server ignores it if the break already ended.
- `phoneProtected()` is true when a group break runs, or when any app of `AVAILABLE_APPS` is enabled and `isRealAppBlocked`. It is reported when the value changes or the last report is older than an hour, only while in a group, and only after the phone's blocking status was checked.
- Nothing starts when `TOGETHER_ENABLED` is off, nobody is signed in, or `familyRole !== 'none'`.
- Analytics events without properties: `together_created`, `together_joined`, `together_started`, `together_break_taken`, `together_finished`; started and finished once per group.

- [ ] **Step 1: Write the failing tests**, with a fake API and fake timers:

```ts
it('opens the app first and sends the text later when offline', …) // break stays in the outbox, sent on the next flush with secondsAgo ≈ 7200
it('sends nothing when the phone refuses the break', …)
it('keeps order, and drops only refused items', …) // break, back, leave; 409 on break → back and leave still go; 503 → all stay
it('leaves at once, and an old leave names the old group', …) // Review Focus 1: group === null immediately; body.groupId is the old id
it('reports protected during a break', …) // Review Focus 4: blocked false + group break running → true
it('adds back when the break ended with the app closed', …) // exactly one 'back'
it('never throws and never blocks when the server is down', …) // refreshTogether resolves, cached group stays
it('keeps another account\'s outbox to itself', …)
it('does nothing with the switch off or on a supervised phone', …) // no API call
it('writes no message text to storage', …) // persisted JSON has no 'messages' key
```

- [ ] **Step 2: Run** `npx jest src/services/together`. Expected: FAIL.
- [ ] **Step 3: Implement**, then mount `startTogetherSync()` beside `startFamilySync()` in `_layout.tsx`.
- [ ] **Step 4: Run** `npx jest src/services src/features/auth`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): keep group state and an offline outbox`.

### Task 7: Create, join and rules screens

**Files:**
- Create: `src/translations/together.ts`; `src/app/together/_layout.tsx`, `create.tsx`, `join.tsx`, `rules.tsx`; `src/features/together/useProtectedGate.ts`, `createJoin.ts`, `StartPicker.tsx`; `src/features/together/__tests__/createJoin.test.ts`
- Modify: `src/translations/index.ts`, `src/app/_layout.tsx` (one `Stack.Protected` with `TOGETHER_ENABLED && familyRole === 'none' && Boolean(account.user) && isBackendConfigured()`, `redirectTo="(tabs)"`), and the release mocks in `routeGuards.test.ts` and `guardRedirects.test.ts`

**Interfaces:**
- Consumes: Task 5 client and logic, Task 6 store, `useAppConnection`, `TimeStepper`.
- Produces: routes `/together/create?name=`, `/together/join?code=`, `/together/rules`; `useProtectedGate(): { ready: boolean; canBlock: boolean; openProtect(): void }`; `TOGETHER_RULES_VERSION = '2027-01'` in `types.ts`; and in `createJoin.ts`:

```ts
export type CreateForm = { groupName: string; myName: string; dayOffset: number; time: string; minPeople: number };
export function defaultCreateForm(groupName: string, myName: string): CreateForm;       // day 1, '09:00', 3 people
export function createBody(form: CreateForm, locale: 'uz' | 'ru' | 'en', now: Date): CreateTogetherBody;   // the body in Task 3's table
export function nextStep(state: { canBlock: boolean; ready: boolean; rulesAccepted: boolean; valid: boolean }): 'cannotBlock' | 'protect' | 'rules' | 'fill' | 'go';
export function afterError(code: string): { open: '/together' } | { textKey: string };
```

**Decisions:**
- Create, top to bottom: group name; "Your name" only when the profile has none (it is also saved to the profile); a row of 14 day chips, "Tomorrow" first and chosen; time, 09:00; minimum people, a 2 to 8 stepper at 3; one button. Afterwards it opens `/together`.
- Join: a code field that takes a pasted link; after eight valid characters it shows the group's name, creator, start and number of people, then one button.
- Without a protected app, both show "Protect one app first" with a button to `/onboarding/protect`, and continue when the person returns with an app protected. If the phone cannot block apps, they say so and offer no button.
- The first time, a checkbox line links to the rules and is required. Rules: be kind; no hate, threats, sexual content or spam; the team reads reported messages and may remove people; ages as in the Terms.
- `TOGETHER_ALREADY_IN_GROUP` on create or join (for example a double tap) refreshes and opens `/together`. Every other error code of Task 3 has its own text.

- [ ] **Step 1: Write the failing tests**

```ts
it('creates with the shown defaults', …) // minPeople 3, tomorrow 09:00 local as ISO, utcOffset = -now.getTimezoneOffset()
it('asks for a protected app first, then the rules, then goes', …) // nextStep: cannotBlock, protect, rules, fill, go, in that order
it('opens the group when the person is already in one', …) // afterError('TOGETHER_ALREADY_IN_GROUP') → { open: '/together' }
it('has a text for every server error, in every language', …) // the codes of Task 3, 'NETWORK_ERROR' and an unknown code
// routeGuards.test.ts: the together routes cannot be reached with the switch off, or on a supervised child's phone
```

- [ ] **Step 2: Run** `npx jest src/features/together`. Expected: FAIL.
- [ ] **Step 3: Implement** the screens and all texts in uz, ru and en.
- [ ] **Step 4: Run** `npx jest src/features/together src/features/auth src/translations`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): add create, join and rules screens`.

### Task 8: Break screen, and turning an app off during a challenge

**Files:**
- Create: `src/features/protection/PhraseField.tsx` (moved out of `TurnOffSheet`), `src/app/together/break.tsx`, `src/features/together/breakView.ts`, `src/features/together/__tests__/breakView.test.ts`
- Modify: `src/features/protection/FrictionControls.tsx`, `turnOffFriction.ts` and its test, `useAppConnection.tsx`, `src/app/app-settings/[appId].tsx`

**Interfaces:**
- Consumes: `takeGroupBreak`, `comeBack`, `leaveGroup`, `inActiveChallenge` (Task 6).
- Produces: `PhraseField({ phrase, value, onChange })`, with typing progress, mistakes and paste refusal; route `/together/break?app=`; and:

```ts
// turnOffFriction.ts; PASTE_JUMP (10) moves here
export function acceptTyping(previous: string, next: string): string | null;      // null = refused as a paste
export function turnOffTarget(state: { hardMode: boolean; activeChallenge: boolean }): 'locked' | 'break' | 'sheet';
// breakView.ts
export function breakView(state: { localBreak: { id: string; app: SocialAppId } | null; endsAt: number | null; outbox: OutboxItem[]; now: number }): { kind: 'choose' } | { kind: 'running'; app: SocialAppId; msLeft: number; waitingToSend: boolean };
```

The phrases, exactly:
- en: `I couldn't control myself today. I'm taking a 1-day break and coming back tomorrow.`
- uz: `Men bugun o'zimni tuta olmadim. 1 kunlik tanaffus olaman va ertaga qaytaman.`
- ru: `Сегодня я не могу удержаться. Беру перерыв на 1 день и вернусь завтра.`

**Decisions:**
- The screen lists protected apps (skipped when there is one, or when `app` is given), then the phrase field, then "Take a break". There is no waiting time. The phrase itself is sent, not what was typed.
- While a break runs, the same route shows the time left and "I'm coming back now". While its text still waits to be sent, it says "Your group will see this when you're online".
- "Leave the group" sits at the bottom, asks once to confirm, and works offline.
- In `useAppConnection.disconnect` and in the "block the real app" switch of app settings: when `inActiveChallenge()`, open `/together/break?app=` instead of `TurnOffSheet`. The Hard Mode check still comes first. During a break of the same app the route shows the running break.

- [ ] **Step 1: Write the failing tests**

```ts
it('refuses pasting', …) // acceptTyping('', phrase) → null; ('Men', 'Men ') → 'Men '; deleting is always allowed
it('matches each phrase as typed on a phone', …) // curly apostrophes, other case, no full stop; uz, ru, en
it('shows the time left, and whether the text still waits', …) // breakView; time over → 'choose'
it('leads to the break screen only during a challenge', …) // hardMode → 'locked' first; active → 'break'; else 'sheet'
it('turns off as usual after leaving offline', …) // leaveGroup() → inActiveChallenge() false → 'sheet'
```

- [ ] **Step 2: Run** `npx jest breakView turnOffFriction`. Expected: FAIL.
- [ ] **Step 3: Implement.** `TurnOffSheet` must look and behave as before.
- [ ] **Step 4: Run** `npx jest src/features`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): add the group break screen`.

### Task 9: Group screen with chat, reports and results

**Files:**
- Create: `src/app/together/index.tsx`; `src/features/together/chatController.ts`, `useTogetherChat.ts`, `rows.ts`, `StatusCard.tsx`, `PeopleRow.tsx`, `ChatRow.tsx`, `MessageSheet.tsx`, `GroupMenu.tsx`, `Results.tsx`, `__tests__/chatController.test.ts`, `__tests__/rows.test.ts`; `src/features/together/TogetherPushOpener.tsx`
- Modify: `src/services/notifications/supportPush.ts` (`isTogetherPush(notification)`), `src/app/_layout.tsx`

**Interfaces:**
- Consumes: Tasks 5, 6 and 8; `syncSupportPush(ask)`; `threadRows`, `dayLabel` and `clockTime` in `src/features/support/thread.ts` as the pattern.
- Produces: route `/together`; `useTogetherChat(): { rows; send(body: string): void; retry(clientId: string): void; loadOlder(): void; problem: 'offline' | 'refused' | null }`, a thin wrapper around:

```ts
// chatController.ts has no React; the hook calls setActive on focus and app-state changes
export type PendingTogether = { clientId: string; body: string; state: 'sending' | 'failed' };
export function createChatController(deps: { api: TogetherApi; store: typeof useTogetherStore; newId(): string; onChange(): void }): { setActive(active: boolean): void; pushed(): void; send(body: string): void; retry(clientId: string): void; loadOlder(): Promise<void>; reload(): Promise<void>; state(): { pending: PendingTogether[]; problem: 'offline' | 'refused' | null } };
// rows.ts
export function togetherRows(messages: TogetherMessage[], pending: PendingTogether[], now: Date): TogetherRow[];   // day, line and message rows
export function lineText(message: TogetherMessage, t: TFunction, locale: string): string;
export function cardFor(group: TogetherGroup | null, now: number): 'none' | 'gathering' | 'starting' | 'active' | 'finished' | 'closed';
export function resultRows(people: TogetherPerson[]): { memberId: string; name: string; days: number }[];
```

`TogetherApi` is the group part of the Task 5 client, exported from `client.ts`.

**Decisions:**
- One screen: status card, people, chat, text field. Card by phase: `gathering` shows people so far out of the minimum, the start, and "Share invite" (system share sheet with the link and code); `starting` shows "Checking who's in…"; `active` shows "Day N of 14" and "Break"; `finished` shows `Results`; `closed` explains why and offers a new group.
- With no group, the screen offers "Create" and "I have a code".
- Polling runs only while the screen is focused and the app is in front, at `pollDelay`. A `together` push fetches at once and shows no banner while the chat is open. It fetches again immediately while `more` is true.
- Sent messages appear at once as pending; a failed one keeps "Try again" with the same `clientId`; `TOGETHER_TEXT_REFUSED` explains links and words and offers no retry. Pending messages are dropped when the group changes. The first message sent asks for notification permission through `syncSupportPush(true)`.
- System lines are written on the phone from `kind`, `name` and `startsAt`. The highest id on screen becomes `seenId`.
- Pressing another person's `text` or `break` opens Copy, Report and Block. After Report it offers Block. Block and unblock clear the messages and load them again. The menu has Mute, Blocked people, Rules, Remove a person (creator only), Contact us (`/support`) and Leave.
- `Results` lists people by `daysHeld`, highest first, with "14 more days" (`/together/create?name=`) and "Continue on my own" (`leaveGroup()`).

- [ ] **Step 1: Write the failing tests**

```ts
it('shows a message at once and keeps it after a failure', …) // retry uses the same clientId; one row after success
it('asks every 4 seconds, then every 15, and stops in the background', …)
it('fetches on a push, and until nothing is left', …)
it('writes system lines in the phone\'s language', …)
it('hides a message the team deleted', …)
it('reports and blocks', …) // block → messages reloaded from 0
it('shows the right card for each phase', …) // gathering, starting, active, finished, closed, none
it('sorts results and never goes below 0 days', …) // 16 breaks → 0
it('keeps the chat out of session replay', …) // react-dom/server with PostHogMaskView mocked: name, people and chat are inside it
```

- [ ] **Step 2: Run** `npx jest src/features/together`. Expected: FAIL.
- [ ] **Step 3: Implement**, with `TogetherPushOpener` written like `SupportReplyOpener`.
- [ ] **Step 4: Run** `npx jest src/features src/services`. Expected: PASS.
- [ ] **Step 5: Look at it** in the simulator against the design canvas (light, dark, small phone), with `TOGETHER_ENABLED` on locally and a local backend. The simulator has no Screen Time, so mock `phoneProtected` in an uncommitted change.
- [ ] **Step 6: Commit** `feat(together): add the group screen with chat`.

### Task 10: Onboarding page, Home row and invite links

**Files:**
- Create: `src/app/onboarding/together.tsx`, `src/features/together/InviteCatcher.tsx`, `src/features/together/HomeRow.tsx`, `src/features/together/entry.ts`, `src/features/together/__tests__/entry.test.ts`, `website/src/content/invite.ts`, `website/functions/g/[code].ts`
- Modify: `src/features/onboarding/afterOnboarding.ts` and its test, `OnboardingFollowUp.tsx`, `src/store/onboardingStore.ts` (`togetherPending`, `clearTogetherStep()`), `src/app/(tabs)/index.tsx`, `src/app/_layout.tsx`, `website/README.md`

**Interfaces:**
- Consumes: `inviteCode`, `refreshTogether`, `unreadCount`, `pendingInvite`; `appLink` and `storeFor` from `website/functions/app/index.ts`.
- Produces: route `/onboarding/together`; `afterOnboarding` gains the input `togetherPending` and the result `'together'`, after protect and before paywall; `invitePage(code: string, userAgent: string): string | null` in `website/src/content/invite.ts`; and in `entry.ts`:

```ts
export function inviteStep(state: { pendingInvite: string | null; homeShown: boolean; protectPending: boolean }): 'wait' | 'open' | 'none';
export function homeRow(state: { group: TogetherGroup | null; messages: TogetherMessage[]; seenId: number; myMemberId: string | null; now: number }): { kind: 'start' } | { kind: 'group'; name: string; day: number | null; badge: string | null };
```

**Decisions:**
- `commit()` sets `togetherPending` to `TOGETHER_ENABLED`. The mark is cleared before the page opens, so closing the app or pressing Back means solo and it never returns. Existing users never see it.
- The page: "On my own", "With friends", "I have an invite code". A waiting invite skips it and opens `/together/join?code=`. The paywall follows only after the person is back on Home.
- `InviteCatcher` listens to `Linking.useLinkingURL()`, stores `inviteCode(url)` in `pendingInvite`, and opens the join screen once Home is shown and onboarding pages are done. It clears the invite when it opens.
- Home row: no group: "Leave Reels with friends"; in a group: its name, the day, and the unread count ("99+" above 99). On focus it calls `refreshTogether({ maxAgeMs: 60_000 })` and always draws from the cache first.
- Website page: only codes matching `^[A-HJKMNP-Z2-9]{8}$`, anything else redirects to `/`. It shows the code, "Open Vaqtim" (`focusup://together/join?code=…`) and "Get the app" (the store link, or both on a computer), with `noindex` and `no-store`. Nothing opens by itself, because iPhone shows an error when the app is missing. Texts follow `navigator.languages`.

- [ ] **Step 1: Write the failing tests**

```ts
it('offers solo or group after protection and before the paywall', …)
it('shows it once, and Back means solo', …)
it('does not show it with the switch off', …) // protect → paywall as today
it('keeps an invite opened before sign-in', …) // URL → pendingInvite → join after onboarding
it('leaves the sign-in link alone', …) // focusup://auth/callback?code=… → pendingInvite stays null
it('draws the Home row from the cache alone', …) // no group → 'start'; 3 unread → '3', 120 → '99+', 0 → null
it('renders the invite page only for real codes', …) // '<script>' and 7 characters → null; the page has both buttons
```

- [ ] **Step 2: Run** `npx jest src/features/together afterOnboarding`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest src/features`, then `cd website && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(together): add the onboarding choice, Home row and invite page`.

### Task 11: Features page, privacy, store texts and rules for assistants

**Files:**
- Modify: `src/services/capabilities/features.ts` with its test and translations, `docs/product-capabilities.md`, `AGENTS.md`, `docs/launch/store-drafts.md`, `docs/launch/app-store.md`, `docs/launch/google-play.md`, `docs/device-qa-matrix.md`, `docs/backend-setup.md`, and the Privacy Policy and Terms (`website/src/content/legal.ts`)

**Decisions:**
- `vaqtimFeatures` gets the option `together?: boolean`; the entry appears as `available` only when it is on.
- Privacy Policy: messages, names, group membership, breaks, the yes-or-no protection report; who sees them; kept 30 days after the group ends, reports 90 days; a reported message goes to the team through Telegram. The Terms get the group rules. Both are written now, but the website is deployed only at launch.
- Store drafts: Apple privacy "Other User Content" and "Name", linked to the user, not for tracking; Play Data safety "Messages" and "Name"; the age-rating question about user communication; review notes on where to report, block and contact; a demo group for reviewers.
- `AGENTS.md`: the switch in section 3 with its partner, the server secret `TOGETHER_ENABLED`; the new folders in section 4; rule 22: "A solo user never waits for the group server, and leaving a group always works, also offline."
- `docs/device-qa-matrix.md` gets the checks of Task 12.

- [ ] **Step 1: Write the failing test:** the features list has `together` only with the option on.
- [ ] **Step 2: Run** `npx jest src/services/capabilities`. Expected: FAIL.
- [ ] **Step 3: Implement** the list and write the documents.
- [ ] **Step 4: Run** `npm run release:check`. Expected: no problem about switches or the support email. Report any other finding instead of working around it.
- [ ] **Step 5: Commit** `docs(together): describe groups, privacy and store answers`.

### Task 12: Whole check

- [ ] **Step 1: Run** `npm run lint`, `npm run typecheck`, `npm test`, `npm run backend:check` and `cd website && npm run build`. Expected: all pass.
- [ ] **Step 2: Confirm** `TOGETHER_ENABLED` is `false`, and that with it off Home, onboarding, Protect and Settings look as before in the simulator.
- [ ] **Step 3: Ask the owner** for the two-phone test. It needs a test server with the migration, a development build, two accounts and their sign-ins. Do not deploy to production for it.
- [ ] **Step 4: Test on one iPhone and one Android phone,** and note each result in `docs/device-qa-matrix.md`:
  - invite, join, start and chat, with pushes on both;
  - a one-day break that ends by itself with Vaqtim closed, once also after restarting the phone;
  - early return; a break taken in airplane mode;
  - server unreachable: launch, Home, Protect, the browser and leaving still work;
  - a report reaches Telegram; `/delete` and `/ban` work;
  - too few people: the start moves.
- [ ] **Step 5: Report** what passed, what failed and what was not tested. Launching stays the owner's decision.

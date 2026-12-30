import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test, type TestContext } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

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
  return { db, rpc, create, join, state, leave, three };
}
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

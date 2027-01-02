import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';
import { createEdgeHandler } from '../src/edge.js';
import type { Backup } from '../src/gateway.js';
import type { Settings } from '../src/schemas.js';
import { config, fakeGateway, settings, user } from './fixtures.js';

const authorization = `Bearer ${user.token}`;
const extensions = { version: 1 as const, grayscale: true, dailyLimits: { instagram: 30 }, filters: { instagram: { stories: true, messagesOnly: false } } };
const withExtensions: Settings = { ...settings, extensions };

function memoryGateway(initial: Settings | null) {
  let stored: Backup = { revision: initial ? 1 : 0, payload: initial, updatedAt: initial ? 'then' : null };
  const saves: (Settings | null)[] = [];
  return {
    saves,
    gateway: fakeGateway({
      getSettings: async () => stored,
      saveSettings: async (_identity, revision, payload) => { saves.push(payload); stored = { revision: revision + 1, payload, updatedAt: 'now' }; return stored; },
    }),
  };
}

test('only builds that send the version header see backup extensions', async (t) => {
  const { gateway } = memoryGateway(withExtensions);
  const app = await buildApp(config, gateway); t.after(() => app.close());
  const legacy = await app.inject({ method: 'GET', url: '/v1/me/settings', headers: { authorization } });
  assert.equal(legacy.statusCode, 200);
  assert.equal(legacy.json().payload.extensions, undefined);
  const current = await app.inject({ method: 'GET', url: '/v1/me/settings', headers: { authorization, 'x-vaqtim-settings': '2' } });
  assert.deepEqual(current.json().payload.extensions, extensions);
});

test('a save from an older build keeps the stored extensions; a new build can change them', async (t) => {
  const { gateway, saves } = memoryGateway(withExtensions);
  const app = await buildApp(config, gateway); t.after(() => app.close());
  const legacy = await app.inject({ method: 'PUT', url: '/v1/me/settings', headers: { authorization }, payload: { expectedRevision: 1, payload: settings } });
  assert.equal(legacy.statusCode, 200);
  assert.deepEqual(saves[0]?.extensions, extensions);
  assert.equal(legacy.json().payload.extensions, undefined);
  const changed = { ...extensions, grayscale: false };
  const current = await app.inject({ method: 'PUT', url: '/v1/me/settings', headers: { authorization, 'x-vaqtim-settings': '2' }, payload: { expectedRevision: 2, payload: { ...settings, extensions: changed } } });
  assert.equal(current.statusCode, 200);
  assert.deepEqual(saves[1]?.extensions, changed);
});

test('extensions are strict: unknown filters or out-of-range limits are rejected', async (t) => {
  const { gateway, saves } = memoryGateway(null);
  const app = await buildApp(config, gateway); t.after(() => app.close());
  for (const bad of [{ ...extensions, filters: { instagram: { reels: false } } }, { ...extensions, dailyLimits: { instagram: 0 } }, { ...extensions, version: 2 }, { ...extensions, extra: true }]) {
    const response = await app.inject({ method: 'PUT', url: '/v1/me/settings', headers: { authorization, 'x-vaqtim-settings': '2' }, payload: { expectedRevision: 0, payload: { ...settings, extensions: bad } } });
    assert.equal(response.statusCode, 400);
  }
  assert.equal(saves.length, 0);
});

test('the Edge Function follows the same rules', async () => {
  const { gateway, saves } = memoryGateway(withExtensions);
  const handler = createEdgeHandler({ ...config, SUPABASE_SECRET_KEY: 'server-test-secret', AUTH_REDIRECT_URL: 'focusup://auth/callback' }, async () => {}, gateway);
  const request = (method: string, body?: unknown, version?: string) => handler(new Request('https://project.supabase.co/functions/v1/focusup-api/v1/me/settings', {
    method, headers: { authorization, 'content-type': 'application/json', ...(version ? { 'x-vaqtim-settings': version } : {}) }, body: body === undefined ? undefined : JSON.stringify(body),
  }));
  const legacy = await (await request('GET')).json() as Backup;
  assert.equal(legacy.payload?.extensions, undefined);
  const current = await (await request('GET', undefined, '2')).json() as Backup;
  assert.deepEqual(current.payload?.extensions, extensions);
  const saved = await request('PUT', { expectedRevision: 1, payload: settings });
  assert.equal(saved.status, 200);
  assert.deepEqual(saves[0]?.extensions, extensions);
});

// Builds from December 2026 also send `x-vaqtim-extras: 1`: they know the Pro filters and session limits.
const extras = { ...extensions, sessionLimits: { youtube: 15 }, filters: { instagram: { stories: true, messagesOnly: false, videoPosts: true }, tiktok: { friends: false, search: true } } };
const withExtras: Settings = { ...settings, extensions: extras };
const v2 = { authorization, 'x-vaqtim-settings': '2' };
const v3 = { ...v2, 'x-vaqtim-extras': '1' };

test('the 1.1.0 test builds never see settings their strict check would reject', async (t) => {
  const { gateway } = memoryGateway(withExtras);
  const app = await buildApp(config, gateway); t.after(() => app.close());
  assert.deepEqual((await app.inject({ method: 'GET', url: '/v1/me/settings', headers: v2 })).json().payload.extensions, extensions);
  assert.deepEqual((await app.inject({ method: 'GET', url: '/v1/me/settings', headers: v3 })).json().payload.extensions, extras);
  assert.equal((await app.inject({ method: 'GET', url: '/v1/me/settings', headers: { authorization } })).json().payload.extensions, undefined);
});

test('a save from a 1.1.0 test build changes what it knows and keeps the rest', async (t) => {
  const { gateway, saves } = memoryGateway(withExtras);
  const app = await buildApp(config, gateway); t.after(() => app.close());
  const known = { version: 1 as const, grayscale: false, dailyLimits: {}, filters: { instagram: { stories: false, messagesOnly: false } } };
  const response = await app.inject({ method: 'PUT', url: '/v1/me/settings', headers: v2, payload: { expectedRevision: 1, payload: { ...settings, extensions: known } } });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(saves[0]?.extensions, { ...known, sessionLimits: { youtube: 15 }, filters: { instagram: { stories: false, messagesOnly: false, videoPosts: true }, tiktok: { friends: false, search: true } } });
  assert.deepEqual(response.json().payload.extensions, known);
});

test('a current build can clear the newer settings', async (t) => {
  const { gateway, saves } = memoryGateway(withExtras);
  const app = await buildApp(config, gateway); t.after(() => app.close());
  const response = await app.inject({ method: 'PUT', url: '/v1/me/settings', headers: v3, payload: { expectedRevision: 1, payload: withExtensions } });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(saves[0]?.extensions, extensions);
});

test('session limits are checked like the other settings', async (t) => {
  const { gateway, saves } = memoryGateway(null);
  const app = await buildApp(config, gateway); t.after(() => app.close());
  for (const sessionLimits of [{ instagram: 0 }, { instagram: 181 }, { instagram: 1.5 }, { other: 10 }]) {
    const response = await app.inject({ method: 'PUT', url: '/v1/me/settings', headers: v3, payload: { expectedRevision: 0, payload: { ...settings, extensions: { ...extensions, sessionLimits } } } });
    assert.equal(response.statusCode, 400);
  }
  assert.equal(saves.length, 0);
});

test('the Edge Function also hides the newer settings from 1.1.0 test builds', async () => {
  const { gateway } = memoryGateway(withExtras);
  const handler = createEdgeHandler({ ...config, SUPABASE_SECRET_KEY: 'server-test-secret', AUTH_REDIRECT_URL: 'focusup://auth/callback' }, async () => {}, gateway);
  const get = async (headers: Record<string, string>) => await (await handler(new Request('https://project.supabase.co/functions/v1/focusup-api/v1/me/settings', { headers }))).json() as Backup;
  assert.deepEqual((await get(v2)).payload?.extensions, extensions);
  assert.deepEqual((await get(v3)).payload?.extensions, extras);
});

// Builds from January 2027 also send `x-vaqtim-limits: 1`: they know the reset time and the Post mode allowance.
const custom = { resetMinute: 360, postLimit: 10 };
const withLimits: Settings = { ...settings, extensions: { ...extras, ...custom } };
const v4 = { ...v3, 'x-vaqtim-limits': '1' };

test('only builds that know the reset time and Post mode allowance see them', async (t) => {
  const { gateway } = memoryGateway(withLimits);
  const app = await buildApp(config, gateway); t.after(() => app.close());
  const read = async (headers: Record<string, string>) => (await app.inject({ method: 'GET', url: '/v1/me/settings', headers })).json().payload.extensions;
  assert.equal(await read({ authorization }), undefined);
  assert.deepEqual(await read(v2), extensions);
  assert.deepEqual(await read(v3), extras);
  assert.deepEqual(await read(v4), { ...extras, ...custom });
  const handler = createEdgeHandler({ ...config, SUPABASE_SECRET_KEY: 'server-test-secret', AUTH_REDIRECT_URL: 'focusup://auth/callback' }, async () => {}, gateway);
  const edge = async (headers: Record<string, string>) => ((await (await handler(new Request('https://project.supabase.co/functions/v1/focusup-api/v1/me/settings', { headers }))).json()) as Backup).payload?.extensions;
  assert.deepEqual(await edge(v3), extras);
  assert.deepEqual(await edge(v4), { ...extras, ...custom });
});

for (const [name, headers, sent, expected] of [
  ['1.1.0 test', v2, { ...extensions, grayscale: false }, { ...extras, ...custom, grayscale: false }],
  ['Pro filter', v3, { ...extras, grayscale: false }, { ...extras, ...custom, grayscale: false }],
  ['current', v4, { ...extras, resetMinute: 0, postLimit: 3 }, { ...extras, resetMinute: 0, postLimit: 3 }],
] as const) {
  test(`a save from a ${name} build keeps the limits it doesn't know`, async (t) => {
    const { gateway, saves } = memoryGateway(withLimits);
    const app = await buildApp(config, gateway); t.after(() => app.close());
    const response = await app.inject({ method: 'PUT', url: '/v1/me/settings', headers, payload: { expectedRevision: 1, payload: { ...settings, extensions: sent } } });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(saves[0]?.extensions, expected);
  });
}

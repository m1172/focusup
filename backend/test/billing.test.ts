import assert from 'node:assert/strict';
import { test } from 'node:test';
import { billingSnapshot, createBilling } from '../src/billing.ts';
import { readConfig } from '../src/config.ts';

const id = '11111111-1111-4111-8111-111111111111';
const now = Date.parse('2026-11-09T00:00:00Z');
const expiry = '2026-11-10T00:00:00Z';
const product = 'focusup_family';
function subscriber(sandbox = false, refunded = false) {
  const entitlement = { product_identifier: product, product_plan_identifier: 'monthly', expires_date: '2026-11-08T00:00:00Z' };
  return {
    request_date_ms: now,
    subscriber: {
      entitlements: { pro: entitlement, family: entitlement },
      subscriptions: { [product]: { store: 'play_store', is_sandbox: sandbox, refunded_at: refunded ? expiry : null, grace_period_expires_date: expiry } },
    },
  };
}

test('subscription verification handles Family, grace, expiry, refunds and isolated environments', () => {
  assert.deepEqual(billingSnapshot(subscriber(), false, now), {
    tier: 'family', store: 'android', productId: `${product}:monthly`, expiresAt: new Date(expiry).toISOString(), verifiedAt: now,
  });
  assert.equal(billingSnapshot(subscriber(), false, Date.parse(expiry)).tier, 'free');
  assert.equal(billingSnapshot(subscriber(false, true), false, now).tier, 'free');
  assert.equal(billingSnapshot(subscriber(true), false, now).tier, 'free');
  assert.equal(billingSnapshot(subscriber(true), true, now).tier, 'family');
  const wrongAccount = subscriber();
  assert.equal(billingSnapshot({
    ...wrongAccount, subscriber: { ...wrongAccount.subscriber, original_app_user_id: 'someone-else' },
  }, false, now, id).tier, 'free');
  assert.throws(() => billingSnapshot({ subscriber: {} }, false, now), /temporarily unavailable/);
});

test('webhook verifies authorization, ignores sandbox events and reconciles each event once', async () => {
  const secret = 'test-webhook-secret-with-at-least-32-characters';
  const config = readConfig({
    SUPABASE_URL: 'https://example.com', SUPABASE_PUBLISHABLE_KEY: 'test', SUPABASE_SECRET_KEY: 'test',
    REVENUECAT_SECRET_KEY: 'test', REVENUECAT_WEBHOOK_SECRET: secret,
  });
  const seen = new Set<unknown>();
  let lookups = 0, writes = 0;
  const billing = createBilling(config, async (method, args) => {
    if (method === 'billing_event_seen') return seen.has(args.p_event);
    if (method === 'billing_event_mark') return seen.add(args.p_event);
    assert.equal(method, 'billing_save');
    assert.equal(args.p_user, id);
    writes++;
    return null;
  }, async (url) => {
    lookups++;
    assert.equal(url, `https://api.revenuecat.com/v1/subscribers/${id}`);
    return Response.json(subscriber());
  });
  const event = { id: 'test-event', type: 'CANCELLATION', app_user_id: id, aliases: [id], environment: 'PRODUCTION' };
  await assert.rejects(billing.webhook('Bearer wrong', { event }), /Invalid webhook authorization/);
  await billing.webhook(`Bearer ${secret}`, { event: { ...event, environment: 'SANDBOX' } });
  assert.equal(lookups, 0);
  await billing.webhook(`Bearer ${secret}`, { event });
  await billing.webhook(`Bearer ${secret}`, { event });
  assert.equal(lookups, 1);
  assert.equal(writes, 1);
});

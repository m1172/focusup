import { useAccountStore } from '../../../store/accountStore';
import { useSubscriptionStore } from '../../../store/subscriptionStore';
import type { SubscriptionStatus } from '../types';

/**
 * A small copy of RevenueCat's documented identity rules: logging out creates an anonymous customer, and signing in
 * a new ID from an anonymous one merges the two, so the anonymous ID stays the customer's original ID.
 * https://www.revenuecat.com/docs/customers/identifying-customers
 */
const mockCustomers = { current: '', original: new Map<string, string>() };
const mockFree: SubscriptionStatus = { tier: 'free', store: null, productId: null, expiresAt: null, familyChildAllowance: 0 };

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('../../backend/secretStorage', () => ({ secretStorage: () => ({
  read: async () => null, write: async () => undefined, remove: async () => undefined,
}) }));
jest.mock('../../../config/release', () => ({ PRO_ENABLED: true }));
jest.mock('../../backend/accountSession', () => ({ accountApi: () => ({
  getSubscription: async () => mockFree,
  refreshSubscription: async () => mockFree,
}) }));
jest.mock('../subscriptionConfig', () => ({
  ...jest.requireActual('../subscriptionConfig'),
  getRevenueCatApiKey: () => 'test', getRevenueCatConfigurationError: () => null,
}));
jest.mock('react-native-purchases-ui', () => ({ __esModule: true, default: {} }));
jest.mock('react-native-purchases', () => {
  const offering = (tier: string) => ({ availablePackages: [{ identifier: '$rc_monthly', product: { identifier: `focusup_${tier}_monthly` } }] });
  const signIn = (id: string) => {
    if (!mockCustomers.original.has(id)) mockCustomers.original.set(id, mockCustomers.current.startsWith('$RCAnonymousID:') ? mockCustomers.current : id);
    mockCustomers.current = id;
  };
  const customerInfo = { entitlements: { active: {} } };
  return {
    __esModule: true, LOG_LEVEL: {}, PURCHASES_ERROR_CODE: {}, STORE_REPLACEMENT_MODE: { DEFERRED: 'DEFERRED' },
    default: {
      setLogLevel: async () => undefined,
      configure: ({ appUserID }: { appUserID: string }) => signIn(appUserID),
      logIn: async (id: string) => { signIn(id); return { customerInfo, created: true }; },
      logOut: async () => { mockCustomers.current = '$RCAnonymousID:1'; return customerInfo; },
      getOfferings: async () => ({ all: { default: offering('pro'), family: offering('family') } }),
      purchasePackage: async () => ({ customerInfo }),
    },
  };
});

const state = useSubscriptionStore.getState;
async function use(id: string | null) {
  useAccountStore.setState({ ready: true, user: id ? { id, email: null } : null });
  await state().refresh();
}

test('a new account made after signing out is its own RevenueCat customer', async () => {
  await use('account-a');
  await use(null);
  await use('account-b');
  expect(state().error).toBeNull();
  expect(mockCustomers.current).toBe('account-b');
  expect(mockCustomers.original.get('account-b')).toBe('account-b');
});

test('a purchase still being confirmed is remembered when the same account signs back in', async () => {
  await use('account-c');
  expect(await state().purchase('pro', 'monthly')).toBe('pending');
  await use(null);
  expect(state().pending).toBeNull();
  await use('account-c');
  expect(state().pending).toMatchObject({ productId: 'focusup_pro_monthly' });
});

test('nobody can buy while signed out', async () => {
  await use('account-d');
  await use(null);
  expect(await state().purchase('pro', 'monthly')).toBe('unavailable');
  expect(await state().restore()).toBe('unavailable');
});

import { useAccountStore } from '../../../store/accountStore';
import { useSubscriptionStore } from '../../../store/subscriptionStore';
import type { SubscriptionStatus } from '../types';

/** RevenueCat's SDK can fail (no network, no Google Play billing, a bad key). OwnMinute's server still knows the plan. */
const mockPro: SubscriptionStatus = { tier: 'pro', store: 'android', productId: 'focusup_pro_monthly', expiresAt: new Date(Date.now() + 86_400_000).toISOString(), familyChildAllowance: 0 };
const mockDown = { logIn: false, offerings: false, read: false };
const mockFail = (code: string) => { throw Object.assign(new Error('RevenueCat is down.'), { code }); };

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('../../backend/secretStorage', () => ({ secretStorage: () => ({ read: async () => null, write: async () => undefined, remove: async () => undefined }) }));
jest.mock('../../../config/release', () => ({ PRO_ENABLED: true }));
jest.mock('../../backend/accountSession', () => ({ accountApi: () => ({
  getSubscription: async () => mockDown.read ? mockFail('SERVER') : mockPro,
  refreshSubscription: async () => mockPro,
}) }));
jest.mock('../subscriptionConfig', () => ({ ...jest.requireActual('../subscriptionConfig'), getRevenueCatApiKey: () => 'test', getRevenueCatConfigurationError: () => null }));
jest.mock('react-native-purchases-ui', () => ({ __esModule: true, default: {} }));
jest.mock('react-native-purchases', () => ({
  __esModule: true, LOG_LEVEL: {}, PURCHASES_ERROR_CODE: {}, STORE_REPLACEMENT_MODE: {},
  default: {
    setLogLevel: async () => undefined, configure: () => undefined,
    logIn: async () => mockDown.logIn ? mockFail('NETWORK') : { customerInfo: {}, created: false },
    getOfferings: async () => mockDown.offerings ? mockFail('NETWORK') : { all: { default: { availablePackages: [{ identifier: '$rc_monthly', product: { identifier: 'focusup_pro_monthly' } }] } } },
  },
}));

const state = useSubscriptionStore.getState;
async function use(id: string) {
  useAccountStore.setState({ ready: true, user: { id, email: null } });
  await state().refresh();
}
beforeEach(() => { Object.assign(mockDown, { logIn: false, offerings: false, read: false }); });

// Signing out also stops the plan's expiry timer, which would keep Jest running.
afterAll(() => { useAccountStore.setState({ user: null }); });

test('a paid plan is found when the store has no offers', async () => {
  Object.assign(mockDown, { offerings: true, read: true });
  await use('account-a');
  expect(state()).toMatchObject({ isPro: true, error: 'network', isLoading: false });
});

test('a paid plan is found when RevenueCat cannot switch accounts, and nobody can buy until it can', async () => {
  await use('account-b');
  mockDown.logIn = true;
  await use('account-c');
  expect(state()).toMatchObject({ isPro: true, error: 'network', offerings: { pro: null, family: null } });
  expect(await state().purchase('pro', 'monthly')).toBe('unavailable');
  mockDown.logIn = false;
  await state().refresh();
  expect(state().error).toBeNull();
  expect(state().offerings.pro).not.toBeNull();
});

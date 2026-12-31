import { createElement } from 'react';
import ProScreen from '../../../app/pro';
import type { PaywallViewProps } from '../PaywallView';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Optional server renderer has no installed declarations.
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (node: import('react').ReactNode) => string };

let mockFamilyEnabled = false;
let mockTier: 'free' | 'pro' | 'family' = 'free';
let mockIntroEligible = false;
let mockProps: PaywallViewProps | null = null;

const mockOffering = (tier: string) => ({ availablePackages: [
  { identifier: '$rc_monthly', product: { identifier: `focusup_${tier}_monthly`, price: 1.99, priceString: '$1.99', currencyCode: 'USD', introPrice: { price: 0.99, priceString: '$0.99', period: 'P1M', cycles: 1 } } },
  { identifier: '$rc_annual', product: { identifier: `focusup_${tier}_annual`, price: 11.99, priceString: '$11.99', currencyCode: 'USD' } },
] });

jest.mock('../../../config/release', () => ({ PRO_ENABLED: true, get FAMILY_ENABLED() { return mockFamilyEnabled; } }));
jest.mock('react-native', () => ({ Alert: { alert: jest.fn() }, Linking: { openURL: jest.fn() }, Platform: { OS: 'ios' } }));
jest.mock('expo-router', () => ({ router: {}, useLocalSearchParams: () => ({}) }));
jest.mock('expo-haptics', () => ({}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('../../onboarding/dayBudget', () => ({ formatInteger: String, unitFor: () => '' }));
jest.mock('../../onboarding/plan', () => ({ buildPlan: () => ({ hoursBack: 0 }) }));
jest.mock('../../../store/appStore', () => ({ useAppStore: () => 'en' }));
jest.mock('../../../store/onboardingStore', () => ({ totalMinutes: () => 0, useOnboardingStore: () => 0 }));
jest.mock('../../../services/subscription/subscriptionConfig', () => ({ getConfiguredLegalUrl: () => 'https://example.test' }));
jest.mock('../../../services/subscription/revenueCat', () => ({ getPlanPackages: (offering: { availablePackages: { identifier: string }[] } | null) => ({
  monthly: offering?.availablePackages[0] ?? null, annual: offering?.availablePackages[1] ?? null,
}) }));
jest.mock('../../../hooks/useSubscription', () => ({ useSubscription: () => ({
  status: { tier: mockTier, store: mockTier === 'free' ? null : 'ios', productId: mockTier === 'free' ? null : `focusup_${mockTier}_annual` },
  offerings: { pro: mockOffering('pro'), family: mockOffering('family') },
  introEligible: mockIntroEligible, isLoading: false, error: null, pending: null, purchase: jest.fn(), restore: jest.fn(), refresh: jest.fn(),
}) }));
jest.mock('../PaywallView', () => ({ PaywallSuccess: () => null, PaywallView: (props: PaywallViewProps) => { mockProps = props; return null; } }));

function paywall(tier: typeof mockTier, familyEnabled: boolean) {
  mockTier = tier; mockFamilyEnabled = familyEnabled; mockProps = null;
  renderToStaticMarkup(createElement(ProScreen));
  return mockProps! as PaywallViewProps;
}

test('a free user can buy Pro, the only plan shown, while Family is hidden', () => {
  expect(paywall('free', false)).toMatchObject({ tiers: ['pro'], tier: 'pro', canBuy: true });
});

test('a Family subscriber sees their plan but is not sold Pro while Family is hidden', () => {
  expect(paywall('family', false)).toMatchObject({ tiers: ['pro'], tier: 'pro', currentTier: 'family', canBuy: false });
});

test('both plans can be bought once Family is on', () => {
  expect(paywall('free', true)).toMatchObject({ tiers: ['pro', 'family'], canBuy: true });
});

test('the first-month price is shown with the full price, only to someone who can get it', () => {
  mockIntroEligible = true;
  expect(paywall('free', false)).toMatchObject({ savings: 48, plans: [{ id: 'annual', price: '$11.99' }, { id: 'monthly', price: '$1.99', firstMonth: '$0.99' }] });
  expect(paywall('pro', false).plans[1].firstMonth).toBeUndefined();
  mockIntroEligible = false;
  const full = paywall('free', false);
  expect(full.savings).toBe(50);
  expect(full.plans[1]).toMatchObject({ price: '$1.99', firstMonth: undefined });
});

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { act, createElement, useEffect, type ComponentType, type ReactElement } from 'react';
import { router, Slot, usePathname } from 'expo-router';
import RootLayout from '../../../app/_layout';
import type { SessionState } from '../../../services/backend/sessionManager';
import type { FamilyRole } from '../../../store/familyStore';
import { useOnboardingStore } from '../../../store/onboardingStore';
import { useProtectionStatusStore } from '../../../store/protectionStatusStore';
import { useTogetherStore } from '../../../store/togetherStore';
import { protectionBridge } from '../../../services/protection/nativeBridge';
import { leaveProtectStep } from '../../onboarding/afterOnboarding';
import { openGroup } from '../../together/openGroup';
import { useEntryRedirect } from '../useEntryRedirect';
import { useLeaveWhenSignedIn } from '../useLeaveWhenSignedIn';

/**
 * Runs the real root layout inside the real Expo Router and checks where a closed guard sends each kind of user
 * (routeGuards.test.ts only reads which screens are open). Screens are empty stand-ins; the launch screen
 * ("index" and "start") runs the app's own entry redirect in the tests that ask for it.
 */
type Phone = { account: SessionState; completed: boolean; role: FamilyRole };
type PhoneStore = { <T>(select: (state: Phone) => T): T; setState: (next: Partial<Phone>) => void };
type NavigationState = { index: number; routes: { name: string }[] };

// Both ship with the test preset and the router, without type declarations this project can import.
/* eslint-disable @typescript-eslint/no-require-imports */
const { createRoot } = require('test-renderer') as { createRoot: () => { render: (element: ReactElement) => void; unmount: () => void } };
const { ExpoRoot } = require('expo-router/build/ExpoRoot') as { ExpoRoot: ComponentType<{ context: unknown; location: string }> };
const { inMemoryContext } = require('expo-router/build/testing-library/context-stubs') as { inMemoryContext: (files: Record<string, ComponentType>) => unknown };
const { navigationRef } = require('expo-router/build/global-state/navigationRef') as { navigationRef: { getRootState: () => { routes: { state?: NavigationState }[] } } };
/* eslint-enable @typescript-eslint/no-require-imports */

let mockTogetherEnabled = true;
let mockLink: string | null = null;
jest.mock('../../../config/release', () => ({ PRO_ENABLED: true, FAMILY_ENABLED: true, get TOGETHER_ENABLED() { return mockTogetherEnabled; } }));
jest.mock('expo-linking', () => ({ ...jest.requireActual<object>('expo-linking'), useLinkingURL: () => mockLink }));
jest.mock('../../../store/accountStore', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Jest mock factories cannot capture module imports.
  const { create } = require('zustand') as typeof import('zustand');
  const mockPhone = create(() => ({ account: { ready: true, user: null, recoveryRequired: false }, completed: false, role: 'none' }));
  const useAccountStore = Object.assign((select: (account: object) => unknown = (account) => account) => mockPhone((state) => select(state.account)), { subscribe: () => () => undefined, getState: () => mockPhone.getState().account });
  return { mockPhone, useAccountStore };
});
function MockPathReader() { const pathname = usePathname(); useEffect(() => { shownPath = pathname; }, [pathname]); return null; }
let mockLaunchDestination = 'home';
let mockApps: object = {};
// A function, because the mocks below run before this file's constants exist.
function mockIdleStore() { return { subscribe: () => () => undefined, persist: { hasHydrated: () => false, onFinishHydration: () => () => undefined } }; }
jest.mock('../../../store/appStore', () => ({ useAppStore: Object.assign((select: (value: object) => unknown) => {
  const completed = jest.requireMock('../../../store/accountStore').mockPhone((state: Phone) => state.completed);
  return select({ selectedLanguage: 'en', themeMode: 'system', onboardingCompleted: completed, apps: mockApps });
}, mockIdleStore(), { getState: () => {
  const { mockPhone } = jest.requireMock('../../../store/accountStore');
  return { apps: mockApps, onboardingCompleted: mockPhone.getState().completed, completeOnboarding: () => mockPhone.setState({ completed: true }) };
} }) }));
jest.mock('../../../store/familyStore', () => ({ useFamilyStore: Object.assign((select: (value: object) => unknown) => {
  const role = jest.requireMock('../../../store/accountStore').mockPhone((state: Phone) => state.role);
  return select({ role });
}, mockIdleStore(), { getState: () => ({ role: 'none' }) }), isFamilyDevice: () => false }));
jest.mock('../../../store/wellbeingStore', () => ({ useWellbeingStore: Object.assign(mockIdleStore(), { getState: () => ({ launchDestination: mockLaunchDestination }) }) }));
jest.mock('../../../store/subscriptionStore', () => ({ useSubscriptionStore: Object.assign({ getState: () => ({ initialize: async () => undefined, isInitialized: false }) }, mockIdleStore()) }));
jest.mock('../../../hooks/useLaunchReadiness', () => ({ useLaunchReadiness: () => true }));
jest.mock('../../../hooks/useNativeAppHandoff', () => ({ useNativeAppHandoff: () => undefined }));
jest.mock('../../../services/backend/accountSession', () => ({ isBackendConfigured: () => true, refreshAccountSession: async () => undefined, accountSession: { initialize: async () => undefined } }));
jest.mock('../../../services/family/deviceSync', () => ({ startFamilySync: () => () => undefined }));
jest.mock('../../../services/family/analyticsGate', () => ({ startFamilyAnalyticsGate: () => () => undefined }));
jest.mock('../../../services/family/monitoringNotice', () => ({ startSupervisionNotice: () => () => undefined }));
jest.mock('../../../services/analytics/localAnalytics', () => ({ initializeLocalAnalytics: async () => undefined }));
jest.mock('../../../services/analytics/sessionTracker', () => ({ restoreInterruptedSession: () => undefined }));
jest.mock('../../../services/analytics/productAnalytics', () => ({ initializeProductAnalytics: async () => undefined, setProductAnalyticsIdentity: () => undefined, captureProductEvent: () => undefined, flushProductAnalytics: () => undefined }));
jest.mock('../../../services/device-usage/usageSnapshots', () => ({ takeUsageSnapshot: async () => undefined }));
jest.mock('../../../services/strict-mode/strictModeController', () => ({ reconcileStrictModeState: async () => undefined }));
jest.mock('../../../services/remote-config/remoteBlockerConfig', () => ({ initializeRemoteBlockerConfig: async () => undefined, refreshRemoteBlockerConfig: async () => undefined }));
jest.mock('../../../services/remote-config/androidFeedScreens', () => ({ initializeAndroidFeedScreens: async () => false, refreshAndroidFeedScreens: async () => false }));
jest.mock('../../../services/backend/settingsSyncRuntime', () => ({ startSettingsSync: () => () => undefined }));
jest.mock('../../../services/notifications/notificationService', () => ({ initializeNotificationHandler: () => undefined }));
jest.mock('../../../services/protection/controller', () => ({ reconcileProtection: async () => undefined }));
jest.mock('../../../services/privacy/clearFocusUpData', () => ({ isClearingFocusUpData: () => false }));
jest.mock('../../../services/performance/tapTiming', () => ({ perfLogsEnabled: false, recordTap: () => undefined, startMainThreadSampler: () => undefined }));
jest.mock('../../../i18n', () => ({ __esModule: true, default: { language: 'en', t: (key: string) => key } }));
jest.mock('../../../theme', () => ({ useAppTheme: () => ({ background: '#fff', isDark: false }) }));
jest.mock('../../../components/ScreenStatusBar', () => ({ ScreenStatusBar: () => null }));
jest.mock('../../../components/AnalyticsObserver', () => ({ AnalyticsObserver: MockPathReader }));
jest.mock('../../../components/AppErrorBoundary', () => ({ AppErrorBoundary: ({ error }: { error: Error }) => { throw error; } }));
jest.mock('../../../features/family/FamilyNotice', () => ({ FamilyNotice: () => null }));
jest.mock('../../../features/protection/AccessSheet', () => ({ AccessSheet: () => null }));
jest.mock('../../../features/webview/BrowserLayer', () => ({ BrowserLayer: () => null }));
jest.mock('../../../features/webview/browserUserAgent', () => ({ loadBrowserUserAgent: async () => undefined }));
jest.mock('../../../features/support/push', () => ({ syncSupportPush: async () => undefined }));
jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null], isLoaded: () => true, loadAsync: async () => undefined }));
jest.mock('expo-notifications', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Jest mock factories cannot capture module imports.
  const { create } = require('zustand') as typeof import('zustand');
  // The notification that was tapped last, as the phone keeps it.
  const mockTapped = create<{ response: object | null }>(() => ({ response: null }));
  const listener = () => ({ remove: () => undefined });
  return {
    mockTapped, DEFAULT_ACTION_IDENTIFIER: 'default', addPushTokenListener: listener, addNotificationReceivedListener: listener, addNotificationResponseReceivedListener: listener,
    useLastNotificationResponse: () => mockTapped((state) => state.response), clearLastNotificationResponse: () => mockTapped.setState({ response: null }),
  };
});

const { mockPhone: phone } = jest.requireMock<{ mockPhone: PhoneStore }>('../../../store/accountStore');
const user = { id: '11111111-1111-4111-8111-111111111111', email: 'user@example.com' };
const signedOut: SessionState = { ready: true, user: null, recoveryRequired: false };
const signedIn: SessionState = { ...signedOut, user };
const people = {
  newUser: { account: signedOut, completed: false, role: 'none' },
  signedOut: { account: signedOut, completed: true, role: 'none' },
  signedIn: { account: signedIn, completed: true, role: 'none' },
  recovery: { account: { ...signedIn, recoveryRequired: true }, completed: true, role: 'none' },
  child: { account: signedOut, completed: false, role: 'child' },
  pendingChild: { account: signedOut, completed: false, role: 'pending' },
} satisfies Record<string, Phone>;

/** Every route file of the app, so a new screen is part of these tests without a change here. */
const screenFiles = (directory: string, prefix = ''): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  if (entry.isDirectory()) return screenFiles(join(directory, entry.name), `${prefix}${entry.name}/`);
  return entry.name.endsWith('.tsx') && entry.name !== '_layout.tsx' ? [prefix + entry.name.slice(0, -4)] : [];
});

let renderer: ReturnType<typeof createRoot> | null = null;
let warnings: jest.SpyInstance;
// Collected over the whole file: Expo Router warns only once per layout and link.
const routerWarnings: string[] = [];

/** The names on the root stack, the shown screen last. */
const stack = () => {
  const root = navigationRef.getRootState().routes[0].state;
  return root ? root.routes.slice(0, root.index + 1).map((route) => route.name) : [];
};
const shown = () => stack().at(-1);
let shownPath = '';
/** The address of the shown screen, tabs included. */
const path = () => shownPath;

async function open(person: Phone, location: string, followLaunchScreen = false) {
  // As in the app: the layout shows a spinner until the saved account is loaded.
  phone.setState({ ...person, account: { ...signedOut, ready: false } });
  const Empty = () => null;
  function Launch() {
    const { account, completed, role } = phone((state) => state);
    useEntryRedirect({ hydrated: followLaunchScreen, account, completed, destination: mockLaunchDestination, familyRole: role });
    return null;
  }
  // The last onboarding step and the sign-up form over it both wait for the new account, as in the app.
  function AccountStep() { useLeaveWhenSignedIn(true); return null; }
  const files: Record<string, ComponentType> = Object.fromEntries(screenFiles(join(__dirname, '../../../app')).map((file) => [file, Empty]));
  await act(async () => {
    renderer = createRoot();
    renderer.render(createElement(ExpoRoot, { context: inMemoryContext({ ...files, _layout: RootLayout, '(tabs)/_layout': Slot as ComponentType, index: Launch, start: Launch, 'onboarding/account': AccountStep, 'auth/sign-up': AccountStep }), location }));
  });
  await act(async () => { phone.setState(person); });
}

beforeEach(() => {
  jest.useFakeTimers();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  warnings = jest.spyOn(console, 'warn').mockImplementation((message: unknown) => { routerWarnings.push(String(message)); });
});
afterEach(async () => {
  await act(async () => { renderer?.unmount(); });
  renderer = null;
  warnings.mockRestore();
  jest.useRealTimers();
});

test.each<[string, keyof typeof people, string, string]>([
  ['a new user', 'newUser', '/settings', 'start'],
  ['a new user', 'newUser', '/browser/instagram', 'start'],
  ['a new user', 'newUser', '/account', 'start'],
  ['a new user', 'newUser', '/pro', 'start'],
  ['a signed-out user', 'signedOut', '/my-reason', 'start'],
  ['a signed-out user', 'signedOut', '/settings', 'start'],
  ['a signed-out user', 'signedOut', '/onboarding/plan', 'start'],
  ['a signed-out user', 'signedOut', '/family/supervised', 'start'],
  ['a signed-in user', 'signedIn', '/auth/sign-in', 'start'],
  ['a signed-in user', 'signedIn', '/onboarding', 'start'],
  ['a signed-in user', 'signedIn', '/family/connect', 'start'],
  ['a signed-in user', 'signedIn', '/family/supervised', '(tabs)'],
  ['a user resetting a password', 'recovery', '/settings', 'start'],
  ['a user resetting a password', 'recovery', '/auth/sign-in', 'start'],
  ['a supervised child', 'child', '/family/connect', 'family/supervised'],
  ['a supervised child', 'child', '/family/add-child', '(tabs)'],
  ['a supervised child', 'child', '/my-reason', '(tabs)'],
  ['a supervised child', 'child', '/strict-mode', '(tabs)'],
  ['a supervised child', 'child', '/together/create', '(tabs)'],
  ['a signed-out user', 'signedOut', '/together/join', 'start'],
  ['a supervised child', 'child', '/account', 'start'],
  ['a supervised child', 'child', '/auth/sign-up', 'start'],
  ['a child who is still pairing', 'pendingChild', '/settings', 'start'],
])('%s (%s) who opens %s lands on %s', async (_label, person, location, landing) => {
  await open(people[person], '/privacy');
  await act(async () => { router.push(location as '/'); });
  expect(shown()).toBe(landing);
  // Expo Router will drop links in `redirectTo`; only route names of this layout may be used.
  expect(routerWarnings.filter((message) => message.includes('redirectTo'))).toEqual([]);
});

test.each<[keyof typeof people, string, string]>([
  ['newUser', '/onboarding/age', 'onboarding/age'],
  ['newUser', '/family/connect', 'family/connect'],
  ['signedOut', '/auth/sign-in', 'auth/sign-in'],
  ['signedIn', '/my-reason', 'my-reason'],
  ['signedIn', '/settings', '(tabs)'],
  ['signedIn', '/family', 'family/index'],
  ['signedIn', '/strict-mode', 'strict-mode'],
  ['signedIn', '/together/join', 'together/join'],
  ['recovery', '/account', 'account'],
  ['child', '/family/supervised', 'family/supervised'],
  ['pendingChild', '/family/connect', 'family/connect'],
])('%s still reaches %s', async (person, location, landing) => {
  await open(people[person], location);
  expect(shown()).toBe(landing);
});

test('a link that starts the app at a closed screen shows the launch screen', async () => {
  await open(people.signedOut, '/settings');
  expect(shown()).toBe('start');
});

test('signing out inside the app ends at sign-in with no app screen left to go back to', async () => {
  await open(people.signedIn, '/', true);
  await act(async () => { router.push('/account'); });
  expect(shown()).toBe('account');
  await act(async () => { phone.setState(people.signedOut); });
  expect(shown()).toBe('auth/sign-in');
  expect(stack()).not.toContain('(tabs)'); expect(stack()).not.toContain('account');
});

test('finishing onboarding opens the app even though onboarding closes in the same moment', async () => {
  await open({ ...people.newUser, account: signedIn }, '/', true);
  await act(async () => { router.push('/onboarding/plan'); });
  await act(async () => { phone.setState({ completed: true }); router.replace('/'); });
  expect(shown()).toBe('(tabs)');
  expect(stack().filter((name) => name.startsWith('onboarding/'))).toEqual([]);
});

test('signing in from the sign-in screen opens the app', async () => {
  await open(people.signedOut, '/', true);
  expect(shown()).toBe('auth/sign-in');
  await act(async () => { phone.setState(people.signedIn); router.replace('/(tabs)'); });
  expect(stack()).toEqual(['(tabs)']);
});

test('a verified recovery code leaves sign-in for the account screen', async () => {
  await open(people.signedOut, '/', true);
  await act(async () => { phone.setState(people.recovery); });
  expect(stack()).toEqual(['account']);
});

test('a phone that becomes supervised leaves the pairing screen for the supervision screen', async () => {
  // The launch screen stays under the pairing screen and must not take the child to Home instead.
  await open(people.newUser, '/', true);
  await act(async () => { router.push('/family/connect'); });
  await act(async () => { phone.setState(people.pendingChild); });
  expect(shown()).toBe('family/connect');
  await act(async () => { phone.setState(people.child); });
  expect(shown()).toBe('family/supervised');
});

test('a refreshed session leaves the open screen alone while the launch screen is still under it', async () => {
  await open(people.newUser, '/', true);
  await act(async () => { router.push('/privacy'); });
  await act(async () => { phone.setState(people.signedIn); });
  await act(async () => { router.push('/account'); });
  expect(stack()).toEqual(['index', '(tabs)', 'account']);
  await act(async () => { phone.setState({ account: { ...signedIn, user: { ...user } } }); });
  expect(stack()).toEqual(['index', '(tabs)', 'account']);
});

describe('a tapped notification', () => {
  const { mockTapped: tapped } = jest.requireMock<{ mockTapped: { getState(): { response: object | null }; setState(state: { response: object | null }): void } }>('expo-notifications');
  const tap = (kind: string) => tapped.setState({ response: { actionIdentifier: 'default', notification: { request: { content: { data: { kind } } } } } });
  afterEach(async () => { mockLaunchDestination = 'home'; await act(async () => { tapped.setState({ response: null }); }); });

  // The launch screen opens Home a moment after the app starts, and must not cover what the tap opened.
  test.each(['home', 'youtube'])('opens the group when it started the app, also when the app starts on %s', async (destination) => {
    mockLaunchDestination = destination;
    tap('together');
    await open(people.signedIn, '/', true);
    expect([stack(), path()]).toEqual([['(tabs)'], '/together']);
    expect(tapped.getState().response).toBeNull();
  });

  test('opens the support chat on top of Home when it started the app', async () => {
    tap('support-reply');
    await open(people.signedIn, '/', true);
    expect(stack()).toEqual(['(tabs)', 'support']);
  });

  test('opens the group while the app is already open', async () => {
    await open(people.signedIn, '/', true);
    await act(async () => { router.push('/settings'); });
    await act(async () => { tap('together'); });
    expect([stack(), path()]).toEqual([['(tabs)'], '/together']);
  });
});

describe('after onboarding', () => {
  const paywalls = () => stack().filter((name) => name === 'pro').length;
  const paywallPending = () => useOnboardingStore.getState().paywallPending;
  /** plan.tsx: the answers are saved first, then someone without an account goes on to the account step. */
  const signUpFromOnboarding = async () => {
    await open(people.newUser, '/', true);
    for (const step of ['/onboarding', '/onboarding/age', '/onboarding/plan'] as const) await act(async () => { router.push(step); });
    await act(async () => { useOnboardingStore.getState().commit(true); router.push('/onboarding/account'); });
    await act(async () => { router.push({ pathname: '/auth/sign-up', params: { from: 'onboarding' } }); });
    expect(shown()).toBe('auth/sign-up');
    await act(async () => { phone.setState({ account: signedIn }); });
  };
  /** plan.tsx for someone who already has an account. */
  const finishPlanSignedIn = async () => {
    await open({ ...people.newUser, account: signedIn }, '/', true);
    for (const step of ['/onboarding/age', '/onboarding/plan'] as const) await act(async () => { router.push(step); });
    await act(async () => { useOnboardingStore.getState().commit(true); phone.setState({ completed: true }); router.replace('/'); });
  };
  // The choice between a group and solo has its own tests below; the others look at what follows it.
  beforeEach(() => { mockTogetherEnabled = false; });
  afterEach(async () => {
    mockLaunchDestination = 'home'; mockTogetherEnabled = true; mockLink = null;
    await act(async () => {
      const onboarding = useOnboardingStore.getState();
      onboarding.clearPaywall(); onboarding.clearProtectStep(); onboarding.clearTogetherStep();
      useTogetherStore.setState({ pendingInvite: null });
    });
  });

  test.each([
    ['a new user signs up from onboarding', signUpFromOnboarding],
    ['a signed-in user finishes the plan', finishPlanSignedIn],
  ])('opens once on top of Home when %s, and closing it returns to Home', async (_label, finish) => {
    await finish();
    expect(stack().slice(-2)).toEqual(['(tabs)', 'pro']);
    expect(paywalls()).toBe(1);
    expect(paywallPending()).toBe(false);
    await act(async () => { router.back(); });
    expect(shown()).toBe('(tabs)');
    await act(async () => { router.push('/account'); });
    await act(async () => { router.back(); });
    expect(shown()).toBe('(tabs)');
    expect(paywalls()).toBe(0);
  });

  test('a refreshed session leaves the open screen alone', async () => {
    await signUpFromOnboarding();
    // A refresh saves the same user as a new object.
    const refreshSession = () => act(async () => { phone.setState({ account: { ...signedIn, user: { ...user } } }); });
    const withPaywall = stack();
    expect(withPaywall).toEqual(['(tabs)', 'pro']);
    await refreshSession();
    expect(stack()).toEqual(withPaywall);
    await act(async () => { router.back(); });
    await act(async () => { router.push('/schedule'); });
    await refreshSession();
    expect(shown()).toBe('schedule');
  });

  test('signing out after signing up still ends at sign-in', async () => {
    await signUpFromOnboarding();
    await act(async () => { router.back(); });
    await act(async () => { router.push('/account'); });
    await act(async () => { phone.setState(people.signedOut); });
    expect(shown()).toBe('auth/sign-in');
    expect(stack()).not.toContain('(tabs)'); expect(stack()).not.toContain('account');
  });

  test.each([
    ['a new user signs up from onboarding', signUpFromOnboarding],
    ['a signed-in user finishes the plan', finishPlanSignedIn],
  ])('leaves no launch screen under Home when %s, so Back from Home leaves the app', async (_label, finish) => {
    // The router reports a step that no longer applies, such as closing screens twice, only as an error message.
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await finish();
    expect(errors.mock.calls).toEqual([]);
    errors.mockRestore();
    expect(stack()).toEqual(['(tabs)', 'pro']);
    await act(async () => { router.back(); });
    expect(stack()).toEqual(['(tabs)']);
    expect(router.canGoBack()).toBe(false);
  });

  test('waits for Home when the app opens a social app first', async () => {
    mockLaunchDestination = 'youtube';
    await signUpFromOnboarding();
    expect(shown()).toBe('browser/[appId]');
    expect(paywallPending()).toBe(true);
    await act(async () => { router.replace('/(tabs)'); });
    expect(stack().slice(-2)).toEqual(['(tabs)', 'pro']);
  });

  test('never opens on a supervised child phone', async () => {
    useOnboardingStore.getState().commit(true);
    await open(people.child, '/', true);
    expect(shown()).toBe('(tabs)');
    await act(async () => { phone.setState({ account: signedIn, completed: true }); });
    expect(shown()).toBe('(tabs)');
    expect(paywalls()).toBe(0);
  });

  describe('with groups switched on', () => {
    beforeEach(() => { mockTogetherEnabled = true; });
    const pendingInvite = () => useTogetherStore.getState().pendingInvite;

    test.each([
      ['a new user signs up from onboarding', signUpFromOnboarding],
      ['a signed-in user finishes the plan', finishPlanSignedIn],
    ])('offers a group or solo once when %s; Back means solo, and the paywall follows', async (_label, finish) => {
      await finish();
      expect(stack()).toEqual(['(tabs)', 'onboarding/together']);
      // Closing the app here means solo too.
      expect(useOnboardingStore.getState().togetherPending).toBe(false);
      expect(paywallPending()).toBe(true);
      await act(async () => { router.back(); });
      expect(stack()).toEqual(['(tabs)', 'pro']);
      await act(async () => { router.back(); });
      expect(stack()).toEqual(['(tabs)']);
    });

    test('the paywall waits until someone who picked a group leaves the group tab', async () => {
      await signUpFromOnboarding();
      await act(async () => { router.replace('/together/create'); });
      expect(stack()).toEqual(['(tabs)', 'together/create']);
      await act(async () => { openGroup(); });
      expect([stack(), path()]).toEqual([['(tabs)'], '/together']);
      await act(async () => { router.navigate('/'); });
      expect(stack()).toEqual(['(tabs)', 'pro']);
    });

    test.each(['/', '/settings', '/support', '/browser/instagram', '/together/join'])('opens the group tab from %s without a second copy of the tabs', async (from) => {
      await open(people.signedIn, '/', true);
      await act(async () => { router.push(from as '/'); });
      await act(async () => { openGroup(); });
      expect([stack(), path()]).toEqual([['(tabs)'], '/together']);
    });

    test('opens the group tab when the app started on another screen', async () => {
      await open(people.signedIn, '/together/join');
      await act(async () => { openGroup(); });
      expect([stack(), path()]).toEqual([['(tabs)'], '/together']);
    });

    test('someone who finished onboarding before never sees the choice', async () => {
      await open(people.signedIn, '/', true);
      expect(stack()).toEqual(['(tabs)']);
    });

    test('keeps an invite opened before sign-in and opens it instead of the choice', async () => {
      mockLink = 'focusup://together/join?code=ABCDEFGH';
      await open(people.newUser, '/', true);
      expect(pendingInvite()).toBe('ABCDEFGH');
      // The person comes back later, without the link.
      await act(async () => { renderer?.unmount(); });
      mockLink = null;
      await signUpFromOnboarding();
      expect(stack()).toEqual(['(tabs)', 'together/join']);
      expect(pendingInvite()).toBeNull();
      await act(async () => { router.back(); });
      expect(stack()).toEqual(['(tabs)', 'pro']);
    });

    test('an invite the router already opened does not open again on Home', async () => {
      mockLink = 'focusup://together/join?code=ABCDEFGH';
      await open(people.signedIn, '/together/join?code=ABCDEFGH');
      expect(shown()).toBe('together/join');
      await act(async () => { router.replace('/(tabs)'); });
      expect(stack()).toEqual(['(tabs)']);
    });

    test('an invite never opens on a supervised phone', async () => {
      mockLink = 'focusup://together/join?code=ABCDEFGH';
      await open(people.child, '/', true);
      expect(stack()).toEqual(['(tabs)']);
    });
  });

  describe('on a phone that can block apps', () => {
    const phoneStatus = { supported: true, authorized: true, selectedCount: 1, active: true, selectedPlatforms: ['instagram' as const] };
    let getStatus: jest.SpyInstance;
    beforeEach(() => {
      useProtectionStatusStore.setState({ checked: false });
      getStatus = jest.spyOn(protectionBridge, 'getStatus').mockResolvedValue(phoneStatus);
    });
    afterEach(() => {
      getStatus.mockRestore();
      mockApps = {};
      useProtectionStatusStore.setState({ checked: false, status: { supported: false, authorized: false, selectedCount: 0, active: false } });
    });

    test.each([
      ['a new user signs up from onboarding', signUpFromOnboarding],
      ['a signed-in user finishes the plan', finishPlanSignedIn],
    ])('the protection step opens on top of Home when %s, and the paywall follows it once', async (_label, finish) => {
      await finish();
      expect(stack()).toEqual(['(tabs)', 'onboarding/protect']);
      expect(paywallPending()).toBe(true);
      await act(async () => { leaveProtectStep(); });
      expect(stack()).toEqual(['(tabs)', 'pro']);
      await act(async () => { router.back(); });
      expect(stack()).toEqual(['(tabs)']);
    });

    test('the step comes back when the app was closed before it was answered', async () => {
      await signUpFromOnboarding();
      await act(async () => { renderer?.unmount(); });
      await open(people.signedIn, '/', true);
      expect(shown()).toBe('onboarding/protect');
    });

    test('is skipped when an app is already protected', async () => {
      mockApps = { instagram: { enabled: true, filters: { reels: true }, blockNativeApp: true } };
      await signUpFromOnboarding();
      expect(stack()).toEqual(['(tabs)', 'pro']);
      expect(useOnboardingStore.getState().protectPending).toBe(false);
    });
  });
});

import { FAMILY_ENABLED, PRO_ENABLED, TOGETHER_ENABLED } from '../config/release';
import { useFamilyStore } from '../store/familyStore';
import { startFamilySync } from '../services/family/deviceSync';
import { startTogetherSync } from '../services/together/sync';
import { InviteCatcher } from '../features/together/InviteCatcher';
import { TogetherPushOpener } from '../features/together/TogetherPushOpener';
import { startSupervisionNotice } from '../services/family/monitoringNotice';
import { startFamilyAnalyticsGate } from '../services/family/analyticsGate';
import { FamilyNotice } from '../features/family/FamilyNotice';
import { AccessSheet } from '../features/protection/AccessSheet';
import { useAccountStore } from '../store/accountStore';
import { useLaunchReadiness } from '../hooks/useLaunchReadiness';
import { canEnterApp } from '../services/backend/accessPolicy';
import 'react-native-gesture-handler';
import { isBackendConfigured, refreshAccountSession } from '../services/backend/accountSession';
import i18n from '../i18n';
import { useFonts } from 'expo-font';
import { loadBrowserUserAgent } from '../features/webview/browserUserAgent';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { ActivityIndicator, Appearance, AppState, Platform, useWindowDimensions, View } from 'react-native';
import { router, Stack, useRootNavigationState } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ScreenStatusBar } from '../components/ScreenStatusBar';
import { useReducedMotion } from 'react-native-reanimated';
import { useAppTheme } from '../theme';
import { initializeLocalAnalytics } from '../services/analytics/localAnalytics';
import { restoreInterruptedSession } from '../services/analytics/sessionTracker';
import { useSubscriptionStore } from '../store/subscriptionStore';
import { useAppStore } from '../store/appStore';
import { reconcileStrictModeState } from '../services/strict-mode/strictModeController';
import { initializeRemoteBlockerConfig, refreshRemoteBlockerConfig } from '../services/remote-config/remoteBlockerConfig';
import { initializeAndroidFeedScreens, refreshAndroidFeedScreens } from '../services/remote-config/androidFeedScreens';
import { initializeNotificationHandler } from '../services/notifications/notificationService';
import { isNewDeviceToken } from '../services/notifications/supportPush';
import { reconcileProtection } from '../services/protection/controller';
import { useWellbeingStore } from '../store/wellbeingStore';
import { isClearingFocusUpData } from '../services/privacy/clearFocusUpData';
import { useNativeAppHandoff } from '../hooks/useNativeAppHandoff';
import { AnalyticsObserver } from '../components/AnalyticsObserver';
import { startSettingsSync } from '../services/backend/settingsSyncRuntime';
import { BrowserLayer } from '../features/webview/BrowserLayer';
import { OnboardingFollowUp } from '../features/onboarding/OnboardingFollowUp';
import { useOnboardingStore } from '../store/onboardingStore';
import { takeReturningSignIn } from '../features/auth/navigation';
import { SupportReplyOpener } from '../features/support/SupportReplyOpener';
import { syncSupportPush } from '../features/support/push';
import { perfLogsEnabled, recordTap, startMainThreadSampler } from '../services/performance/tapTiming';
import { captureProductEvent, flushProductAnalytics, initializeProductAnalytics, setProductAnalyticsIdentity } from '../services/analytics/productAnalytics';
import { takeUsageSnapshot } from '../services/device-usage/usageSnapshots';
if (perfLogsEnabled) startMainThreadSampler(); // TEMP-PERF-SAMPLER

export { AppErrorBoundary as ErrorBoundary } from '../components/AppErrorBoundary';

// Keep navigation-state observation outside the component that creates Protected groups.
// Navigation updates must not recreate their guard maps and trigger a prune/render loop.
function NativeHandoff({ enabled }: { enabled: boolean }) {
  const navigation = useRootNavigationState();
  useNativeAppHandoff(enabled && Boolean(navigation?.key));
  return null;
}

export default function RootLayout() {
  // The break sheet needs about 440 points; on a short phone half of the screen would cut its buttons off.
  const breakSheet = Math.min(0.95, Math.max(0.5, 440 / Math.max(1, useWindowDimensions().height)));
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const hydrated = useLaunchReadiness();
  const account = useAccountStore();
  const completed = useAppStore((state) => state.onboardingCompleted);
  const familyRole = useFamilyStore((state) => state.role);
  const appAllowed = canEnterApp(account, completed, hydrated, isBackendConfigured(), familyRole);

  const language = useAppStore((state) => state.selectedLanguage);
  const themeMode = useAppStore((state) => state.themeMode);
  // Tell the OS the chosen appearance too, so Instagram and YouTube (which follow prefers-color-scheme) switch with the app.
  useEffect(() => { Appearance.setColorScheme(themeMode === 'system' ? 'unspecified' : themeMode); }, [themeMode]);
  // Apply the saved language on every entry point (cold start, deep link, notification), not only the splash.
  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
    if (account.ready) setProductAnalyticsIdentity(account.user?.id ?? null, language);
  }, [language, account.user?.id, account.ready]);
  const [fontsLoaded, fontError] = useFonts({
    'Manrope-400': require('../../assets/fonts/Manrope-400.ttf'),
    'Manrope-500': require('../../assets/fonts/Manrope-500.ttf'),
    'Manrope-600': require('../../assets/fonts/Manrope-600.ttf'),
    'Manrope-700': require('../../assets/fonts/Manrope-700.ttf'),
    'Manrope-800': require('../../assets/fonts/Manrope-800.ttf'),
    // Icon fonts load here, before the first screen. On Android an icon whose font loaded only when
    // the icon first appeared stayed blank (browser menu, top strip, sheets).
    ...Ionicons.font,
    ...FontAwesome6.font,
  });
  useEffect(() => {
    if (!hydrated) return;
    // Before anything can start analytics: a supervised phone (OwnMinute Family) never sends any.
    const stopAnalyticsGate = startFamilyAnalyticsGate();
    void loadBrowserUserAgent();
    void initializeLocalAnalytics().then(() => restoreInterruptedSession());
    const stopSettingsSync = startSettingsSync();
    initializeNotificationHandler();
    // The weekly usage summary waits for analytics consent to load; it reads Android usage at most once a day.
    void refreshAccountSession().then(() => initializeProductAnalytics()).then(() => takeUsageSnapshot());
    if (PRO_ENABLED) void useSubscriptionStore.getState().initialize();
    void initializeRemoteBlockerConfig();
    const waitingForBilling = () => {
      const session = useAccountStore.getState();
      return PRO_ENABLED && useFamilyStore.getState().role === 'none'
        && (!session.ready || (Boolean(session.user) && !session.recoveryRequired && !useSubscriptionStore.getState().isInitialized));
    };
    const reconcileStrict = () => { if (!waitingForBilling()) void reconcileStrictModeState(); };
    const reconcileNative = () => { if (!waitingForBilling() && !isClearingFocusUpData() && useAppStore.persist.hasHydrated() && useWellbeingStore.persist.hasHydrated()) void reconcileProtection().catch(() => { if (__DEV__) console.warn('[FocusUp Protection] Native plan could not be applied'); }); };
    // Android: a newer list of Reels and Shorts screens goes to the blocking service as soon as it arrives.
    void initializeAndroidFeedScreens().then((changed) => { if (changed) reconcileNative(); });
    const nativeHydration = useWellbeingStore.persist.onFinishHydration(reconcileNative);
    const appNativeHydration = useAppStore.persist.onFinishHydration(reconcileNative);
    const appChanges = useAppStore.subscribe((state, previous) => {
      reconcileNative();
      if (!useAppStore.persist.hasHydrated() || isClearingFocusUpData()) return;
      if (state.onboardingCompleted && !previous.onboardingCompleted && !takeReturningSignIn()) captureProductEvent('onboarding_completed', { referral_code: useOnboardingStore.getState().referralCode || undefined });
      for (const appId of ['instagram', 'youtube', 'tiktok'] as const) {
        if (state.apps[appId].enabled !== previous.apps[appId].enabled) captureProductEvent('app_protection_changed', { social_platform: appId, enabled: state.apps[appId].enabled });
        for (const [feature, enabled] of Object.entries(state.apps[appId].filters)) {
          if (enabled !== previous.apps[appId].filters[feature]) captureProductEvent('filter_changed', { social_platform: appId, feature, enabled });
        }
      }
    });
    const wellbeingChanges = useWellbeingStore.subscribe(reconcileNative);
    const familyChanges = useFamilyStore.subscribe((state, previous) => { if (state.supervision !== previous.supervision || state.role !== previous.role) reconcileNative(); });
    const stopFamilySync = startFamilySync();
    const stopTogetherSync = startTogetherSync();
    const stopSupervisionNotice = startSupervisionNotice();
    const entitlementChanges = useSubscriptionStore.subscribe((next, previous) => {
      if (next.isPro !== previous.isPro || next.isInitialized !== previous.isInitialized) {
        reconcileNative();
        reconcileStrict();
      }
    });
    reconcileNative();
    const stopHydrationListener = useAppStore.persist.onFinishHydration(reconcileStrict);
    if (useAppStore.persist.hasHydrated()) reconcileStrict();
    // Schedules and sleep start and end on their own, so the plan is rechecked while the app is open.
    const reconcileTimer = setInterval(() => { if (!isClearingFocusUpData()) { reconcileStrict(); reconcileNative(); } }, 15_000);
    const appStateListener = AppState.addEventListener('change', (state) => { if (state !== 'active') flushProductAnalytics(); if (state === 'active' && !isClearingFocusUpData()) { reconcileStrict(); void refreshRemoteBlockerConfig(); void refreshAndroidFeedScreens().then((changed) => { if (changed) reconcileNative(); }); void refreshAccountSession(); void takeUsageSnapshot(); if (PRO_ENABLED) void useSubscriptionStore.getState().refresh(); reconcileNative(); } });
    // Signed-in devices that already allow notifications register for support replies without a prompt.
    const supportPush = useAccountStore.subscribe((state, previous) => { if (state.user && state.user.id !== previous.user?.id) void syncSupportPush(); });
    if (useAccountStore.getState().user) void syncSupportPush();
    const pushTokenListener = Notifications.addPushTokenListener(({ data }) => { if (isNewDeviceToken(data)) void syncSupportPush(); });
    // Support-reply taps ('support-reply') are opened by SupportReplyOpener, which also covers a cold start.
    const notificationListener = Notifications.addNotificationResponseReceivedListener((response) => {
      if (!useAccountStore.getState().user || useAccountStore.getState().recoveryRequired) return;
      const data = response.notification.request.content.data;
      if ((PRO_ENABLED && data?.kind === 'strict-mode-end') || data?.kind === 'wellbeing') captureProductEvent('notification_opened', { kind: data.kind, source: 'notification' });
      if (PRO_ENABLED && data?.kind === 'strict-mode-end') router.push('/strict-mode');
      if (data?.kind === 'wellbeing') router.push('/(tabs)/focus');
    });
    return () => { stopAnalyticsGate(); familyChanges(); stopFamilySync(); stopTogetherSync(); stopSupervisionNotice(); stopSettingsSync(); nativeHydration(); appNativeHydration(); appChanges(); wellbeingChanges(); entitlementChanges(); stopHydrationListener(); clearInterval(reconcileTimer); appStateListener.remove(); supportPush(); pushTokenListener.remove(); notificationListener.remove(); };
  }, [hydrated]);
  if ((!fontsLoaded && !fontError) || !hydrated || !account.ready) return <View style={{ flex: 1, backgroundColor: c.background, justifyContent: 'center' }}><ActivityIndicator accessibilityLabel={i18n.t('cloudAuth.loading')} /></View>;
  return <SafeAreaProvider><View style={{ flex: 1 }} onTouchEnd={perfLogsEnabled ? recordTap : undefined}><AnalyticsObserver /><FamilyNotice /><AccessSheet /><NativeHandoff enabled={appAllowed} /><OnboardingFollowUp enabled={appAllowed && familyRole === 'none' && Boolean(account.user)} /><SupportReplyOpener enabled={Boolean(account.user) && !account.recoveryRequired && isBackendConfigured()} />{TOGETHER_ENABLED ? <InviteCatcher enabled={appAllowed && familyRole === 'none' && Boolean(account.user)} /> : null}<TogetherPushOpener enabled={TOGETHER_ENABLED && appAllowed && familyRole === 'none'} /><ScreenStatusBar /><Stack screenOptions={{ headerShown: false, statusBarStyle: c.isDark ? 'light' : 'dark', statusBarHidden: false, contentStyle: { backgroundColor: c.background }, animation: reducedMotion ? 'none' : 'fade_from_bottom', animationDuration: 280 }}>
    <Stack.Screen name="index" /><Stack.Screen name="+not-found" /><Stack.Screen name="start" />
    {/* redirectTo takes the name of a screen in this Stack. A link ("/start") is deprecated and showed an empty screen first. */}
    <Stack.Protected guard={!completed} redirectTo="start">
      <Stack.Screen name="onboarding/index" /><Stack.Screen name="onboarding/age" /><Stack.Screen name="onboarding/plan" /><Stack.Screen name="onboarding/account" />
    </Stack.Protected>
    <Stack.Protected guard={!appAllowed && !account.recoveryRequired} redirectTo="start">
      <Stack.Screen name="auth/sign-in" /><Stack.Screen name="auth/sign-up" />
    </Stack.Protected>
    <Stack.Screen name="auth/callback" />
    {/* OwnMinute Family, child's phone: entering the parent's code needs no account. */}
    <Stack.Protected guard={familyRole === 'pending' || (FAMILY_ENABLED && familyRole === 'none' && !account.user)} redirectTo={familyRole === 'child' ? 'family/supervised' : 'start'}>
      <Stack.Screen name="family/connect" />
    </Stack.Protected>
    {/* Language is also chosen on the first page, before there is an account. */}
    <Stack.Screen name="privacy" /><Stack.Screen name="capabilities" /><Stack.Screen name="language" />
    <Stack.Protected guard={Boolean(account.user) && isBackendConfigured()} redirectTo="start">
      <Stack.Screen name="account" /><Stack.Screen name="support" />
    </Stack.Protected>
    <Stack.Protected guard={appAllowed} redirectTo="start">
      <Stack.Screen name="(tabs)" />
      {/* The last onboarding step. It opens on Home once the account exists, so a blocked app never leaves someone without OwnMinute. */}
      <Stack.Screen name="onboarding/protect" options={{ gestureEnabled: false }} />
      <Stack.Screen name="app-settings/[appId]" />
      {/* The page is drawn by BrowserLayer above the stack, so this route must not be a native modal, which would cover it. */}
      <Stack.Screen name="browser/[appId]" options={{ animation: 'fade', animationDuration: 120, statusBarHidden: Platform.OS === 'ios' }} />
      {/* Android widget link: real app or browser, decided by openSocialApp. */}
      <Stack.Screen name="open/[appId]" options={{ animation: 'none' }} />
      <Stack.Screen name="permissions" /><Stack.Screen name="theme" />
      <Stack.Protected guard={familyRole === 'none'} redirectTo="(tabs)">
        <Stack.Screen name="my-reason" />
      </Stack.Protected>
      {/* Opened from a blocked original app: the iOS shield button or the Android shield. */}
      <Stack.Screen name="native-app/[appId]" />
      {/* Free: schedules, sleep and daily limits only add blocking, so every user who can enter the app gets them. */}
      <Stack.Screen name="schedule" /><Stack.Screen name="sleep" /><Stack.Screen name="daily-limits" />
      <Stack.Protected guard={familyRole === 'child'} redirectTo="(tabs)">
        <Stack.Screen name="family/supervised" />
      </Stack.Protected>
      {/* OwnMinute Family, parent's phone. */}
      <Stack.Protected guard={FAMILY_ENABLED && Boolean(account.user) && familyRole === 'none'} redirectTo="(tabs)">
        <Stack.Screen name="family/index" /><Stack.Screen name="family/add-child" /><Stack.Screen name="family/child/[childId]" /><Stack.Screen name="family/pair/[childId]" />
      </Stack.Protected>
      {/* OwnMinute Together: groups of friends. A phone a parent supervises has none. */}
      <Stack.Protected guard={TOGETHER_ENABLED && Boolean(account.user) && isBackendConfigured() && familyRole === 'none'} redirectTo="(tabs)">
        <Stack.Screen name="onboarding/together" /><Stack.Screen name="together/break" /><Stack.Screen name="together/create" /><Stack.Screen name="together/join" /><Stack.Screen name="together/rules" />
      </Stack.Protected>
      <Stack.Protected guard={PRO_ENABLED && familyRole === 'none' && Boolean(account.user)} redirectTo="(tabs)">
        <Stack.Screen name="temporary-access" options={{ presentation: 'formSheet', sheetAllowedDetents: [breakSheet, 1], sheetGrabberVisible: false, sheetCornerRadius: 24 }} />
        <Stack.Screen name="distracting-apps" /><Stack.Screen name="strict-mode" /><Stack.Screen name="protection" /><Stack.Screen name="pro" />
      </Stack.Protected>
    </Stack.Protected>
  </Stack>{appAllowed ? <BrowserLayer /> : null}</View></SafeAreaProvider>;
}

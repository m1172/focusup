import { DistractionBlocked } from '../protection/DistractionBlocked';
import { useDistractionBlock } from '../protection/useDistractionBlock';
import { PRO_ENABLED } from '../../config/release';
import { canUseFeature } from '../../services/subscription/subscriptionService';
import { ProtectedScreen } from '../protection/ProtectedScreen';
import { FamilyBrowserBlocked, useFamilyBrowserAccess } from '../family/browserAccess';
import { useFamilyStore } from '../../store/familyStore';
import { familyDailyLimit } from '../../services/family/resolver';
import { Text } from '../../components/Typography';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import type { WebViewNavigation } from 'react-native-webview';
import { useTranslation } from 'react-i18next';
import { appCatalog } from '../apps/catalog';
import { CleanSocialWebView, type CleanSocialWebViewHandle } from './CleanSocialWebView';
import { instagramStartUrl, isInstagramAuthenticationUrl } from '../../services/blockers/instagram';
import { getEffectiveAppConfig } from '../../services/blockers/effective';
import { isPlatformLocked, reconcileStrictModeState } from '../../services/strict-mode/strictModeController';
import { useRemoteBlockerConfigStore } from '../../store/remoteBlockerConfigStore';
import { isHomeYouTubeUrl } from '../../services/blockers/youtube';
import { getSocialBrowserRoute, isSocialSignInPage, normalizeSocialBrowserLink, openedVideoKey, socialBrowserHome } from '../../services/social-browser/navigation';
import { startSession, endSession } from '../../services/analytics/sessionTracker';
import { countsTime } from './countsTime';
import { trackBlockedNavigation } from '../../services/analytics/localAnalytics';
import { useAppStore } from '../../store/appStore';
import { useBrowserHostStore } from '../../store/browserHostStore';
import { useAppTheme } from '../../theme';
import type { SocialAppId } from '../../types/app';
import { isCleanPlatform, type SocialWebViewEvent } from '../../types/social';
import { useDailyLimitReached } from '../protection/dailyLimit';
import { SLEEP_TIMER_OPTIONS, useSessionLimitReached } from '../protection/sessionLimit';
import { MinutesSheet } from '../apps/ProFiltersCard';
import { formatDuration } from '../../utils/formatDuration';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { useSubscriptionStore } from '../../store/subscriptionStore';
import { BrowserFloatingMenu } from './BrowserFloatingMenu';
import { BrowserSessionBar } from './BrowserSessionBar';
import { signInWithTikTokApp, tiktokStaysOpen, TIKTOK_SIGN_IN_MINUTES } from './tiktokAppSignIn';
import { endTemporaryAccess } from '../../services/protection/controller';
import { BrowserLinkSheet } from './BrowserLinkSheet';
import { BrowserTopStrip, isDarkColor } from './BrowserTopStrip';
import { InstagramTabBar } from './InstagramTabBar';
import { InstagramAccountsSheet } from './InstagramAccountsSheet';
import { useInstagramAccountsStore } from '../../store/instagramAccountsStore';
import { addInstagramAccount, canSwitchInstagramAccounts, INSTAGRAM_HOME, INSTAGRAM_LOGIN, instagramAccountDetected, instagramAccountsLocked, refreshInstagramAccount, switchInstagramAccount } from '../../services/social-browser/instagramAccounts';

function safePath(platform: SocialAppId, url?: string) {
  if (!url) return '';
  return getSocialBrowserRoute(platform, url);
}

type Props = {
  appId: SocialAppId;
  initialUrl?: string;
  /** On screen and focused. A hidden session keeps its page but tracks no time and plays nothing. */
  active: boolean;
  /** A link a newer `/browser/[appId]` route asked for; `requestKey` changes once per route. */
  requestedUrl?: string;
  requestKey?: string;
  /** The page's web process died while hidden: the layer drops it and mounts a fresh one on the next open. */
  onTerminated: (appId: SocialAppId) => void;
};

/**
 * One social app's browser. The root browser layer keeps it mounted between opens. On a supervised phone the page is
 * replaced (unmounted, so playback stops) whenever the family rules close this browser, e.g. at the start of bedtime.
 */
export const BrowserSession = memo(function BrowserSession(props: Props) {
  const access = useFamilyBrowserAccess(props.appId);
  const block = useDistractionBlock(props.appId);
  if (access !== 'allowed') return <FamilyBrowserBlocked appId={props.appId} reason={access} />;
  if (block) return <DistractionBlocked appId={props.appId} block={block} />;
  return <BrowserPage {...props} />;
});

const BrowserPage = memo(function BrowserPage({ appId, initialUrl: rawInitialUrl, active, requestedUrl, requestKey, onTerminated }: Props) {
  const app = appCatalog[appId];
  const { t } = useTranslation();
  const c = useAppTheme();
  const webRef = useRef<CleanSocialWebViewHandle>(null);
  /** Each open gets its own session-bar clock, as when every open mounted a new screen. */
  const [openCount, setOpenCount] = useState(0);
  const [navigation, setNavigation] = useState<WebViewNavigation | null>(null);
  const [showProtection, setShowProtection] = useState(false);
  const [pageReady, setPageReady] = useState(false);
  const [initialUrl, setInitialUrl] = useState(() => normalizeSocialBrowserLink(appId, rawInitialUrl ?? '') ?? socialBrowserHome[isCleanPlatform(appId) ? appId : 'instagram']);
  // The parent's limit (OwnMinute Family) and the personal one both count; the smaller wins.
  const canShowPaid = useFamilyStore((state) => state.role === 'none') && PRO_ENABLED;
  const familyLimit = useFamilyStore((state) => familyDailyLimit(appId, state.role === 'child' && state.supervision ? { policy: state.supervision.policy, birthDate: state.supervision.birthDate } : null));
  const limitReached = useDailyLimitReached(appId, familyLimit);
  const sessionLimit = useWellbeingStore((state) => state.sessionLimits[appId] ?? null);
  const locale = useAppStore((state) => state.selectedLanguage);
  /** YouTube's sleep timer (Pro): when it ends, and the open it ended in. Leaving the browser cancels it. */
  const [sleepTimer, setSleepTimer] = useState<{ minutes: number; endsAt: number } | null>(null);
  const [sleepSheetOpen, setSleepSheetOpen] = useState(false);
  const [sleepEndedIn, setSleepEndedIn] = useState<number | null>(null);
  const [menuExpanded, setMenuExpanded] = useState(false);
  /** Full screen hides the status bar and the session strip; the page itself always reaches the bottom edge. */
  const [fullScreen, setFullScreen] = useState(false);
  const [appearance, setAppearance] = useState(() => ({ backgroundColor: c.background, isStory: false }));
  /** Posts (Instagram) or videos (YouTube, TikTok) seen in this open, for the session strip. */
  const [seen, setSeen] = useState(0);
  /** Instagram shows its own bottom tab bar on this page. */
  const [instagramNav, setInstagramNav] = useState(true);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const accountLocked = useFamilyStore(() => instagramAccountsLocked());
  const [changingAccount, setChangingAccount] = useState(false);
  const [pageVersion, setPageVersion] = useState(0);
  const changing = useRef(false);
  const lastVideo = useRef('');
  const avatar = useInstagramAccountsStore((state) => state.slots.find((slot) => slot.id === state.activeId)?.avatar ?? '');
  const username = useInstagramAccountsStore((state) => state.slots.find((slot) => slot.id === state.activeId)?.username ?? '');
  const [linkSheetVisible, setLinkSheetVisible] = useState(false);
  const [contentCounts, setContentCounts] = useState({ ads: 0, suggested: 0 });
  const [currentRoute, setCurrentRoute] = useState(() => safePath(appId, initialUrl) || 'feed');
  const filters = useAppStore((state) => state.apps[appId]?.filters ?? {});
  const enabled = useAppStore((state) => state.apps[appId]?.enabled ?? false);
  const schedules = useAppStore((state) => state.schedules);
  const strict = useAppStore((state) => state.strictSession);
  const remoteConfigRevision = useRemoteBlockerConfigStore((state) => state.revision);
  const sleepPlan = useWellbeingStore((state) => state.sleep);
  const pro = useSubscriptionStore((state) => state.isPro);
  const setDiagnostics = useAppStore((state) => state.setWebViewDiagnostics);
  const setStatusBarHidden = useBrowserHostStore((state) => state.setStatusBarHidden);
  const setStatusBarStyle = useBrowserHostStore((state) => state.setStatusBarStyle);
  const statusBarStyle = isDarkColor(appearance.backgroundColor) ? 'light' : 'dark';
  const [, refresh] = useState(0);
  const effective = getEffectiveAppConfig(appId);
  const cleanModeEnabled = effective.enabled;
  const activeFilters = effective.filters;
  const showHomeCleanMessage = appId === 'youtube' && ((cleanModeEnabled && activeFilters.homeRecommendations) || activeFilters.searchOnly) && isHomeYouTubeUrl(navigation?.url ?? '');
  // iPhone keeps every app's sign-in apart, so people sign in here once: show the way without typing.
  const showSignInHint = Platform.OS === 'ios' && isSocialSignInPage(appId, navigation?.url ?? '');
  const visible = countsTime({ active, pageReady, showProtection, linkSheetVisible });
  const sessionOver = useSessionLimitReached(canUseFeature(pro, 'sessionLimit') ? sessionLimit : null, visible, openCount);
  const sleepOver = sleepEndedIn === openCount;
  // A closed page is unmounted, so playback stops, and its time no longer counts.
  const closed = sessionOver || sleepOver;
  const counting = visible && !closed && !limitReached;
  const chromeHidden = fullScreen && !showProtection && !linkSheetVisible;
  const showInstagramTabBar = appId === 'instagram' && currentRoute === 'inbox' && !instagramNav;

  // Schedules and strict mode change the effective blockers over time; a hidden page catches up when it is shown.
  useEffect(() => {
    if (!active) return undefined;
    void reconcileStrictModeState(); refresh((n) => n + 1);
    const interval = setInterval(() => { void reconcileStrictModeState(); refresh((n) => n + 1); }, 15_000);
    return () => clearInterval(interval);
  }, [active, schedules, strict, enabled, filters, remoteConfigRevision, sleepPlan, pro]);

  useEffect(() => () => setDiagnostics(appId, null), [appId, setDiagnostics]);

  useEffect(() => {
    if (active) { setOpenCount((n) => n + 1); setSeen(0); lastVideo.current = ''; webRef.current?.revalidate(); return; }
    // Leaving closes transient UI, like unmounting the old screen did.
    setShowProtection(false); setMenuExpanded(false); setLinkSheetVisible(false); setAccountsOpen(false);
    setSleepTimer(null); setSleepSheetOpen(false);
  }, [active]);

  useEffect(() => {
    if (!sleepTimer) return undefined;
    const timer = setTimeout(() => { setSleepTimer(null); setSleepSheetOpen(false); setMenuExpanded(false); setSleepEndedIn(openCount); }, Math.max(0, sleepTimer.endsAt - Date.now()));
    return () => clearTimeout(timer);
  }, [sleepTimer, openCount]);

  const handledRequest = useRef(requestKey);
  useEffect(() => {
    if (!active || !requestKey || handledRequest.current === requestKey) return;
    handledRequest.current = requestKey;
    if (requestedUrl) webRef.current?.navigate(requestedUrl);
  }, [active, requestKey, requestedUrl]);

  useEffect(() => { if (active) setStatusBarHidden(chromeHidden); }, [active, chromeHidden, setStatusBarHidden]);
  useEffect(() => { if (active) setStatusBarStyle(statusBarStyle); }, [active, statusBarStyle, setStatusBarStyle]);

  useEffect(() => {
    if (counting) void startSession(appId);
    else void endSession(appId);
  }, [appId, counting]);
  useEffect(() => () => { void endSession(appId); }, [appId]);

  const openSettings = useCallback(() => router.push({ pathname: '/app-settings/[appId]', params: { appId, returnToBrowser: '1' } }), [appId]);
  const leaveBrowser = useCallback(() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)'); }, []);
  useEffect(() => {
    if (Platform.OS !== 'android' || !active) return undefined;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showProtection) setShowProtection(false);
      else if (menuExpanded) setMenuExpanded(false);
      else if (closed || limitReached) leaveBrowser();
      else if (navigation?.canGoBack) webRef.current?.goBack(); else leaveBrowser();
      return true;
    });
    return () => listener.remove();
  }, [active, navigation?.canGoBack, leaveBrowser, showProtection, menuExpanded, closed, limitReached]);

  /** The real TikTok was opened to confirm a sign-in: it is blocked again as soon as the page is signed in. */
  const confirmingInApp = useRef(false);
  const signInWithApp = (url: string) => {
    const name = appCatalog.tiktok.name;
    Alert.alert(t('simple.appSignIn.title'), t(tiktokStaysOpen() ? 'simple.appSignIn.bodyOpen' : 'simple.appSignIn.body', { minutes: TIKTOK_SIGN_IN_MINUTES }), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('simple.appSignIn.open'), onPress: () => void signInWithTikTokApp(url).then((result) => {
        if (result === 'opened') { confirmingInApp.current = !tiktokStaysOpen(); return; }
        Alert.alert(t('simple.appSignIn.title'), t(result === 'noPostsLeft' ? 'browser.postModeNone' : result === 'strictActive' ? 'browser.postModeStrict' : result === 'notInstalled' ? 'simple.appSignIn.notInstalled' : 'browser.postModeOpenFailed', { name }));
      }) },
    ]);
  };

  const openWebsite = (url: string) => {
    webRef.current?.navigate(url);
    setMenuExpanded(false);
  };

  const blockDetectedContent = () => {
    if (!canShowPaid) return;
    if (!canUseFeature(pro, 'instagramCleanBrowsing')) { router.push({ pathname: '/pro', params: { source: 'instagram_clean_browsing' } }); return; }
    if (isPlatformLocked(appId) || (cleanModeEnabled && activeFilters.sponsoredPosts && activeFilters.suggestedPosts)) { openSettings(); return; }
    useAppStore.getState().setAppEnabled(appId, true);
    useAppStore.getState().setFilter(appId, 'sponsoredPosts', true);
    useAppStore.getState().setFilter(appId, 'suggestedPosts', true);
  };

  const manageAccountUrl = appId === 'instagram' ? 'https://www.instagram.com/accounts/edit/' : appId === 'tiktok' ? 'https://www.tiktok.com/setting' : 'https://m.youtube.com/account';
  const changeAccount = async (id?: string, retryId?: string) => {
    if (changing.current || instagramAccountsLocked()) return false;
    if (!id && !retryId && !username && isInstagramAuthenticationUrl(navigation?.url ?? '')) {
      setAccountsOpen(false);
      return true;
    }
    changing.current = true;
    const home = instagramStartUrl(activeFilters);
    // Keep the current page intact while checking whether the selected sign-in is usable.
    const beforeClear = () => {
      setChangingAccount(true);
      setPageReady(false);
      setNavigation(null);
      setInstagramNav(true);
      setAppearance({ backgroundColor: c.background, isStory: false });
      setInitialUrl(home);
      setPageVersion(version => version + 1);
    };
    try {
      const changed = await (id ? switchInstagramAccount(id, beforeClear) : addInstagramAccount(retryId, beforeClear));
      if (changed) {
        setInitialUrl(id ? home : INSTAGRAM_LOGIN);
        setCurrentRoute(getSocialBrowserRoute(appId, id ? home : INSTAGRAM_LOGIN));
        setContentCounts({ ads: 0, suggested: 0 });
        setAccountsOpen(false);
      }
      return changed;
    } finally {
      changing.current = false;
      setChangingAccount(false);
    }
  };
  const openAccount = () => {
    setMenuExpanded(false);
    if (appId === 'instagram') { setAccountsOpen(true); return; }
    Alert.alert(t('browser.accounts'), t('browser.accountBody', { name: app?.name }), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('browser.manageAccount'), onPress: () => openWebsite(manageAccountUrl) },
    ]);
  };

  const handleEvent = (event: SocialWebViewEvent) => {
    if (changing.current) return;
    if (event.type === 'POSTS_SEEN') { setSeen((count) => count + event.count); return; }
    if (event.type === 'ACCOUNT') { void instagramAccountDetected(event.username, event.avatar).catch(() => undefined); return; }
    if (event.type === 'NAV_BAR') { setInstagramNav(event.visible); return; }
    if (event.type === 'OPEN_ACCOUNTS') { if (active) openAccount(); return; }
    if (event.type === 'CONTENT_DETECTED') {
      setContentCounts((counts) => ({ ...counts, [event.feature === 'sponsoredPosts' ? 'ads' : 'suggested']: counts[event.feature === 'sponsoredPosts' ? 'ads' : 'suggested'] + event.count }));
      return;
    }
    const current = useAppStore.getState().webViewDiagnostics[appId];
    const base = current ?? { currentUrl: safePath(appId, navigation?.url), cleanMode: cleanModeEnabled, injectedScriptActive: false, observerActive: false, lastInjectionAt: '', blockerConfig: activeFilters };
    if (event.type === 'READY') {
      setDiagnostics(appId, {
        ...base,
        currentUrl: base.currentUrl || safePath(appId, navigation?.url),
        cleanMode: cleanModeEnabled,
        injectedScriptActive: true,
        observerActive: event.observerActive,
        lastInjectionAt: new Date().toLocaleTimeString(),
        blockerConfig: activeFilters,
      });
    } else if (event.type === 'FILTER_APPLIED') {
      setDiagnostics(appId, { ...base, lastFilterPassAt: new Date().toLocaleTimeString(), filterCounts: { ...base.filterCounts, [event.feature]: (base.filterCounts?.[event.feature] ?? 0) + event.count } });
    } else if (event.type === 'URL_CHANGED') {
      setCurrentRoute(event.route);
      setDiagnostics(appId, { ...base, currentUrl: event.route, cleanMode: cleanModeEnabled, blockerConfig: activeFilters });
    } else if (event.type === 'BLOCKED_NAVIGATION') {
      setShowProtection(true);
      setDiagnostics(appId, { ...base, lastFilterPassAt: new Date().toLocaleTimeString() });
      if (event.platform === 'instagram' && (event.feature === 'reels' || event.feature === 'explore')) void trackBlockedNavigation('instagram', event.feature);
      if (event.platform === 'youtube' && event.feature === 'shorts') void trackBlockedNavigation('youtube', 'shorts');
      if (event.platform === 'tiktok') {
        // Friends counts with Following, as before it had its own switch; search is a page, not a feed.
        if (event.feature !== 'search') void trackBlockedNavigation('tiktok', event.feature === 'friends' ? 'following' : event.feature);
      }
    }
  };

  const handleNavigation = (value: WebViewNavigation) => {
    if (changing.current) return;
    setNavigation(value);
    const route = getSocialBrowserRoute(appId, value.url);
    if (confirmingInApp.current && appId === 'tiktok' && !isSocialSignInPage(appId, value.url)) {
      confirmingInApp.current = false;
      void endTemporaryAccess().catch(() => undefined);
    }
    if (appId === 'instagram' && !value.loading && (route === 'inbox' || route === 'feed' || route === 'profile')) {
      void refreshInstagramAccount().catch(() => undefined);
    }
    // Each different video page counts once; the URL is compared here and never stored.
    const video = route === 'watch' && appId !== 'instagram' ? openedVideoKey(appId, value.url) : '';
    if (video && video !== lastVideo.current) setSeen((count) => count + 1);
    lastVideo.current = video || lastVideo.current;
    setCurrentRoute(route);
    const current = useAppStore.getState().webViewDiagnostics[appId];
    if (current) setDiagnostics(appId, { ...current, currentUrl: safePath(appId, value.url) });
  };

  if (!app?.supported) return <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}><Text style={{ color: c.text, padding: 24 }}>{t('unavailable')}</Text></SafeAreaView>;
  if (limitReached || closed) return <SafeAreaView style={{ flex: 1, backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
    <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{t(limitReached ? 'ui.limitReached' : sleepOver ? 'proFilters.sleep.over' : 'proFilters.session.over')}</Text>
    <Text style={{ color: c.text2, fontSize: 14, lineHeight: 19, textAlign: 'center' }}>{limitReached ? t(familyLimit ? 'family.limitReachedBody' : 'ui.dailyLimitsBody')
      : sleepOver ? t('proFilters.sleep.overBody') : t('proFilters.session.overBody', { time: formatDuration(sessionLimit ?? 0, locale) })}</Text>
    <Pressable accessibilityRole="button" onPress={leaveBrowser} style={{ paddingHorizontal: 24, paddingVertical: 14, borderRadius: 22, backgroundColor: c.soft }}>
      <Text style={{ color: c.ink, fontSize: 15, fontWeight: '700' }}>{t('browser.leave')}</Text>
    </Pressable>
  </SafeAreaView>;

  return <View style={{ flex: 1, backgroundColor: c.background }}>
    {Platform.OS !== 'ios' && active ? <StatusBar hidden={chromeHidden} style={statusBarStyle} animated /> : null}
    <SafeAreaView edges={[]}
      accessibilityElementsHidden={showProtection} importantForAccessibility={showProtection ? 'no-hide-descendants' : 'auto'}
      style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ flex: 1 }}>
        {!fullScreen && !appearance.isStory ? <BrowserTopStrip key={`strip-${openCount}`} active={counting}
          account={appId === 'instagram' && !accountLocked && canSwitchInstagramAccounts() ? { username, open: openAccount } : undefined}
          background={appearance.backgroundColor} count={seen} unit={appId === 'instagram' ? 'posts' : 'videos'} /> : null}
        <BrowserSessionBar visible={canShowPaid && !fullScreen && appId === 'instagram' && pageReady && currentRoute === 'feed'
          && !(cleanModeEnabled && activeFilters.sponsoredPosts && (activeFilters.suggestedPosts || !pro))}
          ads={contentCounts.ads} suggested={contentCounts.suggested}
          background={appearance.backgroundColor} dark={isDarkColor(appearance.backgroundColor)} onBlock={blockDetectedContent} />
        {!fullScreen && showHomeCleanMessage ? <View style={{ backgroundColor: c.primarySoft, paddingHorizontal: 14, paddingVertical: 10 }}>
          <Text style={{ color: c.text, fontSize: 12, lineHeight: 17 }}>{t(activeFilters.searchOnly ? 'proFilters.searchOnlyMessage' : 'youtubeHomeCleanMessage')}</Text>
        </View> : null}
        {showSignInHint ? <View style={{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.surface }}>
          <Text style={{ color: c.text, fontSize: 12, lineHeight: 17 }}>{t(appId === 'tiktok' ? 'simple.appSignIn.hintTikTok' : 'simple.appSignIn.hintPasswords')}</Text>
        </View> : null}
        {/* Drop the old document and its Back history before changing Instagram cookies. */}
        {changingAccount ? <View style={{ flex: 1 }} /> : <CleanSocialWebView key={pageVersion} ref={webRef} platform={appId} initialUrl={initialUrl}
          fullScreen coverTop={fullScreen || appearance.isStory} onAppearanceChange={setAppearance} active={active}
          // TikTok's own bottom bar leaves no room for the iPhone home indicator.
          padBottom={!showInstagramTabBar && (Platform.OS === 'android' || appId === 'tiktok')}
          blockerConfig={activeFilters} enabled={effective.blocking}
          onNavigationChange={handleNavigation} onEvent={handleEvent}
          onSettings={openSettings} onPageReadyChange={setPageReady}
          onAppSignIn={signInWithApp}
          onContentProcessGone={active ? undefined : () => onTerminated(appId)} />}
        {showInstagramTabBar ? <InstagramTabBar background={appearance.backgroundColor} avatar={avatar}
          onHome={() => openWebsite(INSTAGRAM_HOME)} onSearch={() => openWebsite('https://www.instagram.com/explore/')}
          onProfile={() => openWebsite(username ? `https://www.instagram.com/${username}/` : 'https://www.instagram.com/accounts/edit/')} /> : null}
        <BrowserFloatingMenu expanded={menuExpanded}
          fullScreen={fullScreen} onToggleFullScreen={() => { setFullScreen((value) => !value); setMenuExpanded(false); }}
          canGoBack={Boolean(navigation?.canGoBack)} canGoForward={Boolean(navigation?.canGoForward)}
          onToggle={() => setMenuExpanded((value) => !value)}
          onBack={() => { setMenuExpanded(false); if (navigation?.canGoBack) webRef.current?.goBack(); else leaveBrowser(); }}
          onHome={() => { setMenuExpanded(false); router.dismissTo('/(tabs)'); }} onReload={() => { setMenuExpanded(false); webRef.current?.reload(); }}
          onForward={() => { setMenuExpanded(false); webRef.current?.goForward(); }}
          onAccount={openAccount} onLink={() => { setMenuExpanded(false); setLinkSheetVisible(true); }}
          onSettings={() => { setMenuExpanded(false); openSettings(); }}
          sleepLabel={appId !== 'youtube' || !canShowPaid ? null : sleepTimer ? `${t('proFilters.sleep.title')} · ${formatDuration(sleepTimer.minutes, locale)}` : t('proFilters.sleep.title')}
          onSleep={() => {
            setMenuExpanded(false);
            if (canUseFeature(pro, 'sleepTimer')) setSleepSheetOpen(true); else router.push({ pathname: '/pro', params: { source: 'youtube_filters' } });
          }} />
      </View>
    </SafeAreaView>
    {appId === 'instagram' && accountsOpen ? <InstagramAccountsSheet onClose={() => setAccountsOpen(false)}
      onChange={changeAccount} onManage={() => openWebsite(manageAccountUrl)} /> : null}
    <MinutesSheet visible={sleepSheetOpen} title={t('proFilters.sleep.title')} message={t('proFilters.sleep.hint')} off={t('proFilters.sleep.off')} options={SLEEP_TIMER_OPTIONS} value={sleepTimer?.minutes ?? null}
      onClose={() => setSleepSheetOpen(false)} onPick={(minutes) => { setSleepSheetOpen(false); setSleepTimer(minutes === null ? null : { minutes, endsAt: Date.now() + minutes * 60_000 }); }} />
    <BrowserLinkSheet appId={appId} name={app.name} visible={linkSheetVisible}
      onClose={() => setLinkSheetVisible(false)} onOpen={openWebsite} />
    {showProtection ? <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: c.background }}>
      <ProtectedScreen appId={appId} onReturn={() => setShowProtection(false)} />
    </View> : null}
  </View>;
});

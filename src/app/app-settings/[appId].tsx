import { PRO_ENABLED } from '../../config/release';
import { Text } from '../../components/Typography';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '../../components/Icon';
import { AlertBanner, IconTile, ListCard, Note, ProBadge, Screen, SettingRow, Sheet, SheetActions, Toggle, TopBar } from '../../components/ui';
import { AppIcon } from '../../components/AppIcon';
import { appCatalog } from '../../features/apps/catalog';
import { useAppStore } from '../../store/appStore';
import { useFamilyStore } from '../../store/familyStore';
import { sentences } from '../../features/family/format';
import { useAppTheme } from '../../theme';
import type { BlockingSwitch, SocialAppId } from '../../types/app';
import { isPlatformLocked } from '../../services/strict-mode/strictModeController';
import { useSubscription } from '../../hooks/useSubscription';
import { canUseFeature, isFeatureAvailable, type SubscriptionFeature } from '../../services/subscription/subscriptionService';
import type { PaywallSource } from '../../services/subscription/types';
import { NativeAppProtectionCard } from '../../features/protection/NativeAppProtectionCard';
import { BlockingSwitches } from '../../features/protection/BlockingSwitches';
import { shortVideoBlockedApps } from '../../services/protection/engine';
import { enableAfterNativeBlock } from '../../features/protection/nativeAppSetup';
import { CelebrationBurst, TurnOffSheet } from '../../features/protection/FrictionControls';
import { turnOffTarget } from '../../features/protection/turnOffFriction';
import { inActiveChallenge, protectedApps } from '../../services/together/sync';
import { useOnboardingStore } from '../../store/onboardingStore';
import { openInsideOwnMinute } from '../../features/apps/openSocialApp';
import { useRealAppFeedName } from '../../features/protection/useRealAppFeedName';
import { ProFiltersCard } from '../../features/apps/ProFiltersCard';
import { appDailySavings, SHORT_VIDEO_FILTER, usualMinutes, type SavingsAppId } from '../../features/savings/savings';

const filterIcons: Record<string, IconName> = {
  reels: 'reels',
  explore: 'explore',
  recommendations: 'layers',
  suggestedPosts: 'plusSquare',
  sponsoredPosts: 'megaphone',
  sponsoredContent: 'megaphone',
  ads: 'megaphone',
  shorts: 'shorts',
  homeRecommendations: 'home',
  homeFeed: 'feed',
  stories: 'eyeOff',
  messagesOnly: 'mail',
};

export default function AppSettingsScreen() {
  const { appId: raw } = useLocalSearchParams<{ appId: string; returnToBrowser?: string }>();
  const appId = raw as SocialAppId;
  const app = appCatalog[appId];
  const { t } = useTranslation();
  const c = useAppTheme();
  const isPro = useSubscription().isPro;
  const saved = useAppStore((state) => state.apps[appId]);
  const setAppEnabled = useAppStore((state) => state.setAppEnabled);
  const setFilter = useAppStore((state) => state.setFilter);
  // OwnMinute Family: on a supervised phone the parent's rules for this app cannot be weakened here.
  const familyParent = useFamilyStore((state) => state.role === 'child' && state.supervision ? state.supervision.parentName : null);
  const setBlocking = useAppStore((state) => state.setBlocking);
  const nativeBlockOn = useAppStore((state) => shortVideoBlockedApps({ [appId]: state.apps[appId] }).includes(appId));
  const strict = useAppStore((state) => state.strictSession);
  const locked = isPlatformLocked(appId, strict);
  const realAppFeed = useRealAppFeedName(app?.supported ? appId : null);
  // Changes apply at once: turning on is a 2-second hold, turning off goes through TurnOffSheet.
  const enabled = saved?.enabled ?? false;
  const filters = saved?.filters ?? {};
  const [turnOff, setTurnOff] = useState<{ filter: string | null; blocking?: BlockingSwitch } | null>(null);
  const [banner, setBanner] = useState<{ title: string; message: string } | null>(null);
  // One counter per control ('master' or a filter key); bumping it plays the celebration burst there.
  const [bursts, setBursts] = useState<Record<string, number>>({});
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (flashTimer.current) clearTimeout(flashTimer.current); }, []);
  const showPaid = PRO_ENABLED && familyParent === null;
  const [lockedFeature, setLockedFeature] = useState<{ title: string; source: PaywallSource } | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const visibleEnabled = locked ? true : enabled;
  const usualSource = useOnboardingStore((state) => state.source);
  const shortFormMinutes = useOnboardingStore((state) => state.shortFormMinutes);
  const measured = useOnboardingStore((state) => state.measured);
  const savingsApp = appId === 'instagram' || appId === 'youtube' || appId === 'tiktok' ? appId as SavingsAppId : null;
  const usual = usualMinutes(usualSource, shortFormMinutes, measured?.minutes ?? null);
  const perDay = savingsApp ? appDailySavings(savingsApp, { enabled: visibleEnabled, filters }, usual) : 0;
  const shortVideo = savingsApp ? SHORT_VIDEO_FILTER[savingsApp] : null;
  const shortVideoName = appId === 'instagram' ? 'Reels' : appId === 'tiktok' ? 'For You' : 'Shorts';

  const explainLock = () => Alert.alert(t('strictActive'), t('strictCannotChange'));
  const filterTitles: Record<string, string> = {
    homeFeed: 'ui.homeFeed',
    stories: 'features.stories',
    messagesOnly: 'features.messagesOnly',
    reels: 'reels',
    explore: 'explore',
    recommendations: 'recommendations',
    suggestedPosts: 'suggestedPosts',
    sponsoredPosts: 'ads',
    sponsoredContent: 'ads',
    ads: 'ads',
    shorts: 'shorts',
    homeRecommendations: 'homeRecommendations',
    forYou: 'ui.forYou',
    following: 'ui.following',
    friends: 'ui.friends',
  };
  const filterFeatures: Partial<Record<string, { feature: SubscriptionFeature; source: PaywallSource }>> =
    appId === 'instagram'
      ? {
          homeFeed: { feature: 'instagramHomeFeed', source: 'instagram_recommendations' },
          reels: { feature: 'instagramReels', source: 'instagram_clean_browsing' },
          sponsoredPosts: { feature: 'instagramSponsored', source: 'instagram_clean_browsing' },
          stories: { feature: 'instagramStories', source: 'instagram_clean_browsing' },
          messagesOnly: { feature: 'focusedMessages', source: 'instagram_clean_browsing' },
          explore: { feature: 'instagramExplore', source: 'instagram_explore' },
          recommendations: { feature: 'instagramRecommendations', source: 'instagram_recommendations' },
          suggestedPosts: { feature: 'instagramSuggestedPosts', source: 'instagram_suggested_posts' },
        }
      : appId === 'tiktok'
      ? {
          forYou: { feature: 'tiktokForYou', source: 'tiktok_feeds' },
          following: { feature: 'tiktokFollowing', source: 'tiktok_feeds' },
          friends: { feature: 'tiktokFriends', source: 'tiktok_feeds' },
          explore: { feature: 'tiktokExplore', source: 'tiktok_feeds' },
        }
      : {
          shorts: { feature: 'youtubeShorts', source: 'youtube_related_recommendations' },
          homeRecommendations: { feature: 'youtubeHomeRecommendations', source: 'youtube_home_recommendations' },
          recommendations: { feature: 'youtubeRelatedRecommendations', source: 'youtube_related_recommendations' },
          explore: { feature: 'youtubeExplore', source: 'youtube_home_recommendations' },
        };

  const flash = (title: string, message: string) => {
    setBanner({ title, message });
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setBanner(null), 1800);
  };
  const burst = (key: string) => setBursts((state) => ({ ...state, [key]: (state[key] ?? 0) + 1 }));
  const celebrate = (key: string) => { burst(key); flash(t('friction.turnedOn'), t('design.savedDetail')); };
  // Reels/Shorts blocking starts only after the original app is blocked; other filters turn on directly.
  const blockFirst = (enable: () => void) => {
    if (!savingsApp) { enable(); return; }
    void enableAfterNativeBlock(appId, app.name, shortVideoName, (blocked) => { enable(); setBlocking(appId, 'blockNativeApp', blocked); }).catch(() => Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.failed')));
  };
  const enableMaster = () => {
    if (locked) { explainLock(); return; }
    const turnOn = () => { setAppEnabled(appId, true); celebrate('master'); };
    if (shortVideo && filters[shortVideo]) blockFirst(turnOn); else turnOn();
  };
  // No banner for one filter: it would push the list down under the next tap.
  const enableFilter = (filter: string) => {
    if (locked) { explainLock(); return; }
    const turnOn = () => { setFilter(appId, filter, true); burst(filter); };
    if (enabled && filter === shortVideo) blockFirst(turnOn); else turnOn();
  };
  // During a group challenge, opening the real app is a break the group sees (OwnMinute Together).
  const requestTurnOff = (change: { filter: string | null; blocking?: BlockingSwitch }) => {
    const opensRealApp = change.blocking ? change.blocking === 'blockNativeApp' : change.filter === null;
    const inGroup = opensRealApp && inActiveChallenge() && protectedApps().includes(appId);
    if (turnOffTarget({ hardMode: locked, activeChallenge: inGroup }) === 'break') { router.push({ pathname: '/together/break', params: { app: appId } }); return; }
    setTurnOff(change);
  };
  const keepOn = (engaged: boolean) => { setTurnOff(null); if (engaged) flash(t('friction.keptTitle'), t('friction.keptBody')); };
  const finishTurnOff = () => {
    if (!turnOff) return;
    if (turnOff.blocking) setBlocking(appId, turnOff.blocking, false);
    else if (turnOff.filter) setFilter(appId, turnOff.filter, false); else setAppEnabled(appId, false);
    setTurnOff(null);
  };
  // What turning something off costs: real minutes only for the short-video filter (or clean mode as a whole).
  const turnOffMinutes = (filter: string | null, blocking?: BlockingSwitch) => blocking ? 0 : filter === null ? perDay : savingsApp && filter === shortVideo && enabled ? usual[savingsApp] : 0;

  if (!app?.supported) {
    return (
      <Screen glowDarkOnly>
        <TopBar title={app?.name ?? t('apps')} icon={<AppIcon appId={appId} size={30} />} />
        <Note tone="accent" icon="info">{t('unavailable')}</Note>
      </Screen>
    );
  }

  const visibleFilters = (appId === 'instagram'
    ? ['reels', 'messagesOnly', 'explore', 'stories', 'recommendations', 'suggestedPosts', 'sponsoredPosts', 'homeFeed']
    : appId === 'tiktok' ? ['forYou', 'following', 'friends', 'explore']
    : ['shorts', 'recommendations', 'homeRecommendations', 'explore']).filter((filter) => !filterFeatures[filter] || isFeatureAvailable(filterFeatures[filter]!.feature, showPaid));
  // Free version: the short-video filter is the only one, so clean mode and that filter are a single control.
  const singleFilter = visibleFilters.length === 1 && visibleFilters[0] === shortVideo;
  const connectedOn = visibleEnabled && (!singleFilter || !shortVideo || locked || Boolean(filters[shortVideo]));
  const enableShortVideo = () => {
    if (locked) { explainLock(); return; }
    blockFirst(() => {
      if (!useAppStore.getState().apps[appId].enabled) setAppEnabled(appId, true);
      if (shortVideo && !useAppStore.getState().apps[appId].filters[shortVideo]) setFilter(appId, shortVideo, true);
      celebrate('master');
    });
  };
  // Free users cannot turn the short-video block off: it is always on, even for apps not added to OwnMinute.
  const feedFixed = Boolean(shortVideo) && !canUseFeature(isPro, 'shortVideoControl');
  const feedAccess = shortVideo ? { feature: 'shortVideoControl' as const, source: filterFeatures[shortVideo]?.source ?? 'instagram_clean_browsing' } : undefined;
  const showFeedPro = () => { if (feedAccess) setLockedFeature({ title: t('ui.blockFeed', { feature: shortVideoName }), source: feedAccess.source }); };
  const moreFilters = visibleFilters.filter((filter) => filter !== shortVideo || isFeatureAvailable('shortVideoControl'));
  // Friends had no switch of its own at first: until someone sets it, it follows Following.
  const filterSaved = (filter: string) => Boolean(filter === 'friends' ? filters.friends ?? filters.following : filters[filter]);
  const moreOn = moreFilters.filter(filterSaved).length;
  return (
    <Screen glowDarkOnly>
      <TopBar title={app.name} icon={<AppIcon appId={appId} size={30} />} />
      <AlertBanner visible={Boolean(banner)} title={banner?.title ?? ''} message={banner?.message ?? ''} />
      {locked ? <Note tone="amber" icon="lock">{t('strictCannotChange')}</Note> : null}
      {familyParent !== null ? <Note tone="mint" icon="lock">{sentences(t('family.child.lockedBy', { parent: familyParent || t('family.child.yourParent') }))}</Note> : null}

      {/* Free core: one switch. Turning it on asks to block the real app; turning it off goes behind the typing step. */}
      <ListCard>
        <SettingRow last={!savingsApp} icon={<IconTile name={appId === 'youtube' ? 'shorts' : 'reels'} tone={connectedOn || feedFixed ? 'mint' : 'accent'} />}
          title={t('ui.blockFeed', { feature: shortVideoName })} subtitle={locked ? t('strictLockedLabel') : undefined}
          right={feedFixed ? <Pressable accessibilityRole="button" disabled={!isFeatureAvailable('shortVideoControl')} hitSlop={8} onPress={showFeedPro}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="lock" size={13} color={c.mintInk} strokeWidth={2.4} />
            <Text style={{ color: c.mintInk, fontSize: 13, fontWeight: '600' }}>{t('ui.alwaysOn')}</Text>
          </Pressable> : <View>
            <Toggle label={t('ui.blockFeed', { feature: shortVideoName })} value={connectedOn} disabled={locked} onDisabledPress={explainLock}
              onChange={(next) => { if (next) { if (singleFilter) enableShortVideo(); else enableMaster(); } else requestTurnOff({ filter: null }); }} />
            <CelebrationBurst trigger={bursts.master ?? 0} />
          </View>} />
        {savingsApp ? <BlockingSwitches appId={appId} name={app.name} feature={shortVideoName} locked={locked} onLockedPress={explainLock} onRequestTurnOff={(blocking) => requestTurnOff({ filter: null, blocking })} /> : null}
      </ListCard>
      {savingsApp ? <NativeAppProtectionCard appId={appId} name={app.name} feature={shortVideoName} filterOn={nativeBlockOn} /> : null}
      {/* Android: Home opens the real app, so the version inside OwnMinute and what its filters cover are named here. */}
      {realAppFeed ? <ListCard><SettingRow last icon={<IconTile name="globe" />} title={t('simple.feedOnly.inside', { name: app.name })} subtitle={t('simple.feedOnly.insideHint')} onPress={() => openInsideOwnMinute(appId)} /></ListCard> : null}

      {singleFilter ? null : <>
        {/* While Pro is off the short-video block can't be turned off; it is shown above as "Always on", not again here with a Pro badge. */}
        {/* Closed at first, so the screen opens on the one switch that matters. */}
        <ListCard>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: moreOpen }} onPress={() => setMoreOpen((open) => !open)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, opacity: pressed ? 0.7 : 1 })}>
            <IconTile name="sliders" />
            <Text style={{ flex: 1, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{t('features.moreFilters')}</Text>
            <Text style={{ color: c.text2, fontSize: 13, fontWeight: '500' }}>{moreOn ? t('simple.filtersOn', { count: moreOn }) : t('simple.off')}</Text>
            <View style={{ transform: [{ rotate: moreOpen ? '-90deg' : '90deg' }] }}><Icon name="chevron" size={16} color={c.text3} /></View>
          </Pressable>
        {moreOpen ? <View>
          {moreFilters.map((filter, index) => {
            const unsupported = filter === 'ads' || filter === 'sponsoredContent';
            const strictBaseline = appId === 'instagram' ? filter === 'reels' : appId === 'tiktok' ? filter === 'forYou' : appId === 'youtube' && filter === 'shorts';
            const access = feedFixed && filter === shortVideo ? feedAccess : filterFeatures[filter];
            const proLocked = Boolean(access && !canUseFeature(isPro, access.feature));
            const visibleFilter = feedFixed && filter === shortVideo ? true : proLocked ? false : locked && (strictBaseline || Boolean(strict?.filters[appId]?.[filter])) ? true : filterSaved(filter);
            const showPro = () => {
              if (access) setLockedFeature({ title: t(filterTitles[filter] ?? filter), source: access.source });
            };
            const label = t(filterTitles[filter] ?? filter);
            const experimental = (appId === 'instagram' && (filter === 'stories' || filter === 'messagesOnly' || filter === 'sponsoredPosts')) || (appId === 'youtube' && filter === 'explore');
            const subtitle = locked ? t('strictLockedLabel') : unsupported ? t('ui.unavailableNow') : experimental ? t('features.experimental') : null;
            return (
              <Pressable
                key={filter}
                disabled={!(locked || proLocked)}
                onPress={locked ? explainLock : proLocked ? showPro : undefined}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.line }}
              >
                <IconTile name={filterIcons[filter] ?? 'sparkle'} tone="neutral" />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ flexShrink: 1, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{label}</Text>
                    {proLocked ? <ProBadge /> : null}
                  </View>
                  {subtitle ? <Text style={{ color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{subtitle}</Text> : null}
                </View>
                <View>
                  <Toggle label={label} value={visibleFilter} disabled={locked || unsupported || proLocked} onDisabledPress={locked ? explainLock : proLocked ? showPro : undefined}
                    onChange={(next) => { if (next) enableFilter(filter); else requestTurnOff({ filter }); }} />
                  <CelebrationBurst trigger={bursts[filter] ?? 0} />
                </View>
              </Pressable>
            );
          })}
        </View> : null}
        </ListCard>
      </>}

      {/* Pro filters: shown open, with what each one does. */}
      {savingsApp && showPaid ? <ProFiltersCard appId={savingsApp} name={app.name} shortVideoName={shortVideoName} isPro={isPro} locked={locked}
        lockedOn={(filter) => Boolean(strict?.filters[appId]?.[filter])} bursts={bursts} onLockedPress={explainLock} onEnable={enableFilter} onRequestTurnOff={(filter) => setTurnOff({ filter })} /> : null}

      <TurnOffSheet target={turnOff?.filter || turnOff?.blocking ? 'filter' : 'app'} visible={Boolean(turnOff)} name={turnOff?.blocking === 'blockNativeApp' ? t('browser.blockRealApp', { name: app.name }) : turnOff?.blocking === 'blockWebsite' ? t('browser.blockWebsite') : turnOff?.filter ? t(filterTitles[turnOff.filter] ?? `proFilters.${appId}.${turnOff.filter}.title`) : singleFilter ? shortVideoName : t('cleanMode')} minutesPerDay={turnOff ? turnOffMinutes(turnOff.filter, turnOff.blocking) : 0} onKeep={keepOn} onTurnOff={finishTurnOff} />

      <Sheet visible={showPaid && Boolean(lockedFeature)} onClose={() => setLockedFeature(null)} title={lockedFeature?.title ?? t('subscription.proFeature')} message={t(appId === 'instagram' ? 'browser.cleanModeProDetail' : 'subscription.featureUpsell')}>
        <SheetActions
          cancel={t('subscription.notNow')}
          confirm={t('subscription.viewPro')}
          onCancel={() => setLockedFeature(null)}
          onConfirm={() => {
            const source = lockedFeature?.source ?? 'settings';
            setLockedFeature(null);
            router.push({ pathname: '/pro', params: { source } });
          }}
        />
      </Sheet>
    </Screen>
  );
}

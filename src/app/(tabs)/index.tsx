import { BlockingHealthCard } from '../../features/protection/BlockingHealthCard';
import { PRO_ENABLED } from '../../config/release';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { Icon } from '../../components/Icon';
import { AppIcon } from '../../components/AppIcon';
import { CircleButton, Heading, HeroCard, IconTile, ListCard, Screen, SettingRow, StatusDot } from '../../components/ui';
import { AVAILABLE_APPS, appCatalog } from '../../features/apps/catalog';
import { useAppStore } from '../../store/appStore';
import { useAppTheme } from '../../theme';
import { getLocalAnalytics } from '../../services/analytics/localAnalytics';
import { getDailyStatistics } from '../../services/analytics/statisticsCalculator';
import { useStatisticsStore } from '../../store/statisticsStore';
import { useSubscriptionStore } from '../../store/subscriptionStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { getEffectiveAppConfig } from '../../services/blockers/effective';
import { useOnboardingStore } from '../../store/onboardingStore';
import { appDailySavings, savedSoFar, usualMinutes, type SavingsAppId } from '../../features/savings/savings';
import { formatDuration } from '../../utils/formatDuration';
import { BrowserLinkSheet } from '../../features/webview/BrowserLinkSheet';
import { FirstStepsCard } from '../../features/home/FirstStepsCard';
import { HintRow } from '../../features/home/HintRow';
import { firstSteps } from '../../features/home/firstSteps';
import { PlanHintCard, showPlanHint } from '../../features/home/PlanHintCard';
import { currentRealAppFeedName, useRealAppFeedName } from '../../features/protection/useRealAppFeedName';
import { openSocialApp } from '../../features/apps/openSocialApp';
import { isRealAppBlocked } from '../../features/protection/nativeAppSetup';
import { shortVideoBlockedApps } from '../../services/protection/engine';
import { refreshTogether } from '../../services/together/sync';
import { useFamilyStore } from '../../store/familyStore';
import { useAccountStore } from '../../store/accountStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';

const apps = AVAILABLE_APPS;
const featureName: Record<SavingsAppId, string> = { instagram: 'Reels', youtube: 'Shorts', tiktok: 'For You' };

type TodayStats = { usedMs: number; perApp: Partial<Record<SavingsAppId, number>> };

/** Time saved today with a thin bar towards what is possible. Opens the statistics. */
function SavedCard({ saved, potential }: { saved: number; potential: number }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const locale = useAppStore((s) => s.selectedLanguage);
  const share = potential > 0 ? Math.min(1, saved / potential) : 0;
  const value = formatDuration(saved, locale);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${t('ui.savedPeriod.day')}: ${value}`} onPress={() => router.navigate('/statistics')} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
    <HeroCard style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <Text style={{ flexShrink: 1, color: c.onHero, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{t('ui.savedPeriod.day')}</Text>
        <Text style={{ color: '#FFFFFF', fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.45, fontVariant: ['tabular-nums'] }}>{value}</Text>
      </View>
      {potential > 0 ? <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}><View style={{ width: `${Math.round(share * 100)}%`, height: 6, borderRadius: 3, backgroundColor: '#A8F7DC' }} /></View>
        : <Text style={{ color: c.onHero, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{t('savings.startHint')}</Text>}
    </HeroCard>
  </Pressable>;
}

/** One app: opens it without the feed (the real app on Android, inside OwnMinute otherwise), shows whether OwnMinute hides the feed and today's time in it. */
function AppLine({ appId, usedMs, last }: { appId: SavingsAppId; usedMs: number; last: boolean }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const locale = useAppStore((s) => s.selectedLanguage);
  const active = appCatalog[appId].supported && getEffectiveAppConfig(appId).enabled;
  const name = appCatalog[appId].name;
  // OwnMinute measures its own browser only; where the real app opens, 0 minutes would be wrong.
  const realApp = useRealAppFeedName(appId) !== null;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${t('savings.open')} ${name}`} onPress={() => { void openSocialApp(appId); }}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 })}>
    <AppIcon appId={appId} size={40} />
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600' }}>{name}</Text>
      <StatusDot on={active} label={active ? t('ui.homeHidden', { feature: featureName[appId] }) : t('ui.homeNotConnected')} />
    </View>
    {realApp && usedMs < 60_000 ? null : <Text numberOfLines={1} style={{ color: c.text2, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{formatDuration(Math.round(usedMs / 60_000), locale)}</Text>}
    <Icon name="chevron" size={16} color={c.text3} strokeWidth={2.2} />
  </Pressable>;
}

const greetingKey = (hour: number) => hour < 5 ? 'ui.greetEvening' : hour < 12 ? 'ui.greetMorning' : hour < 18 ? 'ui.greetAfternoon' : 'ui.greetEvening';

export default function DashboardScreen() {
  const { t } = useTranslation();
  const appSettings = useAppStore((s) => s.apps); useAppStore((s) => s.schedules); useAppStore((s) => s.strictSession);
  useSubscriptionStore((s) => s.isPro); useWellbeingStore((s) => s.sleep);
  const source = useOnboardingStore((s) => s.source);
  const shortFormMinutes = useOnboardingStore((s) => s.shortFormMinutes);
  const measured = useOnboardingStore((s) => s.measured);
  const revision = useStatisticsStore((s) => s.revision);
  const [today, setToday] = useState<TodayStats>({ usedMs: 0, perApp: {} });
  const [now, setNow] = useState(() => new Date());
  const [linkOpen, setLinkOpen] = useState(false);
  // "Start here": undefined until this phone's history is read, so the card never flashes for a long-time user.
  const [usedBefore, setUsedBefore] = useState<boolean | undefined>();
  const stage = useAppStore((s) => s.firstSteps);
  const cleanAppOpened = useAppStore((s) => s.cleanAppOpened);
  const dailyLimits = useWellbeingStore((s) => s.dailyLimits);
  const protection = useProtectionStatusStore((s) => s.status);
  const protectionChecked = useProtectionStatusStore((s) => s.checked);
  const familyRole = useFamilyStore((s) => s.role);
  const supervised = familyRole === 'child';
  const signedIn = useAccountStore((s) => Boolean(s.user));
  const tier = useSubscriptionStore((s) => s.status?.tier);
  const planHintClosed = useAppStore((s) => s.planHintClosed);
  // For the unread count on the Friends tab. It does nothing while groups are off or nobody is signed in.
  useFocusEffect(useCallback(() => { void refreshTogether({ maxAgeMs: 60_000 }); }, []));
  useFocusEffect(useCallback(() => {
    if (revision < 0) return undefined;
    let active = true;
    setNow(new Date());
    // Savings grow through the day; refresh the clock while Home is visible.
    const tick = setInterval(() => setNow(new Date()), 60_000);
    void getLocalAnalytics().then((storage) => {
      if (!active) return;
      setUsedBefore(Object.values(storage.daily).some((entry) => entry.sessionCount > 0 || entry.cleanModeDurationMs > 0));
      const day = getDailyStatistics(storage.daily);
      const perApp: TodayStats['perApp'] = {};
      for (const entry of day.platforms) if (entry.platform === 'instagram' || entry.platform === 'youtube' || entry.platform === 'tiktok') perApp[entry.platform] = entry.durationMs;
      setToday({ usedMs: apps.reduce((sum, id) => sum + (perApp[id] ?? 0), 0), perApp });
    }).catch(() => { if (active) setUsedBefore(false); });
    return () => { active = false; clearInterval(tick); };
  }, [revision]));
  const usual = useMemo(() => usualMinutes(source, shortFormMinutes, measured?.minutes ?? null), [measured, shortFormMinutes, source]);
  // appSettings is read so the screen re-renders when filters change; effective config also applies routines.
  const potential = useMemo(() => apps.reduce((sum, id) => sum + appDailySavings(id, getEffectiveAppConfig(id, now), usual), 0), [appSettings, now, usual]); // eslint-disable-line react-hooks/exhaustive-deps
  const saved = savedSoFar(potential, today.usedMs, now);
  const missing = apps.filter((id) => !getEffectiveAppConfig(id, now).enabled);
  const blockSwitches = shortVideoBlockedApps(appSettings);
  const start = usedBefore === undefined || supervised ? null : firstSteps({
    stage,
    opened: cleanAppOpened || usedBefore,
    blocked: apps.some((id) => appSettings[id].enabled && isRealAppBlocked(id, blockSwitches.includes(id), protection, protectionChecked)),
    realApps: currentRealAppFeedName('instagram') !== null,
    limitSet: apps.some((id) => (dailyLimits[id] ?? 0) > 0),
  });
  const nextStage = start?.nextStage;
  useEffect(() => { if (nextStage) useAppStore.getState().setFirstSteps(nextStage); }, [nextStage]);
  const allSet = start?.show === 'done';
  // The "all set" card shows once: leaving Home closes it for good.
  useFocusEffect(useCallback(() => () => { if (allSet) useAppStore.getState().setFirstSteps('finished'); }, [allSet]));
  const finishStart = () => useAppStore.getState().setFirstSteps('finished');
  const planHint = showPlanHint({ paidOn: PRO_ENABLED, signedIn, role: familyRole, tier, closed: planHintClosed, startCardShowing: !start || start.show !== 'none' });
  return <Screen glow={260}>
    <Heading size="large" title={t(greetingKey(now.getHours()))} action={PRO_ENABLED ? <CircleButton label={t('design.permissions')} icon="bell" strokeWidth={1.9} onPress={() => router.push('/permissions')} /> : null} />

    <BlockingHealthCard />
    <SavedCard saved={saved} potential={potential} />

    <ListCard>
      {apps.map((appId, index) => <AppLine key={appId} appId={appId} usedMs={today.perApp[appId] ?? 0} last={index === apps.length - 1} />)}
    </ListCard>

    {/* At most one thing to do next: the guide for new users, then an app that is still off, then the plans. */}
    {start && start.show !== 'none' ? <FirstStepsCard view={start} onHide={finishStart} />
      : missing.length && start ? <HintRow icon="shieldCheck" title={t('ui.homeConnectTitle', { count: missing.length })} onPress={() => router.navigate('/focus')} />
        : planHint ? <PlanHintCard onClose={() => useAppStore.getState().closePlanHint()} /> : null}

    {/* A shared Instagram, YouTube or TikTok link opens in the clean browser, not the real app. */}
    <ListCard><SettingRow last icon={<IconTile name="link" />} title={t('ui.openLinkBar')} onPress={() => setLinkOpen(true)} /></ListCard>
    <BrowserLinkSheet name={apps.map((id) => appCatalog[id].name).join(', ')} visible={linkOpen} onClose={() => setLinkOpen(false)}
      onOpen={(url, appId) => router.push({ pathname: '/browser/[appId]', params: { appId, url } })} />
  </Screen>;
}

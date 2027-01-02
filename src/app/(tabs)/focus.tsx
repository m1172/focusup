import { PRO_ENABLED } from '../../config/release';
import { useFamilyStore } from '../../store/familyStore';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { Icon, type IconName } from '../../components/Icon';
import { AppIcon } from '../../components/AppIcon';
import { Heading, IconTile, ListCard, ProBadge, Screen, SettingRow, StatusDot, Toggle, type TileTone } from '../../components/ui';
import { useAppTheme } from '../../theme';
import { AVAILABLE_APPS, appCatalog } from '../../features/apps/catalog';
import { ExtraProtectionSettings } from '../../features/protection/ExtraProtectionSettings';
import { useAddApp } from '../../features/protection/useAddApp';
import { useDistractionBlock } from '../../features/protection/useDistractionBlock';
import { limitsState, schedulesState, sleepState, type RoutineState } from '../../features/protection/routineState';
import { useAppStore } from '../../store/appStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { useStrictMode } from '../../hooks/useStrictMode';
import { useSubscription } from '../../hooks/useSubscription';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { endTemporaryAccess, reconcileProtection } from '../../services/protection/controller';
import { comeBack } from '../../services/together/sync';
import { breaksLeft, shortVideoBlockedApps } from '../../services/protection/engine';
import { useRealAppFeedName } from '../../features/protection/useRealAppFeedName';
import { isOpenEndedSession } from '../../services/strict-mode/types';
import { canUseFeature, isFeatureAvailable, type SubscriptionFeature } from '../../services/subscription/subscriptionService';
import type { PaywallSource } from '../../services/subscription/types';
import type { SocialAppId } from '../../types/app';

type Route = '/strict-mode' | '/sleep' | '/schedule' | '/daily-limits' | '/temporary-access' | '/protection';
type Routine = { title: string; icon: IconName; tone: TileTone; feature: SubscriptionFeature; route: Route; state: RoutineState };

const clock = (seconds: number) => {
  const hours = Math.floor(seconds / 3600), minutes = Math.floor((seconds % 3600) / 60), rest = seconds % 60;
  return (hours ? `${hours}:${String(minutes).padStart(2, '0')}` : `${minutes}`) + ':' + String(rest).padStart(2, '0');
};

/** One app: a switch that adds or removes it, and a tap on the row for its settings. */
function ProtectRow({ appId, on, last, onToggle }: { appId: SocialAppId; on: boolean; last: boolean; onToggle: (on: boolean) => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const name = appCatalog[appId].name;
  // Android keeps the apps working with only Reels, Shorts or For You closed, so the line says that.
  const feedName = useRealAppFeedName(appId);
  // Focus Mode and App Jail close the whole app.
  const feed = useDistractionBlock(appId) ? null : feedName;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('ui.appSettings', { name })} onPress={() => router.push({ pathname: '/app-settings/[appId]', params: { appId } })}
      style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
      <AppIcon appId={appId} size={40} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600' }}>{name}</Text>
        <StatusDot on={on} label={!on ? t('ui.notProtected') : feed ? t('ui.homeHidden', { feature: feed }) : t('ui.realAppBlocked')} />
      </View>
      <Icon name="sliders" size={18} color={c.text3} />
    </Pressable>
    <Toggle label={name} value={on} onChange={onToggle} />
  </View>;
}

/** The Protect tab: a switch for each app, then the time rules, then breaks and Hard Mode. */
export default function ProtectScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const isPro = useSubscription().isPro;
  const role = useFamilyStore((state) => state.role);
  const showPaid = PRO_ENABLED && role === 'none';
  const apps = useAppStore((state) => state.apps);
  const temporary = useWellbeingStore((state) => state.temporary);
  const breaks = useWellbeingStore((state) => state.breaks);
  const sleep = useWellbeingStore((state) => state.sleep);
  const dailyLimits = useWellbeingStore((state) => state.dailyLimits);
  const schedules = useAppStore((state) => state.schedules);
  const { session, now, remainingMs, active: hardModeOn } = useStrictMode();
  const [clockNow, setClockNow] = useState(() => Date.now());
  const { requestConnect, disconnect, isConnected, sheet } = useAddApp();

  useFocusEffect(useCallback(() => {
    void protectionBridge.getStatus().then(useProtectionStatusStore.getState().setStatus);
    void reconcileProtection().catch(() => undefined);
  }, []));
  useEffect(() => {
    if (!temporary) return undefined;
    const timer = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [temporary]);

  const nativeBlocked = shortVideoBlockedApps(apps);
  const breakSeconds = temporary ? Math.max(0, Math.ceil((temporary.endsAt - clockNow) / 1000)) : 0;
  const onBreak = Boolean(temporary && breakSeconds > 0);
  const left = breaksLeft(breaks, new Date(now));
  const hardModeAvailable = isFeatureAvailable('strictMode', showPaid);

  const open = (feature: SubscriptionFeature | null, source: PaywallSource, route: Route, params?: Record<string, string>) => {
    if (feature && !canUseFeature(isPro, feature)) { router.push({ pathname: '/pro', params: { source } }); return; }
    router.push(params ? { pathname: route, params } : route);
  };

  const takeBreak = () => {
    if (hardModeOn && left === 0) { Alert.alert(t('ui.takeBreak'), t('ui.noBreaksLeft')); return; }
    const appId = (session ? (session.protectedPlatforms ?? session.appIds)[0] : nativeBlocked[0]) ?? AVAILABLE_APPS[0];
    open('temporaryAccess', 'breaks', '/temporary-access', { appId });
  };
  // Sleep, schedules and limits are in plain sight, each saying whether it is on, so nobody has to hunt for them.
  const routines = ([
    { title: t('wellbeing.sleep'), icon: 'moon', tone: 'blue', feature: 'sleepMode', route: '/sleep', state: sleepState(sleep) },
    { title: t('schedules'), icon: 'calendar', tone: 'accent', feature: 'schedules', route: '/schedule', state: schedulesState(schedules) },
    { title: t('ui.dailyLimits'), icon: 'target', tone: 'mint', feature: 'dailyLimits', route: '/daily-limits', state: limitsState(dailyLimits) },
  ] satisfies Routine[]).filter((item) => isFeatureAvailable(item.feature));

  const proBadge = (feature: SubscriptionFeature) => canUseFeature(isPro, feature) ? undefined : <ProBadge />;
  const breakAvailable = isFeatureAvailable('temporaryAccess', showPaid);
  // The status page is the extra-apps native protection screen, which is Pro; in the free version it would only show a paywall.
  const statusAvailable = isFeatureAvailable('nativeProtection', showPaid);
  const hardModeState = hardModeOn ? `${isOpenEndedSession(session) ? t('ui.hardModeOpen') : clock(Math.floor(remainingMs / 1000))} · ${left > 0 ? t('ui.breaksLeft', { count: left }) : t('ui.noBreaksLeft')}` : undefined;

  return <Screen navigation glowDarkOnly>
    <Heading size="large" title={t('ui.protectTitle')} />

    {onBreak && temporary ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, borderRadius: 16, backgroundColor: c.amberSoft }}>
      <AppIcon appId={temporary.platform} size={28} />
      <Text accessibilityRole="timer" style={{ flex: 1, color: c.text, fontSize: 14, fontWeight: '600' }}>{t(temporary.kind === 'post' ? 'limits.postActive' : 'ui.breakActive', { time: clock(breakSeconds) })}</Text>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => { void (temporary.kind === 'group' ? comeBack() : endTemporaryAccess()).catch(() => Alert.alert(t(temporary.kind === 'post' ? 'limits.endPost' : 'ui.endBreak'), t('wellbeing.failed'))); }}
        style={({ pressed }) => ({ minHeight: 32, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.card, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: c.text, fontSize: 12, fontWeight: '600' }}>{t(temporary.kind === 'post' ? 'limits.endPost' : 'ui.endBreak')}</Text>
      </Pressable>
    </View> : null}

    <ListCard>
      {AVAILABLE_APPS.map((appId, index) => <ProtectRow key={appId} appId={appId} on={isConnected(appId)} last={index === AVAILABLE_APPS.length - 1}
        onToggle={(next) => { if (next) requestConnect(appId); else disconnect(appId); }} />)}
    </ListCard>

    {routines.length ? <ListCard>
      {routines.map((item, index) => <SettingRow key={item.route} last={index === routines.length - 1}
        icon={<IconTile name={item.icon} tone={item.state.on ? item.tone : 'neutral'} />} title={item.title} value={t(item.state.key, item.state.params)}
        badge={proBadge(item.feature)} onPress={() => open(item.feature, 'schedules', item.route)} />)}
    </ListCard> : null}

    {breakAvailable || hardModeAvailable || statusAvailable ? <ListCard>
      {breakAvailable ? <SettingRow last={!hardModeAvailable && !statusAvailable} icon={<IconTile name="clock" tone="neutral" />} title={t('ui.breakTile')} badge={proBadge('temporaryAccess')} onPress={takeBreak} /> : null}
      {hardModeAvailable ? <SettingRow last={!statusAvailable} icon={<IconTile name="lock" tone={hardModeOn ? 'accent' : 'neutral'} />} title={t('ui.hardMode')} subtitle={hardModeState} badge={proBadge('strictMode')} onPress={() => open('strictMode', 'strict_mode', '/strict-mode')} /> : null}
      {statusAvailable ? <SettingRow last icon={<IconTile name="shieldCheck" tone="neutral" />} title={t('ui.statusTile')} badge={proBadge('nativeProtection')} onPress={() => open('nativeProtection', 'extra_apps', '/protection')} /> : null}
    </ListCard> : null}

    {isFeatureAvailable('adultContentFilter') ? <ExtraProtectionSettings only={['adultFilter']} title={t('browser.blockingTitle')} /> : null}

    {sheet}
  </Screen>;
}

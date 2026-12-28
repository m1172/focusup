import { PRO_ENABLED } from '../../config/release';
import { useFamilyStore } from '../../store/familyStore';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { Icon, type IconName } from '../../components/Icon';
import { AppIcon } from '../../components/AppIcon';
import { ActionButton, Heading, IconTile, ListCard, ProBadge, Screen, SettingRow, StatusDot, Toggle, type TileTone } from '../../components/ui';
import { useAppTheme } from '../../theme';
import { AVAILABLE_APPS, appCatalog } from '../../features/apps/catalog';
import { ExtraProtectionSettings } from '../../features/protection/ExtraProtectionSettings';
import { isSavingsApp, useAppConnection } from '../../features/protection/useAppConnection';
import { nativeBlockState, permissionMessageMustContinue } from '../../features/protection/nativeAppSetup';
import { accessPrivacy, accessSteps } from '../../features/protection/accessPrompt';
import { AccessExplain } from '../../features/protection/AccessSheet';
import { limitsState, schedulesState, sleepState, type RoutineState } from '../../features/protection/routineState';
import { useAppStore } from '../../store/appStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { useStrictMode } from '../../hooks/useStrictMode';
import { useSubscription } from '../../hooks/useSubscription';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { endTemporaryAccess, reconcileProtection } from '../../services/protection/controller';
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

/**
 * Shown before an app is added when its real app is not blocked yet: the steps and the system permission,
 * or why this phone cannot block it. The system prompt (and Apple's app list) follows.
 */
function AddDialog({ appId, onClose, onAllow }: { appId: SocialAppId | null; onClose: () => void; onAllow: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const status = useProtectionStatusStore((state) => state.status);
  // Keep showing the last app while the dialog fades out, so it never flashes empty.
  const [shown, setShown] = useState(appId);
  if (appId && appId !== shown) setShown(appId);
  const name = shown ? appCatalog[shown].name : '';
  const state = shown ? nativeBlockState(status, shown) : 'unsupported';
  // Before a system permission request the message cannot be skipped or closed: its one button goes to the request.
  const mustContinue = state === 'needsPermission' && permissionMessageMustContinue();
  const close = mustContinue ? undefined : onClose;
  const ios = Platform.OS === 'ios';
  // Asking for access: the same numbered steps and privacy line as everywhere else.
  const explain = state === 'needsPermission' || state === 'needsSelection' ? { steps: accessSteps(state, name, ios), privacy: accessPrivacy(state, ios) } : null;

  return <Modal visible={Boolean(appId)} transparent animationType="fade" onRequestClose={close}>
    <Pressable accessible={!mustContinue} accessibilityLabel={t('ui.gotIt')} onPress={close} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20, backgroundColor: c.isDark ? 'rgba(0,0,0,0.6)' : 'rgba(14,16,32,0.4)' }}>
      <Pressable onPress={(event) => event.stopPropagation()} style={{ gap: 14, padding: 18, maxHeight: height - insets.top - insets.bottom - 24, borderRadius: 22, backgroundColor: c.card, boxShadow: c.sheetSh }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {shown ? <AppIcon appId={shown} size={40} /> : null}
          <Text accessibilityRole="header" style={{ flex: 1, color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700' }}>{t(explain ? 'ui.lockPermissionTitle' : 'ui.cannotAddTitle', { name })}</Text>
        </View>
        {explain ? <AccessExplain steps={explain.steps} privacy={explain.privacy} /> : <Text style={{ color: c.text2, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{t('ui.cannotAddBody')}</Text>}
        {/* An app is added only with its real app blocked, so where blocking is impossible there is nothing to offer. */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {mustContinue ? null : <ActionButton compact secondary style={{ flex: 1, paddingHorizontal: 8 }} title={t(explain ? 'subscription.notNow' : 'ui.gotIt')} onPress={onClose} />}
          {explain ? <ActionButton compact style={{ flex: 1, paddingHorizontal: 8 }} title={t(state === 'needsSelection' ? 'browser.nativeBlockChooseAction' : 'wellbeing.authorize')} onPress={onAllow} /> : null}
        </View>
      </Pressable>
    </Pressable>
  </Modal>;
}

/** One app: a switch that adds or removes it, and a tap on the row for its settings. */
function ProtectRow({ appId, on, last, onToggle }: { appId: SocialAppId; on: boolean; last: boolean; onToggle: (on: boolean) => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const name = appCatalog[appId].name;
  // Android keeps Instagram and YouTube working with only Reels or Shorts closed, so the line says that.
  const feed = useRealAppFeedName(appId);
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
  const { connect, disconnect, isConnected, sheet } = useAppConnection();
  const [adding, setAdding] = useState<SocialAppId | null>(null);
  const protection = useProtectionStatusStore((state) => state.status);
  // Adding an app asks for access to block the real app first; it is added only once the real app is blocked.
  // Where this phone cannot block apps, the dialog says so and the app stays out.
  const requestConnect = (appId: SocialAppId) => {
    const state = isSavingsApp(appId) ? nativeBlockState(protection, appId) : 'active';
    if (state !== 'active') setAdding(appId);
    else connect(appId);
  };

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
      <Text accessibilityRole="timer" style={{ flex: 1, color: c.text, fontSize: 14, fontWeight: '600' }}>{t('ui.breakActive', { time: clock(breakSeconds) })}</Text>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => { void endTemporaryAccess().catch(() => Alert.alert(t('ui.endBreak'), t('wellbeing.failed'))); }}
        style={({ pressed }) => ({ minHeight: 32, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.card, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: c.text, fontSize: 12, fontWeight: '600' }}>{t('ui.endBreak')}</Text>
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
    <AddDialog appId={adding} onClose={() => setAdding(null)}
      // The system permission prompt does not show while the dialog is still closing.
      onAllow={() => { const appId = adding; setAdding(null); if (appId) setTimeout(() => connect(appId, true), 350); }} />
  </Screen>;
}

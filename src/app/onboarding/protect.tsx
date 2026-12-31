import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { Icon, type IconName } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { ActionButton, Card, Note, Screen, StatusDot } from '../../components/ui';
import { TOGETHER_ENABLED } from '../../config/release';
import { AVAILABLE_APPS, appCatalog } from '../../features/apps/catalog';
import { asksForNotifications, leaveProtectStep } from '../../features/onboarding/afterOnboarding';
import { OnboardingHeader, ONBOARDING_STEPS, StepTitle } from '../../features/onboarding/components';
import { permissionMessageMustContinue } from '../../features/protection/nativeAppSetup';
import { FEED_NAME } from '../../features/protection/useAppConnection';
import { useAddApp } from '../../features/protection/useAddApp';
import { useRealAppFeedName } from '../../features/protection/useRealAppFeedName';
import { asksForReason } from '../../features/reason/reason';
import { ReasonEditor, useReasonDraft } from '../../features/reason/ReasonForm';
import { captureProductEvent } from '../../services/analytics/productAnalytics';
import { isFamilyDevice } from '../../store/familyStore';
import type { SavingsAppId } from '../../features/savings/savings';
import { requestWellbeingReminders } from '../../services/notifications/reminderPreference';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { useAppTheme } from '../../theme';

/** One app to tick. Once protection is on the rows show what is blocked, and the rest wait for the Protect tab. */
function AppChoice({ appId, selected, on, locked, onPress }: { appId: SavingsAppId; selected: boolean; on: boolean; locked: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const name = appCatalog[appId].name;
  // Android keeps Instagram and YouTube working with only Reels or Shorts closed, so the line says that.
  const feed = useRealAppFeedName(appId);
  const picked = locked ? on : selected;
  const what = feed ? t('onboarding.protect.closesFeed', { feature: feed }) : t('onboarding.protect.closesApp', { feature: FEED_NAME[appId] });
  const state = on ? (feed ? t('ui.homeHidden', { feature: feed }) : t('ui.realAppBlocked')) : what;
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: picked, disabled: locked }} accessibilityLabel={`${name}. ${state}`} disabled={locked} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderWidth: 2, borderColor: picked ? c.accent : 'transparent', backgroundColor: c.card, boxShadow: c.sh, opacity: pressed ? 0.8 : locked && !on ? 0.5 : 1 })}>
    <AppIcon appId={appId} size={40} />
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600' }}>{name}</Text>
      {on ? <StatusDot on label={state} /> : <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{state}</Text>}
    </View>
    <View style={{ width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: picked ? 0 : 2, borderColor: c.off, backgroundColor: picked ? c.accent : 'transparent' }}>
      {picked ? <Icon name="check" size={16} color="#FFFFFF" strokeWidth={3} /> : null}
    </View>
  </Pressable>;
}

const NOTICES: { icon: IconName; key: 'schedule' | 'support' | 'friends' }[] = [
  { icon: 'moon', key: 'schedule' },
  { icon: 'help', key: 'support' },
  ...(TOGETHER_ENABLED ? [{ icon: 'users', key: 'friends' } as const] : []),
];

/** The last permission: what the messages are about, then the system's own question. */
function NotificationsPage() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const [asking, setAsking] = useState(false);
  const allow = () => { setAsking(true); void requestWellbeingReminders().finally(leaveProtectStep); };
  // App Review 5.1.1(iv): on iOS a page before a system question has one button, and it always leads there.
  const footer = <View style={{ gap: 6 }}>
    <ActionButton title={t('continue')} arrow disabled={asking} onPress={allow} />
    {permissionMessageMustContinue() ? null : <ActionButton ghost compact title={t('subscription.notNow')} onPress={leaveProtectStep} />}
  </View>;
  return <Screen glow={300} contentStyle={{ gap: 0 }} footer={footer}>
    <OnboardingHeader step={ONBOARDING_STEPS} from={ONBOARDING_STEPS} back={false} />
    <View style={{ marginTop: 18 }}><StepTitle title={t('onboarding.notices.title')} body={t('onboarding.notices.body')} /></View>
    <Card style={{ marginTop: 20, gap: 16 }}>
      {NOTICES.map(({ icon, key }) => <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.soft }}><Icon name={icon} size={18} color={c.ink} strokeWidth={2} /></View>
        <Text style={{ flex: 1, minWidth: 0, color: c.text, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{t(`onboarding.notices.${key}`)}</Text>
      </View>)}
    </Card>
  </Screen>;
}

/**
 * Step 5, after the account: turn on the free blocks through the same access request as the Protect tab, then
 * ask for notifications. "Later" only closes the step; an app is never added without its real app being blocked.
 * The first page can be skipped, so it must not name Screen Time or access: Apple forbids a way out of a message
 * about a permission.
 */
export default function ProtectStepScreen() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<SavingsAppId[]>([...AVAILABLE_APPS]);
  // A group can open this step later; notifications belong to onboarding only.
  const [onboarding] = useState(() => useOnboardingStore.getState().protectPending);
  // Keep the question mounted while next() checks notification permissions after saving.
  const [hadReason] = useState(() => Boolean(useOnboardingStore.getState().reason));
  const [notices, setNotices] = useState(false);
  const { requestConnectAll, isConnected, busy, sheet } = useAddApp();
  const connected = AVAILABLE_APPS.filter(isConnected);
  const added = connected.length > 0;

  useEffect(() => { void protectionBridge.getStatus().then(useProtectionStatusStore.getState().setStatus); }, []);
  // Android's Back button leaves the step like "Later", so it does not open again on Home.
  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { leaveProtectStep(); return true; });
    return () => back.remove();
  }, []));

  const next = () => {
    void Notifications.getPermissionsAsync()
      .then(({ granted, canAskAgain }) => asksForNotifications({ onboarding, granted, canAskAgain }))
      .catch(() => false)
      .then((ask) => { if (ask) setNotices(true); else leaveProtectStep(); });
  };
  const toggle = (appId: SavingsAppId) => {
    void Haptics.selectionAsync();
    setSelected((current) => AVAILABLE_APPS.filter((id) => current.includes(id) !== (id === appId)));
  };
  if (notices) return <NotificationsPage />;
  if (asksForReason({ onboarding: onboarding && !isFamilyDevice(), hadReason, added, busy })) {
    return <ReasonPage apps={connected.map((id) => appCatalog[id].name).join(', ')} next={next} />;
  }

  const footer = added
    ? <ActionButton title={t('continue')} arrow disabled={busy} onPress={next} />
    : <View style={{ gap: 6 }}>
      <ActionButton title={t('onboarding.protect.action')} disabled={busy || selected.length === 0} onPress={() => requestConnectAll(selected)} />
      <ActionButton ghost compact title={t('onboarding.protect.later')} onPress={leaveProtectStep} />
    </View>;
  return <Screen glow={300} contentStyle={{ gap: 0 }} footer={footer}>
    <OnboardingHeader step={ONBOARDING_STEPS} back={false} />
    <View style={{ marginTop: 18 }}>
      {added ? <StepTitle key="done" title={t('onboarding.protect.doneTitle')} body={t('onboarding.protect.doneBody')} />
        : <StepTitle key="pick" title={t('onboarding.protect.title')} body={t('onboarding.protect.body')} />}
    </View>
    <View style={{ marginTop: 20, gap: 10 }}>
      {AVAILABLE_APPS.map((appId) => <AppChoice key={appId} appId={appId} selected={selected.includes(appId)} on={isConnected(appId)} locked={added} onPress={() => toggle(appId)} />)}
    </View>
    {sheet}
  </Screen>;
}

function ReasonPage({ apps, next }: { apps: string; next: () => void }) {
  const { t } = useTranslation();
  const { draft, submit } = useReasonDraft(null);
  const leaving = useRef(false);
  const later = () => {
    if (leaving.current) return;
    leaving.current = true;
    next();
  };
  const save = () => {
    const reason = submit();
    if (!reason || leaving.current) return;
    useOnboardingStore.getState().setReason(reason);
    captureProductEvent('reason_saved', { kind: reason.kind, source: 'onboarding' });
    later();
  };
  const footer = <View style={{ gap: 6 }}>
    <ActionButton title={t('save')} onPress={save} />
    <ActionButton ghost compact title={t('onboarding.protect.later')} onPress={later} />
  </View>;
  return <ReasonEditor draft={draft} footer={footer}>
    <OnboardingHeader step={ONBOARDING_STEPS} from={ONBOARDING_STEPS} back={false} />
    <Note icon="shieldCheck">{t('reason.protectedApps', { apps })}</Note>
    <StepTitle title={t('onboarding.goalsTitle')} body={t('reason.body')} />
  </ReasonEditor>;
}

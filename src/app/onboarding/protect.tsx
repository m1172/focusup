import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { ActionButton, Screen, StatusDot } from '../../components/ui';
import { AVAILABLE_APPS, appCatalog } from '../../features/apps/catalog';
import { leaveProtectStep, suggestedApp } from '../../features/onboarding/afterOnboarding';
import { OnboardingHeader, ONBOARDING_STEPS, StepTitle } from '../../features/onboarding/components';
import { FEED_NAME } from '../../features/protection/useAppConnection';
import { useAddApp } from '../../features/protection/useAddApp';
import { useRealAppFeedName } from '../../features/protection/useRealAppFeedName';
import type { SavingsAppId } from '../../features/savings/savings';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { measuredMinutes, useOnboardingStore } from '../../store/onboardingStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { useAppTheme } from '../../theme';

/** One app to pick. Once it is protected the row says so and the others wait for the Protect tab. */
function AppChoice({ appId, selected, on, locked, onPress }: { appId: SavingsAppId; selected: boolean; on: boolean; locked: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const name = appCatalog[appId].name;
  // Android keeps Instagram and YouTube working with only Reels or Shorts closed, so the line says that.
  const feed = useRealAppFeedName(appId);
  const picked = locked ? on : selected;
  return <Pressable accessibilityRole="radio" accessibilityState={{ selected: picked, disabled: locked }} accessibilityLabel={name} disabled={locked} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderWidth: 2, borderColor: picked ? c.accent : 'transparent', backgroundColor: c.card, boxShadow: c.sh, opacity: pressed ? 0.8 : locked && !on ? 0.5 : 1 })}>
    <AppIcon appId={appId} size={40} />
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600' }}>{name}</Text>
      {on ? <StatusDot on label={feed ? t('ui.homeHidden', { feature: feed }) : t('ui.realAppBlocked')} />
        : <Text numberOfLines={1} style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t('onboarding.protect.hides', { feature: FEED_NAME[appId] })}</Text>}
    </View>
    {picked ? <Icon name="check" size={20} color={on ? c.mintInk : c.accent} strokeWidth={2.6} /> : null}
  </Pressable>;
}

/**
 * Step 5, after the account: protect the first app through the same access request as the Protect tab.
 * "Later" only closes the step; an app is never added without its real app being blocked.
 */
export default function ProtectStepScreen() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<SavingsAppId>(() => suggestedApp(measuredMinutes(useOnboardingStore.getState())));
  const { requestConnect, isConnected, sheet } = useAddApp();
  const added = AVAILABLE_APPS.find((appId) => isConnected(appId));

  useEffect(() => { void protectionBridge.getStatus().then(useProtectionStatusStore.getState().setStatus); }, []);
  // Android's Back button leaves the step like "Later", so it does not open again on Home.
  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { leaveProtectStep(); return true; });
    return () => back.remove();
  }, []));

  const footer = added
    ? <ActionButton title={t('continue')} arrow onPress={leaveProtectStep} />
    : <View style={{ gap: 6 }}>
      <ActionButton title={t('onboarding.protect.action')} onPress={() => requestConnect(selected)} />
      <ActionButton ghost compact title={t('onboarding.protect.later')} onPress={leaveProtectStep} />
    </View>;
  return <Screen glow={300} contentStyle={{ gap: 0 }} footer={footer}>
    <OnboardingHeader step={ONBOARDING_STEPS} back={false} />
    <View style={{ marginTop: 18 }}>
      {added ? <StepTitle key="done" title={t('onboarding.protect.doneTitle')} body={t('onboarding.protect.doneBody', { name: appCatalog[added].name, feature: FEED_NAME[added] })} />
        : <StepTitle key="pick" title={t('onboarding.protect.title')} body={t('onboarding.protect.body')} />}
    </View>
    <View accessibilityRole="radiogroup" style={{ marginTop: 20, gap: 10 }}>
      {AVAILABLE_APPS.map((appId) => <AppChoice key={appId} appId={appId} selected={appId === selected} on={isConnected(appId)} locked={Boolean(added)}
        onPress={() => { void Haptics.selectionAsync(); setSelected(appId); }} />)}
    </View>
    {sheet}
  </Screen>;
}

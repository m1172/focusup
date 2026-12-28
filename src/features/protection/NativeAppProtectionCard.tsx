import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { Pill } from '../../components/ui';
import { useAppTheme } from '../../theme';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { protectionBridge } from '../../services/protection/nativeBridge';
import type { SocialAppId } from '../../types/app';
import { useRealAppFeedName } from './useRealAppFeedName';
import { nativeBlockState, setUpNativeAppBlock } from './nativeAppSetup';

/** What is still missing for "Block the real app": the permission or Apple's app selection. On iOS an active block can be picked again. */
export function NativeAppProtectionCard({ appId, name, feature, filterOn }: { appId: SocialAppId; name: string; feature: string; filterOn: boolean }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  const status = useProtectionStatusStore((state) => state.status);
  const [busy, setBusy] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    void protectionBridge.getStatus().then((next) => { if (active) useProtectionStatusStore.getState().setStatus(next); });
    return () => { active = false; };
  }, []));
  const feed = useRealAppFeedName(appId);
  const state = nativeBlockState(status, appId);
  // Expo Go, simulators and binaries without the native module cannot block other apps.
  // Nothing to say when the switch is off, and Android has nothing to change once the block works.
  if (state === 'unsupported' || !filterOn || (state === 'active' && Platform.OS !== 'ios')) return null;
  const blocked = state === 'active';
  const title = blocked && feed ? t('simple.feedOnly.title', { name, feed }) : t(blocked ? 'browser.nativeBlockedTitle' : 'browser.blockOriginal', { name });
  const detail = blocked ? null : feed ? t('simple.feedOnly.hint', { name, feed })
    : state === 'needsSelection' ? t('browser.nativeBlockChoose', { name })
      : t('browser.nativeBlockSetup', { name, feature });
  const actionable = !busy;
  const setUp = () => {
    setBusy(true);
    void setUpNativeAppBlock(appId, name)
      .catch(() => { Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.failed')); })
      .finally(() => setBusy(false));
  };
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !actionable, busy }} disabled={!actionable}
    onPress={state === 'active' ? () => { setBusy(true); void protectionBridge.selectApps(appId).then(() => setUpNativeAppBlock(appId, name)).catch(() => undefined).finally(() => setBusy(false)); } : setUp}
    style={({ pressed }) => ({ minHeight: 52, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: blocked ? c.mintSoft : c.soft, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
    <Icon name="shieldCheck" size={19} color={blocked ? c.mintInk : c.ink} />
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ color: c.text, fontSize: 14, lineHeight: 19, fontWeight: '600' }}>{title}</Text>
      {detail ? <Text style={{ color: c.text2, fontSize: 12, lineHeight: 17 }}>{detail}</Text> : null}
    </View>
    <Pill label={t(blocked ? 'browser.nativeBlockOn' : state === 'needsSelection' ? 'browser.nativeBlockChooseAction' : 'browser.nativeBlockTurnOn')} active={blocked} variant={blocked ? undefined : 'primary'} />
  </Pressable>;
}

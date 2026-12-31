import { Text } from '../components/Typography';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActionButton, Card, Heading, ListCard, Screen, SettingRow, Toggle, TopBar } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { appCatalog } from '../features/apps/catalog';
import { ALL_PLATFORMS, isShortVideoApp, protectionReason, shortVideoBlockedApps } from '../services/protection/engine';
import { protectionBridge } from '../services/protection/nativeBridge';
import { explainPermission } from '../features/protection/nativeAppSetup';
import { reconcileProtection, resetProtectionController, startTemporaryAccess } from '../services/protection/controller';
import { useProtectionStatusStore } from '../store/protectionStatusStore';
import { useWellbeingStore } from '../store/wellbeingStore';
import { useAppStore } from '../store/appStore';
import { useSubscription } from '../hooks/useSubscription';
import { useAppTheme } from '../theme';
import type { SocialAppId } from '../types/app';
import { isPlatformLocked } from '../services/strict-mode/strictModeController';
import { canUseFeature } from '../services/subscription/subscriptionService';

export default function ProtectionScreen() {
  const { appId } = useLocalSearchParams<{ appId?: string }>();
  const { t } = useTranslation(), c = useAppTheme(); const isPro = useSubscription().isPro;
  const wellbeing = useWellbeingStore(), app = useAppStore();
  const status = useProtectionStatusStore((state) => state.status);
  const [busy, setBusy] = useState(false), [selected, setSelected] = useState<SocialAppId>(() => ALL_PLATFORMS.includes(appId as SocialAppId) ? appId as SocialAppId : 'instagram'), [minutes, setMinutes] = useState(Platform.OS === 'ios' ? '15' : '5');
  // Instagram, YouTube and TikTok share the Protect tab's switch; the other apps have their own list.
  const onProtect = shortVideoBlockedApps(app.apps);
  const protectedApps = [...onProtect, ...wellbeing.nativeApps];
  const refresh = useCallback(() => { void protectionBridge.getStatus().then(useProtectionStatusStore.getState().setStatus); }, []);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  const fail = () => Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.failed'));
  const authorize = () => void explainPermission(t('wellbeing.disclosureTitle'), t(Platform.OS === 'ios' ? 'wellbeing.disclosureIOS' : 'wellbeing.disclosureAndroid')).then((agreed) => { if (agreed) void protectionBridge.requestAuthorization().then(refresh).catch(fail); });
  const toggle = async (platform: SocialAppId, enabled: boolean) => {
    if (!canUseFeature(isPro, 'nativeProtection')) { router.push({ pathname: '/pro', params: { source: 'extra_apps' } }); return; }
    if (isPlatformLocked(platform)) { Alert.alert(t('strictActive'), t('strictCannotChange')); return; }
    setBusy(true);
    try {
      if (enabled && (!status.supported || !status.authorized)) { Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.nativeDisabled')); return; }
      if (enabled && await protectionBridge.selectApps(platform) === 0) { Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.selectProtectedApp')); return; }
      const previous = wellbeing.nativeApps, wasOn = onProtect.includes(platform);
      const setProtect = (on: boolean) => { app.setAppEnabled(platform, on); app.setBlocking(platform, 'blockNativeApp', on); };
      if (isShortVideoApp(platform)) setProtect(enabled);
      else wellbeing.setNativeApps(enabled ? [...previous, platform] : previous.filter((id) => id !== platform));
      try { resetProtectionController(); await reconcileProtection(enabled); } catch { if (isShortVideoApp(platform)) setProtect(wasOn); else wellbeing.setNativeApps(previous); throw new Error('failed'); }
      refresh();
    } catch { fail(); } finally { setBusy(false); }
  };
  if (!canUseFeature(isPro, 'nativeProtection')) return <Screen>
    <TopBar title={t('ui.statusTile')} />
    <Card style={{ gap: 12 }}><Text style={{ color: c.text, fontSize: 14, lineHeight: 19 }}>{t('wellbeing.proRequired')}</Text><ActionButton compact title={t('subscription.viewPro')} onPress={() => router.push({ pathname: '/pro', params: { source: 'extra_apps' } })} /></Card>
  </Screen>;
  const breakDisabled = busy || !status.authorized || !protectedApps.includes(selected) || isPlatformLocked(selected);
  return <Screen>
    <TopBar title={t('ui.statusTile')} />
    {status.supported && status.authorized ? null : <Card style={{ gap: 12 }}>
      <Text style={{ color: c.text, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{t(status.supported ? 'wellbeing.permission' : 'wellbeing.nativeUnavailable')}</Text>
      {status.supported ? <ActionButton compact title={t('wellbeing.setup')} onPress={authorize} /> : null}
    </Card>}
    <ListCard>{ALL_PLATFORMS.map((id, index) => {
      const reason = protectionReason(id, { baseline: wellbeing.nativeApps, filterBlocked: onProtect, routines: app.schedules, sleep: wellbeing.sleep, strict: app.strictSession, temporary: wellbeing.temporary, isPro });
      // The state is written only when there is one: without access the card above already says why nothing is protected.
      const state = !status.authorized ? undefined : reason === 'temporary' ? t('wellbeing.temporary') : status.protectedPlatforms?.includes(id) ? t(`wellbeing.${reason}`) : undefined;
      return <SettingRow key={id} icon={<AppIcon appId={id} size={30} />} title={appCatalog[id].name} subtitle={state} last={index === ALL_PLATFORMS.length - 1}
        right={<Toggle label={appCatalog[id].name} value={protectedApps.includes(id)} disabled={busy} onChange={(value) => { void toggle(id, value); }} />} />;
    })}</ListCard>
    {protectedApps.length ? <Card style={{ gap: 12 }}>
      <Heading size="card" title={t('wellbeing.access')} />
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{protectedApps.map((id) => <Pressable key={id} accessibilityRole="radio" accessibilityLabel={appCatalog[id].name} accessibilityState={{ checked: selected === id }} onPress={() => setSelected(id)} style={{ padding: 6, borderWidth: 1.5, borderRadius: 12, borderColor: selected === id ? c.accent : c.line }}><AppIcon appId={id} size={28} /></Pressable>)}</View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(Platform.OS === 'ios' ? [15, 30] : [5, 10]).map((value) => <ActionButton key={value} compact secondary title={t('wellbeing.minutes', { count: value })} onPress={() => setMinutes(String(value))} style={{ flex: 1 }} />)}
        <TextInput accessibilityLabel={t('wellbeing.custom')} value={minutes} onChangeText={setMinutes} keyboardType="number-pad" maxLength={3} style={{ width: 72, textAlign: 'center', color: c.text, fontSize: 15, fontFamily: 'Manrope-600', borderRadius: 14, backgroundColor: c.card2 }} />
      </View>
      {Platform.OS === 'ios' ? <Text style={{ color: c.text2, fontSize: 12, lineHeight: 17 }}>{t('wellbeing.nativeMinimum')}</Text> : null}
      <ActionButton compact title={t('wellbeing.access')} disabled={breakDisabled} onPress={() => { setBusy(true); void startTemporaryAccess(selected, Number(minutes)).then(() => router.replace('/(tabs)/focus')).catch(fail).finally(() => setBusy(false)); }} />
    </Card> : null}
    {Platform.OS === 'ios' && status.supported ? <ListCard>
      <SettingRow title={t('wellbeing.allowedApps')} subtitle={t('wellbeing.systemAllowedHint')} onPress={!status.authorized || busy || protectedApps.some((id) => isPlatformLocked(id)) ? undefined : () => { void protectionBridge.selectApps('__allowed').then(() => { resetProtectionController(); return reconcileProtection(); }).catch(fail); }} />
      <SettingRow last title={t('wellbeing.liveActivity')} right={<Toggle label={t('wellbeing.liveActivity')} value={wellbeing.liveActivity} onChange={wellbeing.setLiveActivity} />} />
    </ListCard> : null}
  </Screen>;
}

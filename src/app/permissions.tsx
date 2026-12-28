import { PRO_ENABLED } from '../config/release';
import { useCallback, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useTranslation } from 'react-i18next';
import { Text } from '../components/Typography';
import { IconTile, ListCard, Screen, SettingRow, Toggle, TopBar } from '../components/ui';
import { useAppTheme } from '../theme';
import { useAppStore } from '../store/appStore';
import { useProtectionStatusStore } from '../store/protectionStatusStore';
import { protectionBridge } from '../services/protection/nativeBridge';
import { explainPermission } from '../features/protection/nativeAppSetup';
import { requestNotificationPermission } from '../services/notifications/notificationService';

export default function PermissionsScreen() {
  const c = useAppTheme(); const { t } = useTranslation();
  const status = useProtectionStatusStore((s) => s.status);
  const notices = useAppStore((s) => s.completionNotifications);
  const [granted, setGranted] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    void protectionBridge.getStatus().then((next) => { if (active) useProtectionStatusStore.getState().setStatus(next); }).catch(() => undefined);
    void Notifications.getPermissionsAsync().then((permission) => { if (active) setGranted(permission.granted); }).catch(() => undefined);
    return () => { active = false; };
  }, []));
  const authorize = () => {
    if (status.authorized) { if (PRO_ENABLED) router.push('/protection'); return; }
    if (!status.supported) { router.push('/capabilities'); return; }
    void explainPermission(t('wellbeing.disclosureTitle'), t(Platform.OS === 'ios' ? 'wellbeing.disclosureIOS' : 'wellbeing.disclosureAndroid')).then((agreed) => {
      if (agreed) void protectionBridge.requestAuthorization().then(() => protectionBridge.getStatus()).then(useProtectionStatusStore.getState().setStatus).catch(() => Alert.alert(t('design.permissions'), t('wellbeing.failed')));
    });
  };
  return <Screen>
    <TopBar title={t('design.permissions')} />
    {status.supported || PRO_ENABLED ? <ListCard>
      {/* Blocking the original Instagram/YouTube apps needs this permission in every release. */}
      {status.supported ? <SettingRow last={!PRO_ENABLED} icon={<IconTile name="shieldCheck" />} title={t('wellbeing.nativeTitle')} onPress={authorize} value={t(status.authorized ? 'active' : 'off')} chevron /> : null}
      {PRO_ENABLED ? <SettingRow last icon={<IconTile name="bell" tone="red" />} title={t('wellbeing.notifications')} right={<Toggle label={t('wellbeing.notifications')} value={granted && notices} onChange={(enabled) => {
        if (!enabled) { useAppStore.getState().setCompletionNotifications(false); return; }
        void requestNotificationPermission().then((allowed) => { setGranted(allowed); if (allowed) useAppStore.getState().setCompletionNotifications(true); else Alert.alert(t('strictNotificationUnavailable'), t('strictNotificationUnavailableDescription'), [{ text: t('cancel'), style: 'cancel' }, { text: t('openSettings'), onPress: () => { void Linking.openSettings(); } }]); });
      }} />} /> : null}
    </ListCard> : null}
    <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{status.supported ? t('design.privacyDetail') : t('wellbeing.nativeUnavailable')}</Text>
  </Screen>;
}

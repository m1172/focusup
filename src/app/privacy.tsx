import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../components/Typography';
import { Icon, type IconName } from '../components/Icon';
import { ActionButton, Screen, TopBar } from '../components/ui';
import { Panel } from '../features/settings/components';
import { useAppTheme } from '../theme';
import { clearFocusUpData } from '../services/privacy/clearFocusUpData';
import { useFamilyStore } from '../store/familyStore';

function Fact({ icon, text }: { icon: IconName; text: string }) {
  const c = useAppTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <Icon name={icon} size={17} color={c.mintInk} strokeWidth={2.2} />
    <Text style={{ flex: 1, color: c.text, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{text}</Text>
  </View>;
}

export default function PrivacyScreen() {
  const { t } = useTranslation(); const c = useAppTheme(); const [busy, setBusy] = useState(false);
  const supervised = useFamilyStore((state) => state.role !== 'none');
  const confirm = () => Alert.alert(t('wellbeing.clearConfirm'), t('wellbeing.clearDescription'), [{ text: t('cancel'), style: 'cancel' }, { text: t('wellbeing.clearAction'), style: 'destructive', onPress: () => { setBusy(true); void clearFocusUpData().then(({ browserDataCleared }) => { if (!browserDataCleared) Alert.alert(t('wellbeing.clearData'), t('wellbeing.clearPartial')); if (router.canDismiss()) router.dismissAll(); router.replace('/'); }).catch(() => Alert.alert(t('wellbeing.clearData'), t('wellbeing.clearFailed'))).finally(() => setBusy(false)); } }]);
  return <Screen>
    <TopBar title={t('privacy')} />
    <Panel>
      <Fact icon="lock" text={t('settingsPages.storedLocal')} />
      <Fact icon="cloud" text={t('settingsPages.storedBackup')} />
      <Fact icon="eyeOff" text={t('settingsPages.storedSocial')} />
      <Fact icon="stats" text={t('settingsPages.analyticsFact')} />
      <Fact icon="shield" text={t(Platform.OS === 'ios' ? 'wellbeing.faqNativeAnswerIOS' : 'wellbeing.faqNativeAnswerAndroid')} />
    </Panel>
    {supervised ? <Panel label={t('family.child.privacyTitle')}>
      <Fact icon="shieldCheck" text={t('family.child.privacyShared')} />
      <Fact icon="eyeOff" text={t('family.child.privacyNotShared')} />
      <Fact icon="stats" text={t('family.child.privacyNoAnalytics')} />
    </Panel> : <Panel>
      <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t('settingsPages.clearShort')}</Text>
      <ActionButton compact variant="destructive" disabled={busy} title={t('wellbeing.clearData')} onPress={confirm} />
    </Panel>}
  </Screen>;
}

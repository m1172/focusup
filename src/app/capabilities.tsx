import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../components/Typography';
import { AppIcon } from '../components/AppIcon';
import { GroupLabel, ListCard, Screen, TopBar } from '../components/ui';
import { FAMILY_ENABLED, PRO_ENABLED, TOGETHER_ENABLED, WIDGETS_ENABLED } from '../config/release';
import { appFeatures, type FeatureStatus } from '../services/capabilities/features';
import { canSwitchInstagramAccounts } from '../services/social-browser/instagramAccounts';
import { useAppTheme } from '../theme';

/** "OwnMinute features": what works now, what is experimental and what isn't available yet. */
export default function CapabilitiesScreen() {
  const { t } = useTranslation(); const c = useAppTheme();
  const tone: Record<FeatureStatus, string> = { available: c.mintInk, experimental: c.text2, notAvailable: c.text3 };
  return <Screen>
    <TopBar title={t('features.title')} />
    <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t('features.subtitle')}</Text>
    {appFeatures({ widget: WIDGETS_ENABLED, instagramAccounts: canSwitchInstagramAccounts(), android: Platform.OS === 'android', pro: PRO_ENABLED, family: PRO_ENABLED && FAMILY_ENABLED, together: TOGETHER_ENABLED }).map(({ group, items }) => <View key={group} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {group === 'instagram' || group === 'youtube' || group === 'tiktok' ? <AppIcon appId={group} size={20} /> : null}
        <GroupLabel title={group === 'general' ? t('features.general') : group === 'pro' ? t('billing.pro') : group === 'family' ? t('billing.family') : group === 'instagram' ? 'Instagram' : group === 'youtube' ? 'YouTube' : 'TikTok'} />
      </View>
      <ListCard>
        {items.map((item, index) => {
          const label = item.alwaysOn ? t('features.alwaysOn') : t(`features.${item.status}`);
          return <View key={item.key} accessible accessibilityLabel={`${t(`features.item.${item.key}`)}: ${label}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 42, paddingVertical: 7, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line }}>
            <Text style={{ flex: 1, color: item.status === 'notAvailable' ? c.text3 : c.text, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{t(`features.item.${item.key}`)}</Text>
            <Text style={{ color: tone[item.status], fontSize: 12, fontWeight: '600' }}>{label}</Text>
          </View>;
        })}
      </ListCard>
    </View>)}
  </Screen>;
}

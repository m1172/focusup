import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { Icon } from '../../components/Icon';
import { FAMILY_ENABLED } from '../../config/release';
import { useAppTheme } from '../../theme';

/** Whether Home shows the plan reminder: only to a signed-in person we know has no plan, and never again once closed. */
export function showPlanHint(input: { paidOn: boolean; signedIn: boolean; role: string; tier: string | undefined; closed: boolean; startCardShowing: boolean }) {
  return input.paidOn && input.signedIn && input.role === 'none' && input.tier === 'free' && !input.closed && !input.startCardShowing;
}

/** One quiet card under the apps. Tap opens the plans; the cross closes it for good. */
export function PlanHintCard({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${t('billing.pro')}. ${t(FAMILY_ENABLED ? 'paywall.hint.family' : 'paywall.hint.pro')}`}
    onPress={() => router.push({ pathname: '/pro', params: { source: 'home' } })}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 24, backgroundColor: c.card, boxShadow: c.sh, opacity: pressed ? 0.85 : 1 })}>
    <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundImage: c.grad }}>
      <Icon name="sparkle" size={22} color="#FFFFFF" strokeWidth={2.2} />
    </View>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <Text style={{ color: c.text, fontSize: 16, lineHeight: 21, fontWeight: '800', letterSpacing: -0.2 }}>{t('billing.pro')}</Text>
      <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '600' }}>{t(FAMILY_ENABLED ? 'paywall.hint.family' : 'paywall.hint.pro')}</Text>
      <Text style={{ marginTop: 2, color: c.accent, fontSize: 14, lineHeight: 19, fontWeight: '800' }}>{t('paywall.hint.button')}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={t('ui.close')} hitSlop={10} onPress={onClose}
      style={({ pressed }) => ({ alignSelf: 'flex-start', width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card2, opacity: pressed ? 0.7 : 1 })}>
      <Icon name="close" size={15} color={c.text2} strokeWidth={2.4} />
    </Pressable>
  </Pressable>;
}

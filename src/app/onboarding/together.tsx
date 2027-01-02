import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { ActionButton, Screen } from '../../components/ui';
import { OnboardingHeader, ONBOARDING_STEPS, StepTitle } from '../../features/onboarding/components';
import { useAppTheme } from '../../theme';

function Choice({ icon, title, body, onPress }: { icon: IconName; title: string; body: string; onPress: () => void }) {
  const c = useAppTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${body}`} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84, padding: 16, borderRadius: 18, backgroundColor: c.card, boxShadow: c.sh, opacity: pressed ? 0.8 : 1 })}>
    <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.soft }}><Icon name={icon} size={22} color={c.ink} strokeWidth={2} /></View>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <Text style={{ color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700' }}>{title}</Text>
      <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{body}</Text>
    </View>
    <Icon name="chevron" size={16} color={c.text3} strokeWidth={2.2} />
  </Pressable>;
}

/** The last page of onboarding: alone or with friends. OwnMinute works the same alone, and Back means alone. */
export default function OnboardingTogetherScreen() {
  const { t } = useTranslation();
  const solo = () => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)'); };
  return <Screen glow={300} contentStyle={{ gap: 0 }} footer={<ActionButton ghost compact title={t('together.empty.join')} onPress={() => router.replace('/together/join')} />}>
    <OnboardingHeader step={ONBOARDING_STEPS} from={ONBOARDING_STEPS} back={false} />
    <View style={{ marginTop: 18 }}><StepTitle title={t('together.choice.title')} body={t('together.choice.body')} /></View>
    <View style={{ marginTop: 20, gap: 10 }}>
      <Choice icon="shieldCheck" title={t('together.choice.solo')} body={t('together.choice.soloBody')} onPress={solo} />
      <Choice icon="users" title={t('together.choice.friends')} body={t('together.choice.friendsBody')} onPress={() => router.replace('/together/create')} />
    </View>
  </Screen>;
}

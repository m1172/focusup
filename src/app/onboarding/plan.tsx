import { PRO_ENABLED } from '../../config/release';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Text } from '../../components/Typography';
import { ActionButton, Card, Screen } from '../../components/ui';
import { OnboardingHeader, StepTitle } from '../../features/onboarding/components';
import { formatInteger } from '../../features/onboarding/dayBudget';
import { buildPlan } from '../../features/onboarding/plan';
import { useAccountStore } from '../../store/accountStore';
import { useAppStore } from '../../store/appStore';
import { totalMinutes, useOnboardingStore } from '../../store/onboardingStore';
import { useAppTheme } from '../../theme';
import { formatDuration } from '../../utils/formatDuration';

/** Step 3: what the time adds up to and three steps that get the most out of Vaqtim. Sets the daily goal. */
export default function PlanScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const locale = useAppStore((s) => s.selectedLanguage);
  const dailyMinutes = useOnboardingStore(totalMinutes);
  const cut = useOnboardingStore((s) => s.cut);
  const age = useOnboardingStore((s) => s.age);
  const plan = buildPlan(dailyMinutes, cut, age);
  const enter = (delay: number) => (reducedMotion ? undefined : FadeInDown.delay(delay).duration(450).easing(Easing.out(Easing.cubic)));
  // Last step before the account: sets the daily goal and marks the answers as committed.
  // Apps start uncleaned; the user sets them up later under Protection.
  const next = () => {
    useAppStore.getState().setDailyGoal(plan.target);
    useOnboardingStore.getState().commit(PRO_ENABLED);
    if (!useAccountStore.getState().user) { router.push('/onboarding/account'); return; }
    useAppStore.getState().completeOnboarding();
    router.replace('/');
  };
  return <Screen glow={380} contentStyle={{ gap: 0 }} footer={<ActionButton title={t('continue')} arrow onPress={next} />}>
    <OnboardingHeader step={3} />
    <View style={{ marginTop: 24 }}><StepTitle title={t('onboarding.plan.title')} body={t('onboarding.plan.body', { time: formatDuration(dailyMinutes, locale), goal: formatDuration(plan.target, locale) })} /></View>
    {plan.hoursBack > 0 ? <Animated.View entering={enter(200)} style={{ marginTop: 22 }}>
      <Card style={{ padding: 18, gap: 4, backgroundColor: c.mintSoft }}>
        <Text style={{ color: c.mintInk, fontSize: 13, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' }}>{t('onboarding.plan.gainLabel')}</Text>
        <Text style={{ color: c.mintInk, fontSize: 36, lineHeight: 42, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>{t('onboarding.plan.gainHours', { hours: formatInteger(plan.hoursBack, locale) })}</Text>
        {plan.books > 0 ? <Text style={{ color: c.mintInk, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{t('onboarding.plan.gainBooks', { count: plan.books })}</Text> : null}
      </Card>
    </Animated.View> : null}
    <Text accessibilityRole="header" style={{ marginTop: 26, color: c.text, fontSize: 18, fontWeight: '800' }}>{t('onboarding.plan.tipsTitle')}</Text>
    <View style={{ marginTop: 12, gap: 12 }}>
      {plan.tips.map((tip, i) => <Animated.View key={tip} entering={enter(320 + i * 120)}>
        <Card style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14, padding: 16 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primarySoft }}>
            <Text style={{ color: c.primary, fontSize: 15, fontWeight: '800' }}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text style={{ color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '800' }}>{t(`onboarding.plan.tips.${tip}.title`)}</Text>
            <Text style={{ color: c.text2, fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{t(`onboarding.plan.tips.${tip}.body`)}</Text>
          </View>
        </Card>
      </Animated.View>)}
    </View>
  </Screen>;
}

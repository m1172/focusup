import { PRO_ENABLED } from '../../config/release';
import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Text } from '../../components/Typography';
import { Icon, type IconName } from '../../components/Icon';
import { ActionButton, Card, HeroCard, Screen } from '../../components/ui';
import { CountUp, OnboardingHeader, StepTitle } from '../../features/onboarding/components';
import { formatInteger, reclaimedFreeDays, unitFor } from '../../features/onboarding/dayBudget';
import { buildPlan } from '../../features/onboarding/plan';
import { useAccountStore } from '../../store/accountStore';
import { useAppStore } from '../../store/appStore';
import { totalMinutes, useOnboardingStore } from '../../store/onboardingStore';
import { useAppTheme } from '../../theme';
import { formatDuration } from '../../utils/formatDuration';

/** What the returned hours equal, on the purple card. */
function GainFact({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const c = useAppTheme();
  // Icon on top, so the label has the whole width and is never cut short.
  return <View style={{ flex: 1, minWidth: 0, gap: 8, padding: 12, borderRadius: 18, backgroundColor: c.heroChip }}>
    <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.heroIconBg }}><Icon name={icon} size={17} color="#FFFFFF" strokeWidth={2.2} /></View>
    <View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: c.onHero, fontSize: 13, lineHeight: 17, fontWeight: '600' }}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ color: '#FFFFFF', fontSize: 17, lineHeight: 22, fontWeight: '800' }}>{value}</Text>
    </View>
  </View>;
}

/** Step 3: what the time adds up to and three steps that get the most out of Vaqtim. Sets the daily goal. */
export default function PlanScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  // Small phones: a tighter card, so the three steps start on the first screen.
  const small = useWindowDimensions().height < 700;
  const locale = useAppStore((s) => s.selectedLanguage);
  const dailyMinutes = useOnboardingStore(totalMinutes);
  const cut = useOnboardingStore((s) => s.cut);
  const age = useOnboardingStore((s) => s.age);
  const plan = buildPlan(dailyMinutes, cut, age);
  const freeDays = Math.round(reclaimedFreeDays(dailyMinutes, cut));
  const words = (key: string, count: number) => {
    const shown = formatInteger(count, locale);
    return `${shown} ${unitFor(locale, shown, t(key, { returnObjects: true }) as string[])}`;
  };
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
    <View style={{ marginTop: small ? 14 : 24 }}><StepTitle title={t('onboarding.plan.title')} body={t('onboarding.plan.body', { time: formatDuration(dailyMinutes, locale), goal: formatDuration(plan.target, locale) })} /></View>
    {plan.hoursBack > 0 ? <Animated.View entering={enter(200)} style={{ marginTop: small ? 14 : 22 }}>
      <HeroCard>
        {/* One sentence for screen readers; the number below counts up for everyone else. */}
        <View accessible accessibilityLabel={`${t('onboarding.plan.gainLabel')}. ${t('onboarding.plan.gainHours', { hours: formatInteger(plan.hoursBack, locale) })}`}>
          <Text style={{ color: c.onHero, fontSize: 13, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' }}>{t('onboarding.plan.gainLabel')}</Text>
          <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <CountUp to={plan.hoursBack} duration={1500} delay={reducedMotion ? 0 : 450} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}
              format={(value) => formatInteger(value, locale)}
              onDone={() => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
              style={{ flexShrink: 1, color: '#FFFFFF', fontSize: small ? 46 : 64, lineHeight: small ? 52 : 70, fontWeight: '800', letterSpacing: small ? -1.6 : -2.4 }} />
            <Text style={{ color: '#FFFFFF', fontSize: 24, lineHeight: 30, fontWeight: '800' }}>{unitFor(locale, formatInteger(plan.hoursBack, locale), t('onboarding.hourWords', { returnObjects: true }) as string[])}</Text>
          </View>
          <Text style={{ color: c.onHero, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{t('onboarding.plan.gainPerYear')}</Text>
        </View>
        {plan.books > 0 || freeDays > 0 ? <Animated.View entering={enter(1700)} style={{ flexDirection: 'row', gap: 10, marginTop: small ? 12 : 18 }}>
          {plan.books > 0 ? <GainFact icon="book" label={t('onboarding.plan.readLabel')} value={words('onboarding.bookWords', plan.books)} /> : null}
          {freeDays > 0 ? <GainFact icon="calendar" label={t('onboarding.plan.likeLabel')} value={words('onboarding.freeDayWords', freeDays)} /> : null}
        </Animated.View> : null}
      </HeroCard>
    </Animated.View> : null}
    <Text accessibilityRole="header" style={{ marginTop: small ? 16 : 26, color: c.text, fontSize: 18, fontWeight: '800' }}>{t('onboarding.plan.tipsTitle')}</Text>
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

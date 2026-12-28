import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '../../components/Typography';
import { Icon } from '../../components/Icon';
import { ActionButton } from '../../components/ui';
import { useAppTheme } from '../../theme';
import type { FirstStepId, FirstSteps } from './firstSteps';

const go: Record<FirstStepId, () => void> = {
  open: () => router.push({ pathname: '/browser/[appId]', params: { appId: 'instagram' } }),
  block: () => router.navigate('/focus'),
  limit: () => router.push('/daily-limits'),
};

function StepRow({ id, index, done, current }: { id: FirstStepId; index: number; done: boolean; current: boolean }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const title = t(`firstSteps.steps.${id}.title`);
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ checked: done }} onPress={go[id]}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 20, backgroundColor: current ? c.soft : 'transparent', opacity: pressed ? 0.75 : 1 })}>
    <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.mint : current ? undefined : c.card2, backgroundImage: !done && current ? c.grad : undefined }}>
      {done ? <Icon name="check" size={17} color="#FFFFFF" strokeWidth={3} /> : <Text style={{ color: current ? '#FFFFFF' : c.text2, fontSize: 15, fontWeight: '800' }}>{index + 1}</Text>}
    </View>
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      <Text style={{ color: done ? c.text2 : c.text, fontSize: 16, lineHeight: 21, fontWeight: '800', letterSpacing: -0.2 }}>{title}</Text>
      {done ? null : <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t(`firstSteps.steps.${id}.body`)}</Text>}
    </View>
    {done ? null : <Icon name="chevron" size={18} color={current ? c.ink : c.text3} strokeWidth={2.2} />}
  </Pressable>;
}

/**
 * Home's "Start here" card: three steps that show a new user what Vaqtim does, one tap each.
 * When all three are done it becomes a one-time "all set" card and then goes away for good.
 */
export function FirstStepsCard({ view, onHide, onFinish }: { view: FirstSteps; onHide: () => void; onFinish: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const total = view.steps.length;
  const share = view.doneCount / total;
  const progress = useSharedValue(share);
  useEffect(() => { progress.set(reducedMotion ? share : withTiming(share, { duration: 600, easing: Easing.out(Easing.cubic) })); }, [progress, reducedMotion, share]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  const done = view.show === 'done';
  useEffect(() => { if (done) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }, [done]);

  if (view.show === 'none') return null;
  if (done) return <Animated.View entering={reducedMotion ? undefined : FadeIn.duration(350)} style={{ gap: 14, padding: 18, borderRadius: 26, backgroundColor: c.mintSoft, boxShadow: c.isDark ? '0px 0px 0px 1px rgba(52,211,160,0.16)' : undefined }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.mint }}><Icon name="check" size={24} color="#FFFFFF" strokeWidth={3} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text accessibilityRole="header" style={{ color: c.mintInk, fontSize: 19, lineHeight: 24, fontWeight: '800', letterSpacing: -0.4 }}>{t('firstSteps.doneTitle')}</Text>
        <Text style={{ color: c.mintInk, fontSize: 14, lineHeight: 20, fontWeight: '600' }}>{t('firstSteps.doneBody')}</Text>
      </View>
    </View>
    <ActionButton compact title={t('firstSteps.doneButton')} onPress={onFinish} />
  </Animated.View>;

  return <View style={{ gap: 12, paddingTop: 18, paddingBottom: 8, paddingHorizontal: 8, borderRadius: 26, backgroundColor: c.card, boxShadow: c.sh }}>
    <View style={{ paddingHorizontal: 10, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={{ color: c.text, fontSize: 20, lineHeight: 25, fontWeight: '800', letterSpacing: -0.5 }}>{t('firstSteps.title')}</Text>
          <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '600' }}>{t('firstSteps.progress', { done: view.doneCount, total })}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('firstSteps.hide')} hitSlop={10} onPress={onHide}
          style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card2, opacity: pressed ? 0.7 : 1 })}>
          <Icon name="close" size={15} color={c.text2} strokeWidth={2.4} />
        </Pressable>
      </View>
      <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: view.doneCount }} style={{ height: 6, borderRadius: 3, backgroundColor: c.off, overflow: 'hidden' }}>
        <Animated.View style={[{ height: 6, borderRadius: 3, backgroundImage: c.grad }, fill]} />
      </View>
    </View>
    <View>
      {view.steps.map((step, index) => <StepRow key={step.id} id={step.id} index={index} done={step.done} current={view.next === step.id} />)}
    </View>
  </View>;
}

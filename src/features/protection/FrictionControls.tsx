import { usePersonalReason } from '../reason/usePersonalReason';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, { Easing, cancelAnimation, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Text } from '../../components/Typography';
import { Icon } from '../../components/Icon';
import { captureProductEvent } from '../../services/analytics/productAnalytics';
import { ReasonCard } from '../reason/ReasonCard';
import { reasonKind } from '../reason/reason';
import { createTurnOffWait, type TurnOffTargetKind } from './turnOffWait';
import { useAppStore } from '../../store/appStore';
import { useAppTheme } from '../../theme';
import { formatDuration } from '../../utils/formatDuration';
import { formatInteger } from '../onboarding/dayBudget';
import { yearlyValue } from '../savings/savings';
import { HOLD_TO_ENABLE_MS, TURN_OFF_WAIT_MS, formatCountdown, phraseMatches, secondsLeft } from './turnOffFriction';
import { PhraseField } from './PhraseField';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Hold-to-charge gesture of the round badge: fills `progress` 0→1 over HOLD_TO_ENABLE_MS with haptic ticks; letting go early drains it. */
function useHoldCharge(onDone: () => void, disabled: boolean, onDisabledPress?: () => void, duration = HOLD_TO_ENABLE_MS) {
  const onDoneRef = useRef(onDone);
  useEffect(() => { onDoneRef.current = onDone; }, [onDone]);
  const progress = useSharedValue(0);
  const scale = useSharedValue(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [holding, setHolding] = useState(false);
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => { timers.current.forEach(clearTimeout); cancelAnimation(progress); cancelAnimation(scale); }, [progress, scale]);
  const cancel = () => {
    if (!timers.current.length) return;
    clearTimers();
    setHolding(false);
    progress.set(withTiming(0, { duration: 220 }));
    scale.set(withSpring(1, { damping: 12, stiffness: 260 }));
  };
  const start = () => {
    if (disabled) { onDisabledPress?.(); return; }
    setHolding(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    scale.set(withSpring(0.94, { damping: 14, stiffness: 300 }));
    progress.set(withTiming(1, { duration, easing: Easing.inOut(Easing.quad) }));
    for (const step of [0.25, 0.5, 0.75]) timers.current.push(setTimeout(() => { void Haptics.impactAsync(step < 0.75 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium); }, duration * step));
    timers.current.push(setTimeout(() => {
      timers.current = [];
      setHolding(false);
      scale.set(withSequence(withSpring(1.1, { damping: 8, stiffness: 400 }), withSpring(1)));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      progress.set(withDelay(250, withTiming(0, { duration: 350 })));
      onDoneRef.current();
    }, duration));
  };
  return { progress, scale, holding, start, cancel };
}

function Particle({ index, count, progress, color }: { index: number; count: number; progress: ReturnType<typeof useSharedValue<number>>; color: string }) {
  const angle = (index / count) * Math.PI * 2;
  const distance = index % 2 ? 30 : 42;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return { opacity: 1 - p, transform: [{ translateX: Math.cos(angle) * distance * p }, { translateY: Math.sin(angle) * distance * p }, { scale: 1 - p * 0.5 }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: -4, top: -4, width: 8, height: 8, borderRadius: 4, backgroundColor: color }, style]} />;
}

/** A short burst of coloured dots around its centre each time `trigger` changes (skips 0). */
export function CelebrationBurst({ trigger }: { trigger: number }) {
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(1);
  useEffect(() => {
    if (!trigger || reducedMotion) return;
    progress.set(0);
    progress.set(withTiming(1, { duration: 750, easing: Easing.out(Easing.cubic) }));
  }, [progress, reducedMotion, trigger]);
  const colors = [c.accent, c.mint, c.amber, c.red, c.blue];
  return <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 }}>
    {Array.from({ length: 10 }, (_, i) => <Particle key={i} index={i} count={10} progress={progress} color={colors[i % colors.length]!} />)}
  </View>;
}

const BADGE = 136;
const BADGE_CORE = 98;
const CHARGE_STROKE = 10;
const CHARGE_R = (BADGE - CHARGE_STROKE) / 2;
const CHARGE_CIRC = 2 * Math.PI * CHARGE_R;
const BADGE_HOLD_MS = 2000;
const BADGE_TONES = {
  off: { core: 'linear-gradient(150deg, #FF7A7F 0%, #EF4450 55%, #C92A35 100%)', glow: '0px 16px 36px rgba(201,42,53,0.38)', ring: '#EF4450' },
  on: { core: 'linear-gradient(150deg, #4BE3AE 0%, #16B985 55%, #0A8A64 100%)', glow: '0px 16px 36px rgba(18,184,134,0.40)', ring: '#16B985' },
} as const;

/**
 * A big round "hold to confirm" button: holding fills the ring around it, and when the ring is full
 * `onDone` runs and the button shows a check. Screen readers activate it directly.
 */
export function HoldCircle({ label, holdingLabel, doneLabel, done, onDone }: { label: string; holdingLabel: string; doneLabel: string; done: boolean; onDone: () => void }) {
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const { progress, scale, holding, start, cancel } = useHoldCharge(onDone, done, undefined, BADGE_HOLD_MS);
  const breath = useSharedValue(1);
  useEffect(() => {
    if (reducedMotion || done) { cancelAnimation(breath); breath.set(1); return undefined; }
    breath.set(withRepeat(withSequence(withTiming(1.07, { duration: 1000, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.quad) })), -1));
    return () => cancelAnimation(breath);
  }, [breath, done, reducedMotion]);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: breath.get() }] }));
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const charge = useAnimatedProps(() => ({ strokeDashoffset: CHARGE_CIRC * (1 - (done ? 1 : progress.get())) }));
  const caption = done ? doneLabel : holding ? holdingLabel : label;
  return <View style={{ alignItems: 'center', gap: 16 }}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: done }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => { if (!done) onDone(); }}
      onPressIn={start}
      onPressOut={cancel}
      style={{ width: BADGE, height: BADGE, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={[{ position: 'absolute', width: BADGE, height: BADGE, borderRadius: BADGE / 2, backgroundColor: done ? c.mintSoft : c.soft }, halo]} />
      <Svg width={BADGE} height={BADGE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={BADGE / 2} cy={BADGE / 2} r={CHARGE_R} stroke={c.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(14,16,32,0.07)'} strokeWidth={CHARGE_STROKE} fill="none" />
        <AnimatedCircle cx={BADGE / 2} cy={BADGE / 2} r={CHARGE_R} stroke={done ? c.mint : c.accent} strokeWidth={CHARGE_STROKE} strokeLinecap="round" fill="none" strokeDasharray={`${CHARGE_CIRC} ${CHARGE_CIRC}`} animatedProps={charge} />
      </Svg>
      <Animated.View style={[{ width: BADGE_CORE, height: BADGE_CORE, borderRadius: BADGE_CORE / 2, alignItems: 'center', justifyContent: 'center', backgroundImage: done ? BADGE_TONES.on.core : c.grad, boxShadow: done ? BADGE_TONES.on.glow : c.glow }, pop]}>
        <Icon name={done ? 'check' : 'shieldCheck'} size={40} color="#FFFFFF" strokeWidth={done ? 3 : 2} />
      </Animated.View>
    </Pressable>
    <Text accessibilityLiveRegion="polite" style={{ color: done ? c.mintInk : c.text, fontSize: 15, fontWeight: '700', textAlign: 'center' }}>{caption}</Text>
  </View>;
}

const RING = 128;
const RING_STROKE = 10;
const RING_R = (RING - RING_STROKE) / 2;
const RING_CIRC = 2 * Math.PI * RING_R;

function CountdownRing({ endsAt, left }: { endsAt: number; left: number }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  const remaining = useSharedValue(1);
  useEffect(() => {
    const ms = Math.max(0, endsAt - Date.now());
    remaining.set(ms / TURN_OFF_WAIT_MS);
    remaining.set(withTiming(0, { duration: ms, easing: Easing.linear }));
    return () => cancelAnimation(remaining);
  }, [endsAt, remaining]);
  const ring = useAnimatedProps(() => ({ strokeDashoffset: RING_CIRC * (1 - remaining.get()) }));
  return <View style={{ alignSelf: 'center', width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ position: 'absolute', width: RING - 2 * RING_STROKE - 12, height: RING - 2 * RING_STROKE - 12, borderRadius: RING, backgroundColor: c.redSoft }} />
    <Svg width={RING} height={RING} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
      <Defs><LinearGradient id="waitRing" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FF7A7F" /><Stop offset="1" stopColor="#C92A35" /></LinearGradient></Defs>
      <Circle cx={RING / 2} cy={RING / 2} r={RING_R} stroke={c.card2} strokeWidth={RING_STROKE} fill="none" />
      <AnimatedCircle cx={RING / 2} cy={RING / 2} r={RING_R} stroke="url(#waitRing)" strokeWidth={RING_STROKE} strokeLinecap="round" fill="none" strokeDasharray={`${RING_CIRC} ${RING_CIRC}`} animatedProps={ring} />
    </Svg>
    {left > 0
      ? <View style={{ alignItems: 'center' }}>
          <Text accessibilityLiveRegion="polite" style={{ color: c.red, fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>{formatCountdown(left)}</Text>
          <Text style={{ color: c.red, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, opacity: 0.8 }}>{t('friction.thinkLabel')}</Text>
        </View>
      : <Icon name="lock" size={32} color={c.red} strokeWidth={2.2} />}
  </View>;
}

/** The big safe choice, in the same green as a protected badge. */
function KeepOnButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return <Pressable accessibilityRole="button" accessibilityLabel={t('friction.keepOn')} onPress={onPress} style={({ pressed }) => ({ height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundImage: BADGE_TONES.on.core, boxShadow: `${BADGE_TONES.on.glow}, inset 0px 2px 0px rgba(255,255,255,0.25)`, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
    <Icon name="shieldCheck" size={18} color="#FFFFFF" strokeWidth={2.3} />
    <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700', letterSpacing: -0.18 }}>{t('friction.keepOn')}</Text>
  </Pressable>;
}

/** The way out: quiet and outlined while it is locked, solid red once the wait is over. */
function LeaveButton({ title, enabled, danger, onPress }: { title: string; enabled: boolean; danger: boolean; onPress: () => void }) {
  const c = useAppTheme();
  const solid = danger && enabled;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !enabled }} disabled={!enabled} onPress={onPress} style={({ pressed }) => ({ height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: solid ? 0 : 1.5, borderColor: danger ? c.redSoft : c.line, backgroundColor: solid ? c.red : 'transparent', opacity: enabled ? (pressed ? 0.7 : 1) : 0.55 })}>
    <Text style={{ color: solid ? '#FFFFFF' : danger ? c.red : c.text, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{title}</Text>
  </Pressable>;
}

type Step = 'phrase' | 'wait';

/**
 * Turning a protection off, as a small game you are meant to lose: see what it costs, type the
 * commitment sentence letter by letter (paste is disabled), then watch a one-minute ring run down
 * with "keep it on" as the main action. `onKeep(engaged)` says whether the user had started.
 */
export function TurnOffSheet({ visible, target, name, minutesPerDay, onKeep, onTurnOff }: { visible: boolean; target: TurnOffTargetKind; name: string; minutesPerDay: number; onKeep: (engaged: boolean) => void; onTurnOff: () => void }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.selectedLanguage);
  const insets = useSafeAreaInsets();
  const reason = usePersonalReason();
  const [wait] = useState(() => createTurnOffWait(captureProductEvent));
  const [step, setStep] = useState<Step>('phrase');
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const phrase = t('friction.phrase');
  // Start fresh each time the sheet opens (adjusting state during render, not in an effect).
  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) { setOpenedFor(visible); if (visible) { setStep('phrase'); setText(''); setFocused(false); } }
  useEffect(() => {
    if (!visible || step !== 'wait') return undefined;
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [step, visible]);
  const left = step === 'wait' ? secondsLeft(endsAt, now) : TURN_OFF_WAIT_MS / 1000;
  const unlockedOnce = useRef(false);
  useEffect(() => {
    if (step === 'wait' && left === 0 && !unlockedOnce.current) { unlockedOnce.current = true; void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); }
    if (step !== 'wait') unlockedOnce.current = false;
  }, [left, step]);
  const matches = phraseMatches(text, phrase);
  const startWait = () => {
    Keyboard.dismiss();
    const start = Date.now();
    setEndsAt(start + TURN_OFF_WAIT_MS);
    setNow(start);
    setStep('wait');
    wait.start({ reason: reasonKind(reason), target });
  };
  const keep = () => {
    wait.end('kept');
    onKeep(step === 'wait' || text.length > 0);
  };
  const turnOff = () => {
    wait.end('turned_off');
    onTurnOff();
  };
  const year = yearlyValue(minutesPerDay);
  const stepIndex = step === 'phrase' ? 0 : 1;
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={keep}>
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Pressable accessibilityLabel={t('friction.keepOn')} onPress={keep} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: c.isDark ? 'rgba(0,0,0,0.6)' : 'rgba(14,16,32,0.45)' }}>
        <Pressable onPress={(event) => event.stopPropagation()} style={{ flexShrink: 1, marginTop: insets.top + 8, backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: c.sheetSh, overflow: 'hidden' }}>
          {/* Scrolls only when the keyboard leaves too little room for the whole sheet. */}
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 14, paddingTop: 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 18 }}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.off, alignSelf: 'center' }} />

          {/* Step dots in the middle, close (= keep it on) on the right. */}
          <View style={{ height: 36, alignItems: 'center', justifyContent: 'center' }}>
            <View accessible accessibilityLabel={t('friction.step', { step: stepIndex + 1 })} style={{ flexDirection: 'row', gap: 6 }}>
              {[0, 1].map((i) => <View key={i} style={{ width: i === stepIndex ? 24 : 8, height: 8, borderRadius: 4, backgroundColor: i <= stepIndex ? '#EF4450' : c.card2 }} />)}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('friction.keepOn')} hitSlop={8} onPress={keep} style={({ pressed }) => ({ position: 'absolute', right: 0, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card2, opacity: pressed ? 0.6 : 1 })}>
              <Icon name="close" size={18} color={c.text2} strokeWidth={2.4} />
            </Pressable>
          </View>

          {step === 'phrase' ? (focused ? null : <View style={{ alignSelf: 'center', width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: c.redSoft }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundImage: BADGE_TONES.off.core, boxShadow: `${BADGE_TONES.off.glow}, inset 0px 2px 0px rgba(255,255,255,0.28)` }}>
              <Icon name="eye" size={21} color="#FFFFFF" strokeWidth={2.2} />
            </View>
          </View>) : <CountdownRing endsAt={endsAt} left={left} />}

          <View style={{ alignItems: 'center', gap: 6 }}>
            <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, lineHeight: 23, fontWeight: '700', letterSpacing: -0.36, textAlign: 'center' }}>{t(step === 'wait' ? 'friction.waitTitle' : 'friction.offTitle')}</Text>
            {step === 'wait'
              ? <Text style={{ color: left > 0 ? c.text2 : c.red, fontSize: 14, lineHeight: 19, fontWeight: '500', textAlign: 'center' }}>{t(left > 0 ? 'friction.waitBody' : 'friction.unlocked')}</Text>
              : minutesPerDay > 0
                ? <Text style={{ color: c.text2, fontSize: 14, lineHeight: 19, fontWeight: '500', textAlign: 'center' }}>
                    <Text style={{ color: c.red, fontWeight: '700' }}>{t('friction.lose', { time: formatDuration(Math.round(minutesPerDay), locale) })}</Text>{' '}{t('friction.perDayWord')}
                    {'  ·  '}
                    <Text style={{ color: c.red, fontWeight: '700' }}>{t('friction.lossYearValue', { hours: formatInteger(year.hours, locale) })}</Text>{' '}{t('friction.perYearWord')}
                  </Text>
                : <Text style={{ color: c.text2, fontSize: 14, lineHeight: 19, fontWeight: '500', textAlign: 'center' }}>{t('friction.offCostNoNumber', { name })}</Text>}
          </View>

          {step === 'phrase' ? <PhraseField phrase={phrase} value={text} onChange={setText} onFocusChange={setFocused} /> : reason ? <ReasonCard reason={reason} /> : null}

          <View style={{ gap: 10 }}>
            <KeepOnButton onPress={keep} />
            {step === 'phrase'
              ? <LeaveButton title={t('friction.continue')} enabled={matches} danger={false} onPress={startWait} />
              : <LeaveButton title={left > 0 ? t('friction.turnOffIn', { time: formatCountdown(left) }) : t('friction.turnOff')} enabled={left === 0} danger onPress={turnOff} />}
          </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  </Modal>;
}

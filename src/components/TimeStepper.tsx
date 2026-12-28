import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { Text } from './Typography';
import { Icon } from './Icon';
import { useAppTheme } from '../theme';
import { stepClock } from '../services/schedules/time';

/** A clock time changed with − and + in 15-minute steps (hold to keep going), so nobody has to type "22:30". */
export function TimeStepper({ label, value, onChange, last = false }: { label: string; value: string; onChange: (value: string) => void; last?: boolean }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => { latest.current = value; }, [value]);
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  const step = (direction: 1 | -1) => { void Haptics.selectionAsync(); onChange(stepClock(latest.current, direction)); };
  const hold = (direction: 1 | -1) => { stop(); timer.current = setInterval(() => onChange(stepClock(latest.current, direction)), 140); };

  const button = (direction: 1 | -1) => <Pressable accessibilityRole="button" accessibilityLabel={t(direction > 0 ? 'simple.later' : 'simple.earlier', { label })} hitSlop={6}
    onPress={() => step(direction)} onLongPress={() => hold(direction)} onPressOut={stop} delayLongPress={350}
    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    {direction > 0 ? <Icon name="plus" size={20} color={c.ink} strokeWidth={2.6} /> : <View style={{ width: 14, height: 2.6, borderRadius: 2, backgroundColor: c.ink }} />}
  </Pressable>;

  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 60, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
    <Text numberOfLines={2} style={{ flex: 1, color: c.text, fontSize: 16, lineHeight: 21, fontWeight: '600' }}>{label}</Text>
    {button(-1)}
    <Text accessibilityLabel={`${label}: ${value}`} style={{ minWidth: 62, textAlign: 'center', color: c.text, fontSize: 20, lineHeight: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value}</Text>
    {button(1)}
  </View>;
}

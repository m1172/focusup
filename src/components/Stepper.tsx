import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Text } from './Typography';
import { Icon } from './Icon';
import { useAppTheme } from '../theme';

/** One round − or + button. Holding it keeps stepping until it is let go or the end of the range is reached. */
export function StepButton({ direction, label, onStep, disabled = false, size = 36 }: { direction: 1 | -1; label: string; onStep: () => void; disabled?: boolean; size?: 36 | 44 }) {
  const c = useAppTheme();
  const latest = useRef(onStep);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => { latest.current = onStep; }, [onStep]);
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  // A disabled button never reports letting go.
  useEffect(() => { if (disabled) stop(); }, [disabled]);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} hitSlop={size === 36 ? 6 : 4}
    onPress={() => { void Haptics.selectionAsync(); onStep(); }}
    onLongPress={() => { stop(); timer.current = setInterval(() => latest.current(), 140); }} onPressOut={stop} delayLongPress={350}
    style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: disabled ? c.card2 : c.soft, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    {direction > 0 ? <Icon name="plus" size={size === 36 ? 17 : 20} color={disabled ? c.text3 : c.ink} strokeWidth={2.4} />
      : <View style={{ width: size === 36 ? 12 : 14, height: 2.4, borderRadius: 2, backgroundColor: disabled ? c.text3 : c.ink }} />}
  </Pressable>;
}

/** − value +, for a number with a smallest and a largest value. `stretch` fills the row, so the buttons stay put when the text gets longer. */
export function Stepper({ value, text, min, max, step = 1, onChange, lessLabel, moreLabel, minWidth = 54, stretch = false }: {
  value: number; text: string; min: number; max: number; step?: number; onChange: (value: number) => void; lessLabel: string; moreLabel: string; minWidth?: number; stretch?: boolean;
}) {
  const c = useAppTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: stretch ? 1 : undefined }}>
    <StepButton direction={-1} label={lessLabel} disabled={value <= min} onStep={() => onChange(Math.max(min, value - step))} />
    <Text style={{ minWidth, flex: stretch ? 1 : undefined, textAlign: 'center', color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{text}</Text>
    <StepButton direction={1} label={moreLabel} disabled={value >= max} onStep={() => onChange(Math.min(max, value + step))} />
  </View>;
}

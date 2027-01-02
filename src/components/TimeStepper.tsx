import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from './Typography';
import { StepButton } from './Stepper';
import { useAppTheme } from '../theme';
import { stepClock } from '../services/schedules/time';

/** A clock time changed with − and + in 15-minute steps (hold to keep going), so nobody has to type "22:30". */
export function TimeStepper({ label, value, onChange, last = false }: { label: string; value: string; onChange: (value: string) => void; last?: boolean }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
    <Text numberOfLines={2} style={{ flex: 1, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{label}</Text>
    <StepButton direction={-1} label={t('simple.earlier', { label })} onStep={() => onChange(stepClock(value, -1))} />
    <Text accessibilityLabel={`${label}: ${value}`} style={{ minWidth: 54, textAlign: 'center', color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
    <StepButton direction={1} label={t('simple.later', { label })} onStep={() => onChange(stepClock(value, 1))} />
  </View>;
}

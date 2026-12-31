import { Pressable, ScrollView, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { TimeStepper } from '../../components/TimeStepper';
import { Text } from '../../components/Typography';
import { ListCard } from '../../components/ui';
import { useAppTheme } from '../../theme';
import { dayChoices, PEOPLE, type CreateForm } from './createJoin';

type Props = { form: CreateForm; now: Date; onChange: (change: Partial<CreateForm>) => void };

/** The day as a row of chips, then the time and the smallest group that may start. */
export function StartPicker({ form, now, onChange }: Props) {
  const { t, i18n } = useTranslation();
  const c = useAppTheme();
  const days = dayChoices(now, i18n.language, t('together.create.tomorrow'), t('ui.weekdaysShort', { returnObjects: true }) as string[]);
  const people = (step: 1 | -1) => {
    const next = form.minPeople + step, disabled = next < PEOPLE.min || next > PEOPLE.max;
    return <Pressable accessibilityRole="button" accessibilityLabel={t(step > 0 ? 'together.create.morePeople' : 'together.create.fewerPeople')} accessibilityState={{ disabled }} disabled={disabled} hitSlop={6}
      onPress={() => { void Haptics.selectionAsync(); onChange({ minPeople: next }); }}
      style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}>
      {step > 0 ? <Icon name="plus" size={17} color={c.ink} strokeWidth={2.4} /> : <View style={{ width: 12, height: 2.4, borderRadius: 2, backgroundColor: c.ink }} />}
    </Pressable>;
  };
  return <View style={{ gap: 14 }}>
    <View style={{ gap: 8 }}>
      <Text style={{ color: c.text2, fontSize: 13, fontWeight: '600' }}>{t('together.create.day')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 2, gap: 8 }}>
        {days.map((day) => {
          const selected = day.offset === form.dayOffset;
          return <Pressable key={day.offset} accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={`${day.title}, ${day.date}`}
            onPress={() => { void Haptics.selectionAsync(); onChange({ dayOffset: day.offset }); }}
            style={{ minWidth: 62, minHeight: 56, paddingHorizontal: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: selected ? c.accent : c.card, boxShadow: selected ? undefined : c.sh }}>
            <Text style={{ color: selected ? '#fff' : c.text2, fontSize: 12, fontWeight: '600' }}>{day.title}</Text>
            <Text style={{ color: selected ? '#fff' : c.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{day.date}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </View>
    <ListCard style={{ paddingHorizontal: 16 }}>
      <TimeStepper label={t('together.create.time')} value={form.time} onChange={(time) => onChange({ time })} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 }}>
        <Text numberOfLines={2} style={{ flex: 1, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{t('together.create.minPeople')}</Text>
        {people(-1)}
        <Text accessibilityLabel={`${t('together.create.minPeople')}: ${form.minPeople}`} style={{ minWidth: 54, textAlign: 'center', color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{form.minPeople}</Text>
        {people(1)}
      </View>
    </ListCard>
  </View>;
}

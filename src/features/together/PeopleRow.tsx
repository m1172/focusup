import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import type { TogetherPerson } from '../../services/together/types';
import { useAppTheme } from '../../theme';
import { personStatus } from './rows';

type Tone = 'in' | 'break' | 'off';
export function PersonCircle({ name, tone, size = 44 }: { name: string; tone?: Tone; size?: number }) {
  const c = useAppTheme();
  const dot = tone === 'in' ? c.mint : tone === 'break' ? '#E8A100' : c.text3;
  return <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.soft }}>
    <Text style={{ color: c.ink, fontSize: size * 0.4, fontWeight: '700' }}>{(Array.from(name)[0] ?? '?').toUpperCase()}</Text>
    {tone ? <View style={{ position: 'absolute', right: 0, bottom: 0, width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: c.bg, backgroundColor: dot }} /> : null}
  </View>;
}

/** One small column per person: a circle, the name and one line under it. */
export function PeopleStrip({ people }: { people: { memberId: string; name: string; text: string; tone?: Tone }[] }) {
  const c = useAppTheme();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}>
    {people.map(({ memberId, name, text, tone }) => <View key={memberId} accessible accessibilityLabel={`${name}, ${text}`} style={{ width: 82, alignItems: 'center', gap: 4 }}>
      <PersonCircle name={name} tone={tone} />
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, lineHeight: 16, fontWeight: '600' }}>{name}</Text>
      <Text numberOfLines={2} style={{ color: tone === 'in' ? c.mintInk : tone === 'break' ? c.amber : c.text2, fontSize: 11, lineHeight: 14, fontWeight: '600', textAlign: 'center' }}>{text}</Text>
    </View>)}
  </ScrollView>;
}

/** How everyone is doing. Friends see only this: never apps, minutes or history. */
export function PeopleRow({ people, now }: { people: TogetherPerson[]; now: number }) {
  const { t } = useTranslation();
  return <PeopleStrip people={people.map((person) => ({ memberId: person.memberId, name: person.name, ...personStatus(person, now, t) }))} />;
}

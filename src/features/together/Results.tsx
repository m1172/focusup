import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { ActionButton, Card } from '../../components/ui';
import { CHALLENGE_DAYS } from '../../services/together/logic';
import { leaveGroup } from '../../services/together/sync';
import type { TogetherGroup, TogetherPerson } from '../../services/together/types';
import { useAppTheme } from '../../theme';
import { PeopleStrip } from './PeopleRow';
import { resultRows } from './rows';

/** The end of the 14 days: everyone's days, most first, and what comes next. Blocking stays on either way. */
export function Results({ group, people }: { group: TogetherGroup; people: TogetherPerson[] }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  return <View style={{ gap: 12 }}>
    <Card style={{ marginHorizontal: 16, gap: 12 }}>
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, lineHeight: 24, fontWeight: '700' }}>{t('together.results.title')}</Text>
      <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t('together.results.body')}</Text>
      <ActionButton compact title={t('together.results.again')} onPress={() => router.push({ pathname: '/together/create', params: { name: group.name } })} />
      <ActionButton compact ghost title={t('together.results.solo')} onPress={() => { leaveGroup(); router.replace('/(tabs)'); }} />
    </Card>
    <PeopleStrip people={resultRows(people).map(({ memberId, name, days }) => ({ memberId, name, text: t('together.results.days', { days, total: CHALLENGE_DAYS }) }))} />
  </View>;
}

import { ActivityIndicator, Share, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { ActionButton, Card } from '../../components/ui';
import { CHALLENGE_DAYS, challengeDay, inviteLink, startLabel } from '../../services/together/logic';
import type { TogetherGroup } from '../../services/together/types';
import { useAppTheme } from '../../theme';

type Props = { group: TogetherGroup; phase: 'gathering' | 'starting' | 'active' | 'closed'; people: number; /** The server's clock. */ now: number; onBreak: boolean };

/** What the group waits for or which day it is, with the one thing to do about it. */
export function StatusCard({ group, phase, people, now, onBreak }: Props) {
  const { t, i18n } = useTranslation();
  const c = useAppTheme();
  const title = (text: string) => <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, lineHeight: 24, fontWeight: '700' }}>{text}</Text>;
  const body = (text: string) => <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{text}</Text>;
  const share = () => {
    const code = group.code!;
    void Share.share({ message: t('together.gathering.message', { group: group.name, link: inviteLink(code), code: `${code.slice(0, 4)}-${code.slice(4)}` }) }).catch(() => undefined);
  };

  if (phase === 'gathering') return <Card style={{ marginHorizontal: 16, gap: 10 }}>
    {title(t(people < group.minPeople ? 'together.gathering.waiting' : 'together.gathering.ready', { people, min: group.minPeople }))}
    {body(t('together.gathering.start', { time: startLabel(group.startsAt, i18n.language) }))}
    {group.code ? <>
      <Text selectable accessibilityLabel={t('together.join.code')} style={{ color: c.ink, fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: 2 }}>{`${group.code.slice(0, 4)}-${group.code.slice(4)}`}</Text>
      <ActionButton compact title={t('together.gathering.share')} onPress={share} />
    </> : null}
  </Card>;
  if (phase === 'starting') return <Card style={{ marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <ActivityIndicator color={c.accent} />
    <View style={{ flex: 1 }}>{title(t('together.starting'))}</View>
  </Card>;
  if (phase === 'closed') return <Card style={{ marginHorizontal: 16, gap: 10 }}>
    {title(t('together.closed.title'))}
    {body(t('together.closed.body'))}
    <ActionButton compact title={t('together.closed.again')} onPress={() => router.push({ pathname: '/together/create', params: { name: group.name } })} />
  </Card>;
  const day = challengeDay(group, now);
  return <Card style={{ marginHorizontal: 16, gap: 12 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>{title(t('together.active.day', { day, total: CHALLENGE_DAYS }))}</View>
      <ActionButton compact secondary title={t(onBreak ? 'together.active.onBreak' : 'together.active.break')} onPress={() => router.push('/together/break')} />
    </View>
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: CHALLENGE_DAYS }, (_, index) => <View key={index} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: index < day ? c.accent : c.off }} />)}
    </View>
  </Card>;
}

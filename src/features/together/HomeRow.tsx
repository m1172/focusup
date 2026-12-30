import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { PostHogMaskView } from 'posthog-react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { IconTile, ListCard, SettingRow } from '../../components/ui';
import { CHALLENGE_DAYS } from '../../services/together/logic';
import { refreshTogether, togetherNow } from '../../services/together/sync';
import { useTogetherStore } from '../../store/togetherStore';
import { useAppTheme } from '../../theme';
import { homeRow } from './entry';

/** The way into the group from Home. It shows what the phone already knows; news arrives behind it. */
export function TogetherHomeRow() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const { group, me, messages, seenId } = useTogetherStore();
  const [now, setNow] = useState(togetherNow);
  useFocusEffect(useCallback(() => { setNow(togetherNow()); void refreshTogether({ maxAgeMs: 60_000 }); }, []));
  const row = homeRow({ group, messages, seenId, myMemberId: me?.memberId ?? null, now });
  if (row.kind === 'start') return <ListCard><SettingRow last icon={<IconTile name="users" />} title={t('together.home.start')} onPress={() => router.push('/together')} /></ListCard>;
  return <PostHogMaskView><ListCard>
    <SettingRow last chevron icon={<IconTile name="users" />} title={row.name} subtitle={row.day === null ? undefined : t('together.active.day', { day: row.day, total: CHALLENGE_DAYS })} onPress={() => router.push('/together')}
      right={row.badge ? <View accessible accessibilityLabel={t('together.home.unread', { count: row.badge })} style={{ minWidth: 22, height: 22, paddingHorizontal: 7, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent }}>
        <Text style={{ color: '#FFFFFF', fontSize: 12, lineHeight: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{row.badge}</Text>
      </View> : null} />
  </ListCard></PostHogMaskView>;
}

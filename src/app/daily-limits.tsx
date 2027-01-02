import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../components/Typography';
import { AppIcon } from '../components/AppIcon';
import { Card, ListCard, Screen, SettingRow, Sheet, SheetActions, TopBar } from '../components/ui';
import { LimitButton } from '../features/protection/LimitButton';
import { TimeStepper } from '../components/TimeStepper';
import { useAppTheme } from '../theme';
import { useWellbeingStore } from '../store/wellbeingStore';
import { useAppStore } from '../store/appStore';
import { AVAILABLE_APPS, appCatalog } from '../features/apps/catalog';
import { minutesUsedToday } from '../features/protection/dailyLimit';
import { limitWindow } from '../services/protection/limits';
import { postsLeft } from '../services/protection/engine';
import { parseClock } from '../services/schedules/time';
import { formatDuration } from '../utils/formatDuration';
import type { SocialAppId } from '../types/app';

const clock = (minute: number) => [Math.floor(minute / 60), minute % 60].map(n => String(n).padStart(2, '0')).join(':');

export default function DailyLimitsScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const locale = useAppStore(state => state.selectedLanguage);
  const { dailyLimits, setDailyLimit, reset, setReset, posts, postLimit, setPostLimit } = useWellbeingStore();
  const [used, setUsed] = useState<Partial<Record<SocialAppId, number>>>({});
  const [now, setNow] = useState(() => new Date());
  const [draft, setDraft] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = () => {
      const current = new Date();
      setNow(current);
      void Promise.all(AVAILABLE_APPS.map(async id => [id, await minutesUsedToday(id, current, reset)] as const))
        .then(entries => { if (active) setUsed(Object.fromEntries(entries)); }).catch(() => undefined);
    };
    refresh();
    const timer = setInterval(refresh, 5_000);
    return () => { active = false; clearInterval(timer); };
  }, [reset]));
  const next = new Date(limitWindow(reset, now).end).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });

  return <Screen>
    <TopBar title={t('ui.dailyLimits')} />
    <Text style={{ color: c.text2 }}>{t('limits.capDescription')}</Text>
    <ListCard>
      {AVAILABLE_APPS.map((id, index) => {
        const name = appCatalog[id].name;
        const limit = dailyLimits[id];
        const minutes = used[id];
        return <View key={id} style={{ gap: 8, paddingVertical: 12, borderBottomWidth: index === AVAILABLE_APPS.length - 1 ? 0 : 1, borderColor: c.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <AppIcon appId={id} size={36} />
            <View style={{ flex: 1, minWidth: 84 }}>
              <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{name}</Text>
              {minutes !== undefined ? <Text style={{ color: limit && minutes >= limit ? c.red : c.text2, fontSize: 12 }}>
                {t('limits.used', { time: formatDuration(minutes, locale) })}
              </Text> : null}
            </View>
            {limit === undefined
              ? <LimitButton label={t('limits.addFor', { name })} glyph={t('limits.add')} onPress={() => setDailyLimit(id, 30)} />
              : <Text style={{ color: c.text, fontWeight: '700' }}>{formatDuration(limit, locale)}</Text>}
          </View>
          {limit !== undefined ? <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <LimitButton label={t('limits.less', { name })} glyph="−" disabled={limit <= 5} onPress={() => setDailyLimit(id, Math.max(5, limit - 5))} />
            <LimitButton label={t('limits.more', { name })} glyph="+" disabled={limit >= 600} onPress={() => setDailyLimit(id, Math.min(600, limit + 5))} />
            <LimitButton label={t('limits.remove', { name })} glyph="×" onPress={() => setDailyLimit(id, null)} />
          </View> : null}
        </View>;
      })}
    </ListCard>
    <Text style={{ color: c.text2, fontSize: 12 }}>{t('ui.dailyLimitsNote')}</Text>
    <Card style={{ gap: 10 }}>
      <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{t('limits.postLimit')}</Text>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <LimitButton label={t('limits.less', { name: t('limits.postLimit') })} glyph="−" disabled={postLimit <= 1} onPress={() => setPostLimit(postLimit - 1)} />
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{postLimit}</Text>
        <LimitButton label={t('limits.more', { name: t('limits.postLimit') })} glyph="+" disabled={postLimit >= 10} onPress={() => setPostLimit(postLimit + 1)} />
      </View>
      <Text style={{ color: c.text2 }}>{t('limits.postRemaining', { left: postsLeft(posts, now, postLimit), total: postLimit })}</Text>
    </Card>
    <ListCard>
      <SettingRow title={t('limits.reset')} subtitle={t('limits.nextReset', { time: next })} value={clock(reset.minute)}
        onPress={() => setDraft(clock(reset.minute))} last />
    </ListCard>
    <Sheet visible={draft !== null} onClose={() => setDraft(null)} title={t('limits.reset')} message={t('limits.resetDescription')}>
      <TimeStepper label={t('limits.reset')} value={draft ?? clock(reset.minute)} onChange={setDraft} last />
      <SheetActions cancel={t('cancel')} confirm={t('limits.save')} onCancel={() => setDraft(null)} onConfirm={() => {
        if (draft !== null) setReset(parseClock(draft));
        setDraft(null);
      }} />
    </Sheet>
  </Screen>;
}

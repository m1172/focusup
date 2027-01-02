import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../components/Typography';
import { AppIcon } from '../components/AppIcon';
import { ListCard, Screen, SettingRow, Sheet, SheetActions, Toggle, TopBar } from '../components/ui';
import { Stepper } from '../components/Stepper';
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

/** The limit a switch starts with. */
const FIRST_LIMIT = 30;

const clock = (minute: number) => [Math.floor(minute / 60), minute % 60].map(n => String(n).padStart(2, '0')).join(':');

export default function DailyLimitsScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const locale = useAppStore(state => state.selectedLanguage);
  const { dailyLimits, setDailyLimit, reset, setReset, posts, postLimit, setPostLimit } = useWellbeingStore();
  const [used, setUsed] = useState<Partial<Record<SocialAppId, number>>>({});
  const [now, setNow] = useState(() => new Date());
  // Turning a limit off and on again brings its time back while the page is open.
  const [lastLimits, setLastLimits] = useState(dailyLimits);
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

  const change = (id: SocialAppId, minutes: number | null) => {
    if (minutes !== null) setLastLimits(current => ({ ...current, [id]: minutes }));
    setDailyLimit(id, minutes);
  };

  return <Screen>
    <TopBar title={t('ui.dailyLimits')} />
    <ListCard>
      {AVAILABLE_APPS.map((id, index) => {
        const name = appCatalog[id].name;
        const limit = dailyLimits[id];
        const minutes = used[id];
        const reached = limit !== undefined && minutes !== undefined && minutes >= limit;
        return <View key={id} style={{ gap: 12, paddingVertical: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <AppIcon appId={id} size={40} />
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600' }}>{name}</Text>
              {minutes !== undefined ? <Text style={{ color: reached ? c.red : c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>
                {reached ? t('ui.limitReached') : t('limits.used', { time: formatDuration(minutes, locale) })}
              </Text> : null}
            </View>
            <Toggle label={name} value={limit !== undefined} onChange={on => change(id, on ? lastLimits[id] ?? FIRST_LIMIT : null)} />
          </View>
          {limit !== undefined ? <View style={{ gap: 12, paddingLeft: 52 }}>
            <View style={{ flexDirection: 'row' }}>
              <Stepper stretch value={limit} text={formatDuration(limit, locale)} min={5} max={600} step={5} onChange={value => change(id, value)}
                lessLabel={t('limits.less', { name })} moreLabel={t('limits.more', { name })} />
            </View>
            {minutes ? <View style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: c.card2 }}>
              <View style={{ width: `${Math.min(100, (minutes / limit) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: reached ? c.red : c.accent }} />
            </View> : null}
          </View> : null}
        </View>;
      })}
    </ListCard>
    <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{t('ui.dailyLimitsNote')}</Text>
    <ListCard>
      <SettingRow title={t('limits.reset')} subtitle={t('limits.nextReset', { time: next })} value={clock(reset.minute)}
        onPress={() => setDraft(clock(reset.minute))} />
      <SettingRow title={t('limits.postLimit')} subtitle={t('limits.postRemaining', { left: postsLeft(posts, now, postLimit), total: postLimit })} last
        right={<Stepper value={postLimit} text={String(postLimit)} min={1} max={10} minWidth={26} onChange={setPostLimit}
          lessLabel={t('limits.less', { name: t('limits.postLimit') })} moreLabel={t('limits.more', { name: t('limits.postLimit') })} />} />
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

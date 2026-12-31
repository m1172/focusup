import { Text } from '../components/Typography';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActionButton, Card, GroupLabel, ListCard, Screen, SettingRow, Toggle, TopBar } from '../components/ui';
import { PlatformPicker } from '../components/PlatformPicker';
import { TimeStepper } from '../components/TimeStepper';
import { useWellbeingStore } from '../store/wellbeingStore';
import { useFeatureAccess } from '../hooks/useFeatureAccess';
import { useAppTheme } from '../theme';
import { sleepRoutine, validateSleepPlan } from '../services/protection/engine';
import { parseClock } from '../services/schedules/time';
import { sleepClosedApps } from '../features/protection/routineState';
import { requestWellbeingReminders } from '../services/notifications/reminderPreference';
import type { SleepPlan } from '../services/protection/types';

const EXTRA_MINUTES = [0, 15, 30, 60] as const;
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** Sleep mode: the apps close before bed and open again after waking. Times are picked with − and +, never typed. */
export default function SleepScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const saved = useWellbeingStore((state) => state.sleep), save = useWellbeingStore((state) => state.setSleep);
  // One app list: the apps that close. The old second list ("stay open") is folded into it.
  const [sleep, setSleep] = useState<SleepPlan>(() => ({ ...saved, apps: sleepClosedApps(saved), allowedApps: [] }));
  const { allowed } = useFeatureAccess('sleepMode');
  if (!allowed) return <Screen><TopBar title={t('wellbeing.sleep')} /><Card style={{ gap: 12 }}><Text style={{ color: c.text }}>{t('wellbeing.proRequired')}</Text><ActionButton title={t('subscription.viewPro')} onPress={() => router.push('/pro')} /></Card></Screen>;

  const timesReadable = Number.isFinite(parseClock(sleep.bedtime)) && Number.isFinite(parseClock(sleep.wakeTime));
  const closed = timesReadable ? sleepRoutine(sleep) : null;
  const extraLabel = (minutes: number) => minutes === 0 ? t('simple.sleep.none') : minutes === 60 ? t('simple.sleep.hour') : t('simple.sleep.minutes', { count: minutes });
  const toggleDay = (day: number) => setSleep((current) => ({ ...current, weekdays: current.weekdays.includes(day) ? current.weekdays.filter((value) => value !== day) : [...current.weekdays, day] }));
  const saveSleep = () => {
    if (!validateSleepPlan(sleep)) { Alert.alert(t('simple.sleep.checkTitle'), t('simple.sleep.checkBody')); return; }
    save(sleep); router.back();
  };

  const extra = (key: 'windDownMinutes' | 'morningMinutes', title: string) => <View style={{ gap: 8 }}>
    <Text style={{ color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{title}</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ flexDirection: 'row', gap: 6 }}>
      {EXTRA_MINUTES.map((minutes) => {
        const on = sleep[key] === minutes;
        return <Pressable key={minutes} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={extraLabel(minutes)} onPress={() => setSleep((current) => ({ ...current, [key]: minutes }))}
          style={({ pressed }) => ({ flex: 1, minHeight: 38, paddingHorizontal: 4, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.soft : c.card2, opacity: pressed ? 0.7 : 1 })}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: on ? c.ink : c.text2, fontSize: 13, fontWeight: on ? '700' : '500' }}>{extraLabel(minutes)}</Text>
        </Pressable>;
      })}
    </View>
  </View>;

  return <Screen footer={<ActionButton title={t('save')} onPress={saveSleep} />}>
    <TopBar title={t('wellbeing.sleep')} />

    <ListCard>
      <SettingRow title={t('wellbeing.sleep')} right={<Toggle label={t('wellbeing.sleep')} value={sleep.enabled} onChange={(enabled) => setSleep((current) => ({ ...current, enabled }))} />} />
      <TimeStepper label={t('wellbeing.bedtime')} value={sleep.bedtime} onChange={(bedtime) => setSleep((current) => ({ ...current, bedtime }))} />
      <TimeStepper last label={t('wellbeing.wakeTime')} value={sleep.wakeTime} onChange={(wakeTime) => setSleep((current) => ({ ...current, wakeTime }))} />
    </ListCard>
    <Card style={{ gap: 14 }}>
      {extra('windDownMinutes', t('simple.sleep.before'))}
      {extra('morningMinutes', t('simple.sleep.after'))}
    </Card>
    {closed ? <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t('simple.sleep.closedRange', { start: closed.start, end: closed.end })}</Text> : null}

    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
        {DAY_ORDER.map((day) => {
          const on = sleep.weekdays.includes(day);
          return <Pressable key={day} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t(DAY_KEYS[day])} onPress={() => toggleDay(day)}
            style={({ pressed }) => ({ flex: 1, maxWidth: 38, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.card2, opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ color: on ? '#FFFFFF' : c.text2, fontSize: 12, fontWeight: '700' }}>{t(DAY_KEYS[day])}</Text>
          </Pressable>;
        })}
      </View>
    </Card>

    <GroupLabel title={t('simple.sleep.appsTitle')} />
    <ListCard><PlatformPicker value={sleep.apps} onChange={(apps) => setSleep((current) => ({ ...current, apps }))} /></ListCard>
    <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{t('ui.protectFirstNote')}</Text>

    <ListCard>
      <SettingRow last title={t('simple.sleep.notify')} right={<Toggle label={t('simple.sleep.notify')} value={sleep.notify} onChange={(notify) => {
        if (!notify) setSleep((current) => ({ ...current, notify: false }));
        else void requestWellbeingReminders().then((granted) => setSleep((current) => ({ ...current, notify: granted })));
      }} />} />
    </ListCard>
  </Screen>;
}

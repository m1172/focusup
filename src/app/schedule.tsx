import { Text } from '../components/Typography';
import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, KeyboardAvoidingView, Modal, Pressable, TextInput, View } from 'react-native';
import { Icon, type IconName } from '../components/Icon';
import { useTranslation } from 'react-i18next';
import { ActionButton, Card, CircleButton, EmptyState, GroupLabel, IconTile, ListCard, Screen, SettingRow, Toggle, TopBar, type TileTone } from '../components/ui';
import { useAppStore } from '../store/appStore';
import { useAppTheme } from '../theme';
import type { FocusSchedule, SocialAppId } from '../types/app';
import { useSubscription } from '../hooks/useSubscription';
import { canUseFeature } from '../services/subscription/subscriptionService';
import { isFilterAdjustable } from '../services/blockers/effective';
import { AppIcon } from '../components/AppIcon';
import { PlatformPicker } from '../components/PlatformPicker';
import { TimeStepper } from '../components/TimeStepper';
import { appCatalog } from '../features/apps/catalog';
import { activeRoutines } from '../services/protection/engine';
import { parseClock } from '../services/schedules/time';
import { requestWellbeingReminders } from '../services/notifications/reminderPreference';

const days = ['sun','mon','tue','wed','thu','fri','sat'];
const presets = ['work','sleep','study'];
const validTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Text keys for filter names that aren't their own translation key. */
/** Not offered per routine: sponsored filters (experimental) and Stories/messages-only (app-wide modes). */
const ROUTINE_HIDDEN_FILTERS = ['sponsoredPosts', 'sponsoredContent', 'stories', 'messagesOnly'];
const ROUTINE_FILTER_LABELS: Record<string, string> = { homeFeed: 'wellbeing.feed', forYou: 'ui.forYou', following: 'ui.following' };

export default function ScheduleScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const isPro = useSubscription().isPro;
  // Hard Mode is Pro; without it a routine is always the standard level.
  const strictAvailable = canUseFeature(isPro, 'strictMode');
  const schedules = useAppStore((state) => state.schedules);
  const saveSchedule = useAppStore((state) => state.saveSchedule);
  const remove = useAppStore((state) => state.deleteSchedule);
  const toggleSchedule = useAppStore((state) => state.setScheduleEnabled);
  const [editing, setEditing] = useState<FocusSchedule | null>(null);
  const [name, setName] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [weekdays, setWeekdays] = useState<number[]>([1,2,3,4,5]);
  const [appIds, setAppIds] = useState<SocialAppId[]>(['instagram','youtube','tiktok']);
  const [allowedApps, setAllowedApps] = useState<SocialAppId[]>([]);
  const [routineStrict, setRoutineStrict] = useState(false);
  const [notify, setNotify] = useState(false);
  const [routineFilters, setRoutineFilters] = useState<FocusSchedule['filters']>({});
  const [advanced, setAdvanced] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const presetName = (value: string) => presets.includes(value) ? t(value) : value;
  const openEditor = (item?: FocusSchedule, confirmed = false) => {
    if (!confirmed && item?.strict && activeRoutines([item]).length) { Alert.alert(t('wellbeing.pauseRoutine'), t('wellbeing.pauseRoutineDetail'), [{ text: t('cancel'), style: 'cancel' }, { text: t('continue'), onPress: () => openEditor(item, true) }]); return; }
    setEditing(item ?? null); setName(item ? presetName(item.name) : ''); setStart(item?.start ?? '09:00'); setEnd(item?.end ?? '10:00');
    setWeekdays(item?.weekdays ?? [1,2,3,4,5]); setAppIds(item?.apps ?? ['instagram','youtube','tiktok']);
    setAllowedApps(item?.allowedApps ?? []); setRoutineStrict(item?.strict ?? false); setNotify(item?.notify ?? false); setRoutineFilters(item?.filters ?? {});
    setAdvanced(false); setEditorOpen(true);
  };
  const toggleValue = <T,>(values: T[], value: T, set: (next: T[]) => void) => set(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  const timeFields: { label: string; value: string; onChangeText: (value: string) => void }[] = [
    { label: t('startTime'), value: start, onChangeText: setStart },
    { label: t('endTime'), value: end, onChangeText: setEnd },
  ];
  const save = () => {
    if (!canUseFeature(isPro, 'schedules')) { setEditorOpen(false); router.push({ pathname: '/pro', params: { source: 'schedules' } }); return; }
    if (!name.trim() || !validTime(start) || !validTime(end) || start === end || weekdays.length === 0 || appIds.length === 0) { Alert.alert(t('schedules'), t('validationSchedule')); return; }
    if (!editing && schedules.length >= 15) { Alert.alert(t('schedules'), t('wellbeing.routineLimit')); return; }
    if ((parseClock(end) - parseClock(start) + 1440) % 1440 < 15) { Alert.alert(t('schedules'), t('wellbeing.nativeMinimum')); return; }
    saveSchedule({ allowedApps, strict: routineStrict && strictAvailable, notify, filters: Object.fromEntries(appIds.map((id) => [id, routineFilters?.[id] ?? { ...useAppStore.getState().apps[id].filters }])), id: editing?.id ?? `schedule-${Date.now()}`, name: name.trim(), start, end, weekdays: [...weekdays].sort(), apps: appIds, enabled: editing?.enabled ?? true });
    setEditorOpen(false); setEditing(null);
  };
  const scheduleTile = (item: FocusSchedule): { icon: IconName; tone: TileTone } => {
    const value = item.name.toLowerCase();
    if (value.includes('ish') || value.includes('work')) return { icon: 'briefcase', tone: 'blue' };
    if (value.includes('uyqu') || value.includes('sleep')) return { icon: 'moon', tone: 'accent' };
    if (value.includes('o‘qish') || value.includes('study')) return { icon: 'book', tone: 'mint' };
    return { icon: 'clock', tone: 'accent' };
  };
  const letters = t('ui.weekdayLetters', { returnObjects: true }) as string[];
  const onToggle = (schedule: FocusSchedule, value: boolean) => {
    if (!canUseFeature(isPro, 'schedules')) { router.push({ pathname: '/pro', params: { source: 'schedules' } }); return; }
    if (!value && schedule.strict && activeRoutines([schedule]).length) {
      Alert.alert(t('wellbeing.pauseRoutine'), t('wellbeing.pauseRoutineDetail'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('continue'), onPress: () => toggleSchedule(schedule.id, value) },
      ]);
    } else {
      toggleSchedule(schedule.id, value);
    }
  };
  const confirmDelete = (schedule: FocusSchedule) => Alert.alert(t('delete'), presetName(schedule.name), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('delete'), style: 'destructive', onPress: () => { remove(schedule.id); setEditorOpen(false); setEditing(null); } },
  ]);

  return (
    <Screen>
      <TopBar title={t('ui.scheduleTitle')} right={<CircleButton label={t('ui.addSchedule')} icon="plus" onPress={() => openEditor()} />} />

      {schedules.length === 0 ? <Card style={{ gap: 4 }}><EmptyState icon="clock" title={t('ui.noSchedules')} /><ActionButton compact title={t('ui.newSchedule')} onPress={() => openEditor()} /></Card> : null}
      <View style={{ gap: 12 }}>
        {schedules.map((schedule) => {
          const tile = scheduleTile(schedule);
          const label = presetName(schedule.name);
          return <Pressable key={schedule.id} accessibilityRole="button" accessibilityLabel={`${label}, ${schedule.start} – ${schedule.end}`} onPress={() => openEditor(schedule)} onLongPress={!schedule.id.startsWith('starter-') ? () => confirmDelete(schedule) : undefined} style={({ pressed }) => ({ padding: 14, gap: 10, borderRadius: 18, backgroundColor: c.card, boxShadow: c.sh, opacity: pressed ? 0.85 : 1 })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconTile name={tile.icon} tone={tile.tone} size={36} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600' }}>{label}</Text>
                <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{schedule.start} – {schedule.end}</Text>
              </View>
              <Toggle label={`${label} ${t('schedules')}`} value={schedule.enabled} onChange={(value) => onToggle(schedule, value)} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6, flexShrink: 1 }}>{schedule.apps.map((appId) => <AppIcon key={appId} appId={appId} size={22} />)}</View>
              {schedule.weekdays.length === 7
                ? <Text style={{ color: c.text2, fontSize: 12, fontWeight: '600' }}>{t('ui.everyDay')}</Text>
                : <View style={{ flexDirection: 'row', gap: 3 }}>{[1, 2, 3, 4, 5, 6, 0].map((day, index) => {
                  const on = schedule.weekdays.includes(day);
                  return <View key={day} accessibilityLabel={t(days[day])} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: on ? c.soft : c.card2, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: on ? c.ink : c.text3, fontSize: 11, fontWeight: '700' }}>{letters[index]}</Text></View>;
                })}</View>}
            </View>
          </Pressable>;
        })}
      </View>

    <Modal visible={editorOpen} animationType="slide" onRequestClose={() => { setEditorOpen(false); setEditing(null); }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}><Screen footer={<ActionButton title={t('saveSchedule')} onPress={save} />}>
        <TopBar title={editing ? t('editSchedule') : t('design.newRoutine')} onBack={() => { setEditorOpen(false); setEditing(null); }} />
        <TextInput accessibilityLabel={t('design.routineName')} value={name} onChangeText={setName} placeholder={t('design.routineName')} placeholderTextColor={c.faint} style={{ color: c.text, fontSize: 15, fontFamily: 'Manrope-600', backgroundColor: c.card, borderRadius: 16, paddingHorizontal: 14, height: 48, boxShadow: c.sh }} />
        <ListCard>{timeFields.map((field, index) => <TimeStepper key={field.label} last={index === timeFields.length - 1} label={field.label} value={field.value} onChange={field.onChangeText} />)}</ListCard>
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>{[1, 2, 3, 4, 5, 6, 0].map((index) => <Pressable key={index} accessibilityRole="checkbox" accessibilityState={{ checked: weekdays.includes(index) }} accessibilityLabel={t(days[index])} onPress={() => toggleValue(weekdays, index, setWeekdays)} style={{ flex: 1, maxWidth: 38, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: weekdays.includes(index) ? c.accent : c.card2 }}><Text style={{ color: weekdays.includes(index) ? '#FFFFFF' : c.text2, fontSize: 12, fontWeight: '700' }}>{t(days[index])}</Text></Pressable>)}</Card>
        <GroupLabel title={t('simple.sleep.appsTitle')} />
        <ListCard><PlatformPicker value={appIds} onChange={setAppIds} /></ListCard>
        {routineStrict && strictAvailable ? null : <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{t('ui.protectFirstNote')}</Text>}
        {/* Without Hard Mode there is no protection level to pick, so this is just "More options". */}
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: advanced }} onPress={() => setAdvanced(!advanced)}><Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 8 }}><IconTile name={strictAvailable ? 'shieldCheck' : 'sliders'} /><Text style={{ flex: 1, color: c.text, fontSize: 15, fontWeight: '600' }}>{strictAvailable ? t(routineStrict ? 'strict' : 'design.standardProtection') : t('features.moreOptions')}</Text><View style={{ transform: [{ rotate: advanced ? '-90deg' : '90deg' }] }}><Icon name="chevron" size={16} color={c.text3} strokeWidth={2.2} /></View></Card></Pressable>
        {advanced ? <View style={{ gap: 12 }}>
        <ListCard>
          {strictAvailable ? <SettingRow title={t('wellbeing.routineStrict')} right={<Toggle label={t('wellbeing.routineStrict')} value={routineStrict} onChange={setRoutineStrict} />} /> : null}
          <SettingRow last title={t('wellbeing.routineNotify')} right={<Toggle label={t('wellbeing.routineNotify')} value={notify} onChange={(enabled) => { if (!enabled) setNotify(false); else void requestWellbeingReminders().then(setNotify); }} />} />
        </ListCard>
        {/* "Allowed apps" (exceptions inside a category) only matters with Hard Mode's category blocking. */}
        {strictAvailable ? <><GroupLabel title={t('wellbeing.allowedApps')} /><ListCard><PlatformPicker value={allowedApps} onChange={setAllowedApps} /></ListCard></> : null}
        {appIds.filter((id) => appCatalog[id].supported).map((id) => {
          const keys = appCatalog[id].filters.filter((key) => !ROUTINE_HIDDEN_FILTERS.includes(key) && isFilterAdjustable(id, key, isPro));
          if (!keys.length) return null;
          return <View key={id} style={{ gap: 6 }}>
            <GroupLabel title={`${appCatalog[id].name} · ${t('features.hideDuring')}`} />
            <ListCard>
              {keys.map((key, index) => <SettingRow key={key} last={index === keys.length - 1} title={t(ROUTINE_FILTER_LABELS[key] ?? key)} right={<Toggle label={t(ROUTINE_FILTER_LABELS[key] ?? key)} value={routineFilters?.[id]?.[key] ?? useAppStore.getState().apps[id].filters[key] ?? false} onChange={(value) => setRoutineFilters((current) => ({ ...current, [id]: { ...(current?.[id] ?? useAppStore.getState().apps[id].filters), [key]: value } }))} />} />)}
            </ListCard>
          </View>;
        })}
        </View> : null}
        {editing && !editing.id.startsWith('starter-') ? <ActionButton variant="destructive" title={t('delete')} onPress={() => confirmDelete(editing)} /> : null}
      </Screen></KeyboardAvoidingView>
    </Modal>
  </Screen>
  );
}

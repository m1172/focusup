import { Text } from '../components/Typography';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '../components/Icon';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { ActionButton, Card, HeroCard, ListCard, Note, RadioDot, Screen, Sheet, SheetActions, TopBar } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { appCatalog } from '../features/apps/catalog';
import { useAppStore, supportedAppIds } from '../store/appStore';
import { useAppTheme } from '../theme';
import { useSubscription } from '../hooks/useSubscription';
import { useStrictMode } from '../hooks/useStrictMode';
import { canUseFeature } from '../services/subscription/subscriptionService';
import { endStrictModeEarly, startStrictMode } from '../services/strict-mode/strictModeController';
import { HARD_MODE_OPEN_MINUTES, isOpenEndedSession } from '../services/strict-mode/types';
import { TurnOffSheet } from '../features/protection/FrictionControls';
import type { SocialAppId } from '../types/app';
import { useWellbeingStore } from '../store/wellbeingStore';

const durations = [30, 60, 120] as const;
const durationLabel: Record<number, string> = { 30: 'thirtyMin', 60: 'oneHour', 120: 'twoHours', 240: 'fourHours' };
const pad = (n: number) => String(n).padStart(2, '0');

export default function StrictModeScreen() {
  const { t, i18n } = useTranslation();
  const c = useAppTheme();
  const isPro = useSubscription().isPro;
  const nativeApps = useWellbeingStore((state) => state.nativeApps);
  const availableApps = [...new Set([...supportedAppIds, ...nativeApps])];
  const { session, now, remainingMs, active } = useStrictMode();
  const [appsOpen, setAppsOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('90');
  const [selectedDuration, setSelectedDuration] = useState<number>(60);
  const [selectedApps, setSelectedApps] = useState<SocialAppId[]>(() => supportedAppIds.filter((id) => useAppStore.getState().apps[id].enabled));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [emergencyStartedAt, setEmergencyStartedAt] = useState<number | null>(null);
  const [turnOffOpen, setTurnOffOpen] = useState(false);
  // Without any added app there is nothing to lock: say so and lead to Protect instead of showing a dead button.
  const nothingToLock = !selectedApps.length && !nativeApps.length;
  const openEnded = isOpenEndedSession(session);
  const emergencyRemaining = emergencyStartedAt ? Math.max(0, 30 - Math.floor((now - emergencyStartedAt) / 1000)) : 0;
  const startsAtLabel = session?.endsAt ? new Date(session.endsAt).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }) : '';
  const protectedApps = session ? (session.protectedPlatforms ?? session.appIds) : selectedApps;
  const durationText = useMemo(() => {
    const total = Math.floor(remainingMs / 1000);
    return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  }, [remainingMs]);

  const toggleApp = (id: SocialAppId) => {
    if (!availableApps.includes(id) || active) return;
    setSelectedApps((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };
  const askStart = () => {
    if (!canUseFeature(isPro, 'strictMode')) { router.push({ pathname: '/pro', params: { source: 'strict_mode' } }); return; }
    if (!selectedApps.length) { Alert.alert(t('strict'), t('strictSelectOne')); return; }
    if (selectedDuration !== HARD_MODE_OPEN_MINUTES && (!Number.isInteger(selectedDuration) || selectedDuration < 1 || selectedDuration > 1440)) { Alert.alert(t('strict'), t('wellbeing.invalid')); return; }
    if (Platform.OS === 'ios' && selectedDuration < 15 && selectedApps.some((id) => nativeApps.includes(id))) { Alert.alert(t('strict'), t('wellbeing.nativeMinimum')); return; }
    setConfirmOpen(true);
  };
  const confirmStart = () => {
    setConfirmOpen(false);
    void startStrictMode({ durationMinutes: selectedDuration, protectedPlatforms: selectedApps }).then(() => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }).catch(() => {
      Alert.alert(t('strict'), t('strictStartFailed'));
    });
  };
  const durationName = (minutes: number) => minutes === HARD_MODE_OPEN_MINUTES ? t('ui.hardModeUntilOff') : durationLabel[minutes] ? t(durationLabel[minutes]) : t('wellbeing.minutes', { count: minutes });
  const isCustom = !(durations as readonly number[]).includes(selectedDuration) && selectedDuration !== HARD_MODE_OPEN_MINUTES;
  const options = [
    ...[...durations, HARD_MODE_OPEN_MINUTES].map((id) => ({ id: id as number, label: durationName(id) })),
    { id: -1, label: isCustom ? `${t('ui.custom')} · ${durationName(selectedDuration)}` : t('ui.custom') },
  ];
  const beginEmergency = () => Alert.alert(t('strictEmergency'), t('strictEmergencyDescription'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('strictEmergencyWait'), onPress: () => setEmergencyStartedAt(Date.now()) },
  ]);
  const finishEmergency = () => Alert.alert(t('strictEmergency'), t('strictEmergencyConfirm'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('strictEmergency'), style: 'destructive', onPress: () => { setEmergencyStartedAt(null); void endStrictModeEarly(); } },
  ]);

  return (
    <Screen footer={!active ? nothingToLock ? <ActionButton title={t('ui.openProtect')} onPress={() => { router.dismissTo('/(tabs)/focus'); }} /> : <ActionButton title={t('strictStart')} icon={<Icon name="lock" size={18} color="#FFFFFF" strokeWidth={2} />} onPress={askStart} disabled={!selectedApps.length} /> : undefined}>
      <TopBar title={t('ui.hardMode')} />

      {active && session ? (
        <View style={{ gap: 14 }}>
          <HeroCard style={{ gap: 8 }}>
            {openEnded ? null : <Text style={{ color: c.onHero, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{t('ui.strictRemaining')}</Text>}
            {openEnded ? <Text style={{ color: '#FFFFFF', fontSize: 18, lineHeight: 24, fontWeight: '700' }}>{t('ui.hardModeOpen')}</Text> : <>
              <Text accessibilityRole="timer" accessibilityLabel={t('strictCountdown', { time: durationText })} style={{ color: '#FFFFFF', fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.7, fontVariant: ['tabular-nums'] }}>{durationText}</Text>
              <Text style={{ color: c.onHero, fontSize: 12, fontWeight: '500' }}>{t('strictEndsAt', { time: startsAtLabel })}</Text>
            </>}
            <View accessible accessibilityLabel={`${t('strictProtectedApps')}: ${protectedApps.map((id) => appCatalog[id].name).join(', ')}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>{protectedApps.map((id) => <AppIcon key={id} appId={id} size={26} />)}</View>
          </HeroCard>
          <Note tone="accent" icon="clock">{t(openEnded ? 'ui.strictLockNoteOpen' : 'ui.strictLockNote')}</Note>
          {openEnded ? (
            <ActionButton secondary title={t('ui.hardModeTurnOff')} onPress={() => setTurnOffOpen(true)} />
          ) : emergencyStartedAt ? (
            <Card style={{ gap: 10 }}>
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{t('strictEmergencyWait')}</Text>
              <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t('strictEmergencyCountdown', { seconds: emergencyRemaining })}</Text>
              {emergencyRemaining === 0 ? <ActionButton title={t('strictEmergency')} variant="destructive" onPress={finishEmergency} /> : null}
            </Card>
          ) : (
            <Pressable accessibilityRole="button" onPress={beginEmergency} style={{ alignSelf: 'center', padding: 10 }}>
              <Text style={{ color: c.text2, fontSize: 12, fontWeight: '500' }}>{t('strictEmergency')}</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <>
          {nothingToLock ? <Note tone="amber" icon="info">{t('ui.addAppFirst')}</Note> : <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t(selectedDuration === HARD_MODE_OPEN_MINUTES ? 'ui.strictLockNoteOpen' : 'ui.strictLockNote')}</Text>}

          <View accessibilityRole="radiogroup">
            <ListCard>
              {options.map((option, index) => {
                const selected = option.id === -1 ? isCustom : selectedDuration === option.id;
                return <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={option.label}
                  onPress={() => { void Haptics.selectionAsync(); if (option.id === -1) setCustomOpen(true); else setSelectedDuration(option.id); }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={{ flex: 1, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{option.label}</Text>
                  <RadioDot selected={selected} />
                </Pressable>;
              })}
            </ListCard>
          </View>

          {nativeApps.length > 0 ? <View style={{ gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: appsOpen }} onPress={() => setAppsOpen(!appsOpen)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: 16, backgroundColor: c.card, boxShadow: c.sh }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>{selectedApps.map((id) => <AppIcon key={id} appId={id} size={26} />)}</View>
              <Text style={{ flex: 1, color: c.text2, fontSize: 12, fontWeight: '500' }}>{t('strictProtectedApps')}</Text>
              <View style={{ transform: [{ rotate: appsOpen ? '-90deg' : '90deg' }] }}><Icon name="chevron" size={18} color={c.text3} strokeWidth={2.2} /></View>
            </Pressable>
            {appsOpen ? <ListCard>
              {availableApps.map((id, index) => {
                const selected = selectedApps.includes(id);
                return <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={() => toggleApp(id)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line }}>
                  <AppIcon appId={id} size={28} />
                  <Text style={{ flex: 1, color: c.text, fontSize: 15, fontWeight: '600' }}>{appCatalog[id].name}</Text>
                  <RadioDot selected={selected} />
                </Pressable>;
              })}
            </ListCard> : null}
          </View> : null}
        </>
      )}

      <TurnOffSheet target="hard_mode" visible={turnOffOpen} name={t('ui.hardMode')} minutesPerDay={0} onKeep={() => setTurnOffOpen(false)} onTurnOff={() => { setTurnOffOpen(false); void endStrictModeEarly(); }} />

      <Sheet visible={confirmOpen} onClose={() => setConfirmOpen(false)} title={t('ui.strictConfirmTitle')} message={selectedDuration === HARD_MODE_OPEN_MINUTES ? t('ui.strictConfirmBodyOpen') : t('ui.strictConfirmBody', { duration: durationName(selectedDuration) })}>
        <SheetActions cancel={t('ui.strictCancel')} confirm={t('ui.strictConfirm')} onCancel={() => setConfirmOpen(false)} onConfirm={confirmStart} />
      </Sheet>

      <Sheet visible={customOpen} onClose={() => setCustomOpen(false)} title={t('custom')} message={t('durationRange')}>
        <TextInput accessibilityLabel={t('custom')} autoFocus keyboardType="number-pad" value={customMinutes} onChangeText={setCustomMinutes} maxLength={4} style={{ color: c.text, backgroundColor: c.card2, borderRadius: 14, height: 48, paddingHorizontal: 14, fontSize: 16, fontFamily: 'Manrope-700' }} />
        <SheetActions cancel={t('ui.strictCancel')} confirm={t('save')} onCancel={() => setCustomOpen(false)} onConfirm={() => { const value = Number(customMinutes); if (Number.isInteger(value) && value >= 1 && value <= 1440) { setSelectedDuration(value); setCustomOpen(false); } else Alert.alert(t('custom'), t('durationRange')); }} />
      </Sheet>
    </Screen>
  );
}

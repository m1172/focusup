import { useState } from 'react';
import { Alert, Platform, useWindowDimensions, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../components/Typography';
import { AppIcon } from '../components/AppIcon';
import { PlatformPicker } from '../components/PlatformPicker';
import { StepButton } from '../components/Stepper';
import { ActionButton, Card, GroupLabel, HeroCard, ListCard, LoadingScreen, Note, Screen, Segmented, Sheet, StatusDot, Toggle, TopBar } from '../components/ui';
import { useAppTheme } from '../theme';
import { useAppStore } from '../store/appStore';
import { useWellbeingStore } from '../store/wellbeingStore';
import { useSubscriptionStore } from '../store/subscriptionStore';
import { useProtectionStatusStore } from '../store/protectionStatusStore';
import { useFamilyStore } from '../store/familyStore';
import { AVAILABLE_APPS, appCatalog } from '../features/apps/catalog';
import { TimerRing } from '../features/protection/TimerRing';
import { TurnOffSheet } from '../features/protection/FrictionControls';
import { nativeBlockState, setUpNativeAppBlock } from '../features/protection/nativeAppSetup';
import { useProtectionClock } from '../features/protection/useDistractionBlock';
import { changeDistractions, reconcileProtection } from '../services/protection/controller';
import { protectionBridge } from '../services/protection/nativeBridge';
import { isOpenEndedSession } from '../services/strict-mode/types';
import { canUseFeature } from '../services/subscription/subscriptionService';
import { formatDuration } from '../utils/formatDuration';
import type { SocialAppId } from '../types/app';

const MIN_FOCUS = 15, MAX_FOCUS = 120;
type Tab = 'focus' | 'jail';
type Release = { app?: SocialAppId; unlock?: 'wait' | 'phrase'; endsAt?: number };

export default function DistractingAppsScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const locale = useAppStore(state => state.selectedLanguage);
  const strict = useAppStore(state => state.strictSession);
  const focus = useWellbeingStore(state => state.focus);
  const jailed = useWellbeingStore(state => state.jailed);
  const { isPro, isInitialized } = useSubscriptionStore();
  const supervised = useFamilyStore(state => state.role !== 'none');
  const status = useProtectionStatusStore(state => state.status);
  const checked = useProtectionStatusStore(state => state.checked);
  const [chosen, setChosen] = useState<SocialAppId[]>(() => focus?.platforms ?? AVAILABLE_APPS.filter(id => useAppStore.getState().apps[id].enabled));
  const [duration, setDuration] = useState(25);
  const [busy, setBusy] = useState(false);
  // On a short phone all three apps should show under the dial.
  const short = useWindowDimensions().height < 740;
  const [tab, setTab] = useState<Tab>(() => !focus && jailed.length ? 'jail' : 'focus');
  const [release, setRelease] = useState<Release | null>(null);
  const now = useProtectionClock(Math.max(focus?.endsAt ?? 0, release?.endsAt ?? 0));
  const active = focus && focus.endsAt > now ? focus : null;
  const seconds = active ? Math.max(0, Math.ceil((active.endsAt - now) / 1000)) : 0;
  const displayTime = [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
  const hasBlock = Boolean(active || jailed.length);
  const needsRepair = hasBlock && checked && (!status.supportsDistractions ||
    [...(active?.platforms ?? []), ...jailed].some(id => nativeBlockState(status, id) !== 'active'));

  if (!isInitialized) return <LoadingScreen />;
  if (supervised) return <Redirect href="/(tabs)/statistics" />;
  if (!hasBlock && !canUseFeature(isPro, 'distractingApps')) return <Redirect href={{ pathname: '/pro', params: { source: 'distracting_apps' } }} />;

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await action(); }
    catch { Alert.alert(t('limits.distracting'), t('limits.nativeError')); }
    finally { setBusy(false); }
  };
  const prepare = async (ids: SocialAppId[]) => {
    if (!(await protectionBridge.getStatus()).supportsDistractions) throw new Error('unsupported');
    for (const id of ids) {
      const state = await setUpNativeAppBlock(id, appCatalog[id].name);
      // Say why nothing happened: this phone can't block apps, or Screen Time access was refused. Android goes on in system settings.
      if (state === 'unsupported' || (state === 'needsPermission' && Platform.OS === 'ios')) throw new Error(state);
      if (state !== 'active') return false;
    }
    return true;
  };
  const start = () => void run(async () => {
    if (!await prepare(chosen)) return;
    const startedAt = Date.now();
    await changeDistractions({ focus: { platforms: chosen, startedAt, endsAt: startedAt + duration * 60_000 } });
  });
  const putInJail = (id: SocialAppId) => void run(async () => {
    if (await prepare([id])) await changeDistractions({ jailed: [...useWellbeingStore.getState().jailed, id] });
  });
  const askRelease = (app?: SocialAppId) => {
    const platforms = app ? [app] : active?.platforms ?? [];
    const hard = strict && strict.endsAt > Date.now() && isPro &&
      platforms.some(id => (strict.protectedPlatforms ?? strict.appIds).includes(id));
    setRelease({ app, unlock: hard ? (isOpenEndedSession(strict) ? 'phrase' : 'wait') : undefined, endsAt: hard ? Date.now() + 30_000 : undefined });
  };
  const finishRelease = () => {
    if (!release) return;
    const id = release.app;
    setRelease(null);
    void run(async () => {
      await changeDistractions(id ? { jailed: useWellbeingStore.getState().jailed.filter(app => app !== id) } : { focus: null });
    });
  };
  const releaseTitle = release?.app ? t('limits.releaseApp', { name: appCatalog[release.app].name }) : t('limits.endFocus');
  const wait = release?.unlock === 'wait' ? Math.max(0, Math.ceil(((release.endsAt ?? 0) - now) / 1000)) : 0;
  const endsAt = active ? new Date(active.endsAt).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }) : '';

  return <Screen footer={tab === 'jail' ? undefined : <ActionButton title={t(active ? 'limits.endFocus' : 'limits.startFocus')}
    variant={active ? 'secondary' : 'primary'} disabled={busy || (!active && (!chosen.length || !isPro))}
    onPress={active ? () => askRelease() : start} />}>
    <TopBar title={t('limits.distracting')} />
    {needsRepair ? <View style={{ gap: 10 }}>
      <Note icon="info" tone="amber">{t('limits.nativeError')}</Note>
      <ActionButton compact secondary title={t('limits.repair')} disabled={busy} onPress={() => void run(async () => {
        if (await prepare([...new Set([...(active?.platforms ?? []), ...jailed])])) await reconcileProtection(true);
      })} />
    </View> : null}
    <Segmented<Tab> height={40} value={tab} onChange={setTab} options={[{ value: 'focus', label: t('limits.focus') }, { value: 'jail', label: t('limits.jail') }]} />
    <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t(tab === 'focus' ? 'limits.focusHint' : 'limits.jailHint')}</Text>

    {tab === 'focus' ? active ? <HeroCard style={{ alignItems: 'center', gap: 16, paddingVertical: 24 }}>
      <TimerRing onHero share={(active.endsAt - now) / (active.endsAt - active.startedAt)}>
        <Text accessibilityRole="timer" style={{ color: '#FFFFFF', fontSize: 36, lineHeight: 44, fontWeight: '700', letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{displayTime}</Text>
        <Text style={{ color: c.onHero, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{t('strictEndsAt', { time: endsAt })}</Text>
      </TimerRing>
      <View accessible accessibilityLabel={active.platforms.map(id => appCatalog[id].name).join(', ')} style={{ flexDirection: 'row', gap: 8 }}>
        {active.platforms.map(id => <AppIcon key={id} appId={id} size={30} />)}
      </View>
    </HeroCard> : <>
      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: short ? 14 : 24 }}>
        <StepButton size={44} direction={-1} label={t('limits.less', { name: t('limits.focus') })} disabled={duration <= MIN_FOCUS} onStep={() => setDuration(minutes => Math.max(MIN_FOCUS, minutes - 5))} />
        <TimerRing size={short ? 128 : 168} share={duration / MAX_FOCUS}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ maxWidth: short ? 96 : 132, color: c.text, fontSize: short ? 24 : 30, lineHeight: short ? 32 : 38, fontWeight: '700', letterSpacing: -0.6, fontVariant: ['tabular-nums'] }}>{formatDuration(duration, locale)}</Text>
        </TimerRing>
        <StepButton size={44} direction={1} label={t('limits.more', { name: t('limits.focus') })} disabled={duration >= MAX_FOCUS} onStep={() => setDuration(minutes => Math.min(MAX_FOCUS, minutes + 5))} />
      </Card>
      <GroupLabel title={t('simple.sleep.appsTitle')} />
      <ListCard><PlatformPicker value={chosen} onChange={setChosen} /></ListCard>
    </> : <ListCard>
      {AVAILABLE_APPS.map((id, index) => {
        const on = jailed.includes(id);
        return <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line }}>
          <AppIcon appId={id} size={40} />
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600' }}>{appCatalog[id].name}</Text>
            {on && !needsRepair ? <StatusDot on label={t('ui.realAppBlocked')} /> : null}
          </View>
          <Toggle label={appCatalog[id].name} value={on} disabled={!on && !isPro} onChange={next => next ? putInJail(id) : askRelease(id)} />
        </View>;
      })}
    </ListCard>}

    <Sheet visible={Boolean(release && release.unlock !== 'phrase')} onClose={() => setRelease(null)} title={releaseTitle}
      message={wait ? t('strictEmergencyCountdown', { seconds: wait }) : t('limits.confirmRelease')}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <ActionButton compact secondary style={{ flex: 1 }} title={t('cancel')} onPress={() => setRelease(null)} />
        <ActionButton compact variant="destructive" style={{ flex: 1 }} title={t(release?.app ? 'limits.release' : 'limits.endFocus')} disabled={wait > 0} onPress={finishRelease} />
      </View>
    </Sheet>
    {release?.unlock === 'phrase' ? <TurnOffSheet target="hard_mode" visible name={releaseTitle} minutesPerDay={0}
      onKeep={() => setRelease(null)} onTurnOff={finishRelease} /> : null}
  </Screen>;
}

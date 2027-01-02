import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../components/Typography';
import { AppIcon } from '../components/AppIcon';
import { ActionButton, Card, ListCard, LoadingScreen, Note, Screen, SettingRow, Sheet, TopBar } from '../components/ui';
import { useAppTheme } from '../theme';
import { useAppStore } from '../store/appStore';
import { useWellbeingStore } from '../store/wellbeingStore';
import { useSubscriptionStore } from '../store/subscriptionStore';
import { useProtectionStatusStore } from '../store/protectionStatusStore';
import { useFamilyStore } from '../store/familyStore';
import { AVAILABLE_APPS, appCatalog } from '../features/apps/catalog';
import { LimitButton } from '../features/protection/LimitButton';
import { TurnOffSheet } from '../features/protection/FrictionControls';
import { nativeBlockState, setUpNativeAppBlock } from '../features/protection/nativeAppSetup';
import { useProtectionClock } from '../features/protection/useDistractionBlock';
import { changeDistractions, reconcileProtection } from '../services/protection/controller';
import { protectionBridge } from '../services/protection/nativeBridge';
import { isOpenEndedSession } from '../services/strict-mode/types';
import { canUseFeature } from '../services/subscription/subscriptionService';
import { formatDuration } from '../utils/formatDuration';
import type { SocialAppId } from '../types/app';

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
  const [chosen, setChosen] = useState<SocialAppId[]>(() => focus?.platforms ?? []);
  const [duration, setDuration] = useState(25);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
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
  const focusIds = active?.platforms ?? chosen;
  const releaseTitle = t(release?.app ? 'limits.release' : 'limits.endFocus');
  const wait = release?.unlock === 'wait' ? Math.max(0, Math.ceil(((release.endsAt ?? 0) - now) / 1000)) : 0;

  return <Screen footer={<ActionButton title={t(active ? 'limits.endFocus' : 'limits.startFocus')}
    variant={active ? 'secondary' : 'primary'} disabled={busy || (!active && (!chosen.length || !isPro))}
    onPress={active ? () => askRelease() : start} />}>
    <TopBar title={t('limits.distracting')} right={<LimitButton label={t('limits.info')} glyph="?" onPress={() => setHelp(true)} />} />
    {needsRepair ? <Note icon="lock" tone="amber">{t('limits.nativeError')}</Note> : null}
    {needsRepair ? <ActionButton title={t('limits.repair')} secondary disabled={busy} onPress={() => void run(async () => {
      if (await prepare([...new Set([...(active?.platforms ?? []), ...jailed])])) await reconcileProtection(true);
    })} /> : null}
    <Card style={{ alignItems: 'center', gap: 12 }}>
      <Text style={{ color: c.text2, fontWeight: '700' }}>{t('limits.focus')}</Text>
      <View style={{ width: 138, height: 138, borderRadius: 69, borderWidth: 7, borderColor: c.accent, justifyContent: 'center', alignItems: 'center' }}>
        <Text accessibilityRole={active ? 'timer' : undefined} style={{ color: c.text, fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
          {active ? displayTime : formatDuration(duration, locale)}
        </Text>
      </View>
      {!active ? <View style={{ flexDirection: 'row', gap: 10 }}>
        <LimitButton label={t('limits.less', { name: t('limits.focus') })} glyph="−" disabled={duration <= 15} onPress={() => setDuration(n => n - 5)} />
        <LimitButton label={t('limits.more', { name: t('limits.focus') })} glyph="+" disabled={duration >= 120} onPress={() => setDuration(n => n + 5)} />
      </View> : null}
    </Card>
    <ListCard>
      {AVAILABLE_APPS.map((id, index) => <SettingRow key={id} title={appCatalog[id].name} icon={<AppIcon appId={id} size={32} />}
        last={index === AVAILABLE_APPS.length - 1} chevron={false}
        right={<LimitButton label={t(focusIds.includes(id) ? 'limits.deselect' : 'limits.select', { name: appCatalog[id].name })}
          glyph={focusIds.includes(id) ? '✓' : '+'} disabled={Boolean(active) || busy || !isPro}
          onPress={() => setChosen(ids => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id])} />} />)}
    </ListCard>
    <Card style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>{t('limits.jail')}</Text>
      {AVAILABLE_APPS.map((id, index) => <SettingRow key={id} title={appCatalog[id].name} icon={<AppIcon appId={id} size={32} />}
        last={index === AVAILABLE_APPS.length - 1} chevron={false}
        right={<LimitButton label={t(jailed.includes(id) ? 'limits.releaseApp' : 'limits.jailApp', { name: appCatalog[id].name })}
          glyph={jailed.includes(id) ? t('limits.release') : t('limits.block')} disabled={busy || (!jailed.includes(id) && !isPro)}
          onPress={() => jailed.includes(id) ? askRelease(id) : putInJail(id)} />} />)}
    </Card>
    <Sheet visible={help} onClose={() => setHelp(false)} title={t('limits.info')} message={t('limits.infoBody')}>
      <ActionButton title={t('limits.done')} onPress={() => setHelp(false)} />
    </Sheet>
    <Sheet visible={Boolean(release && release.unlock !== 'phrase')} onClose={() => setRelease(null)} title={releaseTitle}
      message={wait ? t('strictEmergencyCountdown', { seconds: wait }) : t('limits.confirmRelease')}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <ActionButton compact secondary style={{ flex: 1 }} title={t('cancel')} onPress={() => setRelease(null)} />
        <ActionButton compact variant="destructive" style={{ flex: 1 }} title={releaseTitle} disabled={wait > 0} onPress={finishRelease} />
      </View>
    </Sheet>
    {release?.unlock === 'phrase' ? <TurnOffSheet target="hard_mode" visible name={releaseTitle} minutesPerDay={0}
      onKeep={() => setRelease(null)} onTurnOff={finishRelease} /> : null}
  </Screen>;
}

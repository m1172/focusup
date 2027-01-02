import { blockReason } from '../services/protection/limits';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../components/Typography';
import { AppIcon } from '../components/AppIcon';
import { ActionButton, Heading, Note, Screen } from '../components/ui';
import { useAppTheme } from '../theme';
import { useWellbeingStore } from '../store/wellbeingStore';
import { useAppStore } from '../store/appStore';
import { useSubscriptionStore } from '../store/subscriptionStore';
import { startTemporaryAccess } from '../services/protection/controller';
import { BREAK_MINUTES, breaksLeft, shortVideoBlockedApps } from '../services/protection/engine';
import { appCatalog } from '../features/apps/catalog';
import type { SocialAppId } from '../types/app';

/** A short break from blocking for one app. In Hard Mode, two a day. */
export default function TemporaryAccessScreen() {
  const { appId: raw } = useLocalSearchParams<{ appId?: string }>();
  const c = useAppTheme(); const { t } = useTranslation();
  const nativeApps = useWellbeingStore((s) => s.nativeApps);
  const breaks = useWellbeingStore((s) => s.breaks);
  const apps = useAppStore((s) => s.apps);
  const strict = useAppStore((s) => s.strictSession);
  const isPro = useSubscriptionStore((s) => s.isPro);
  const [openedAt] = useState(() => Date.now());
  const hardModeApps = strict && strict.endsAt > openedAt ? (strict.protectedPlatforms ?? strict.appIds) : [];
  // Any app OwnMinute blocks can take a break: the short-video apps, extra protected apps and Hard Mode's apps.
  const focus = useWellbeingStore(s => s.focus);
  const jailed = useWellbeingStore(s => s.jailed);
  const choices = [...new Set<SocialAppId>([...shortVideoBlockedApps(apps), ...nativeApps, ...hardModeApps])].filter(id => !blockReason(id, { focus, jailed }));
  const [appId, setAppId] = useState<SocialAppId>(() => raw && choices.includes(raw as SocialAppId) ? raw as SocialAppId : choices[0] ?? 'instagram');
  const [minutes, setMinutes] = useState<number>(BREAK_MINUTES[0]);
  const [busy, setBusy] = useState(false);
  const inHardMode = hardModeApps.includes(appId);
  const left = breaksLeft(breaks, new Date(openedAt));
  const blocked = !choices.includes(appId) || (inHardMode && left === 0);

  const allow = async () => {
    if (busy || blocked) return;
    if (!isPro) { router.back(); router.push({ pathname: '/pro', params: { source: 'breaks' } }); return; }
    setBusy(true);
    try { await startTemporaryAccess(appId, minutes); router.back(); }
    catch (error) {
      const reason = error instanceof Error ? error.message : 'failed';
      const message = reason === 'noBreaksLeft' ? 'ui.noBreaksLeft' : reason === 'strictActive' ? 'strictCannotChange' : reason === 'groupBreakRunning' ? 'together.breakRunning' : `wellbeing.${['nativeUnavailable', 'selectProtectedApp'].includes(reason) ? reason : 'failed'}`;
      Alert.alert(t('ui.takeBreak'), t(message));
    } finally { setBusy(false); }
  };

  return <Screen sheet contentStyle={{ paddingTop: 12 }}>
    <View style={{ width: 36, height: 4, borderRadius: 2, alignSelf: 'center', backgroundColor: c.off }} />
    <Heading title={t('ui.takeBreak')} />
    {choices.length > 1 ? <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>
      {choices.map((id) => {
        const selected = id === appId;
        return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={appCatalog[id].name} onPress={() => setAppId(id)}
          style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 16, backgroundColor: selected ? c.soft : c.card, borderWidth: 1.5, borderColor: selected ? c.accent : 'transparent' }}>
          <AppIcon appId={id} size={30} />
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, fontWeight: '600' }}>{appCatalog[id].name}</Text>
        </Pressable>;
      })}
    </View> : null}
    {choices.length === 0 ? <Note tone="accent" icon="info">{t('ui.addAppFirst')}</Note> : <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>
      {BREAK_MINUTES.map((duration) => {
        const selected = minutes === duration;
        const label = t('wellbeing.minutes', { count: duration });
        return <Pressable key={duration} accessibilityRole="radio" accessibilityState={{ selected, disabled: busy }} accessibilityLabel={label} disabled={busy} onPress={() => setMinutes(duration)}
          style={{ flex: 1, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? c.accent : c.card, boxShadow: selected ? undefined : c.sh }}>
          <Text style={{ color: selected ? '#FFFFFF' : c.text, fontSize: 15, fontWeight: '700' }}>{label}</Text>
        </Pressable>;
      })}
    </View>}
    {inHardMode ? <Text style={{ color: blocked ? c.red : c.muted, fontSize: 12, lineHeight: 17, fontWeight: '600' }}>{left > 0 ? t('ui.breaksLeft', { count: left }) : t('ui.noBreaksLeft')}</Text> : null}
    {choices.length === 0 ? <ActionButton title={t('ui.openProtect')} onPress={() => { router.dismissTo('/(tabs)/focus'); }} />
      : <ActionButton title={t('design.allow')} disabled={busy || blocked} onPress={() => { void allow(); }} />}
    <ActionButton ghost title={t('cancel')} disabled={busy} onPress={() => router.back()} />
  </Screen>;
}

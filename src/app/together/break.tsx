import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { PostHogMaskView } from 'posthog-react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { Text } from '../../components/Typography';
import { ActionButton, Card, ListCard, Note, RadioDot, Screen, TopBar } from '../../components/ui';
import { appCatalog } from '../../features/apps/catalog';
import { PhraseField } from '../../features/protection/PhraseField';
import { phraseMatches } from '../../features/protection/turnOffFriction';
import { breakErrorKey, breakView } from '../../features/together/breakView';
import { confirmLeave } from '../../features/together/confirmLeave';
import { openGroup } from '../../features/together/openGroup';
import { comeBack, inActiveChallenge, protectedApps, takeGroupBreak } from '../../services/together/sync';
import { useAppStore } from '../../store/appStore';
import { useTogetherStore } from '../../store/togetherStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { useAppTheme } from '../../theme';
import type { SocialAppId } from '../../types/app';
import { formatDuration } from '../../utils/formatDuration';

/** A one-day break the group sees, or the break that runs now. Leaving the group is always here too. */
export default function TogetherBreakScreen() {
  const params = useLocalSearchParams<{ app?: string }>();
  const { t } = useTranslation();
  const c = useAppTheme();
  const locale = useAppStore((state) => state.selectedLanguage);
  const localBreak = useTogetherStore((state) => state.localBreak);
  const outbox = useTogetherStore((state) => state.outbox);
  const temporary = useWellbeingStore((state) => state.temporary);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 10_000); return () => clearInterval(timer); }, []);
  const view = breakView({ localBreak, endsAt: temporary && temporary.id === localBreak?.accessId ? temporary.endsAt : null, outbox, now });

  // Read once: leaving the group here closes this screen itself.
  const [allowed] = useState(() => inActiveChallenge() || view.kind === 'running');
  useEffect(() => { if (!allowed) openGroup(); }, [allowed]);
  const [apps] = useState(protectedApps);
  const [picked, setPicked] = useState<SocialAppId | null>(() => apps.find((id) => id === params.app) ?? (apps.length === 1 ? apps[0]! : null));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const phrase = t('together.break.phrase');
  const askApp = apps.length > 1 && !apps.some((id) => id === params.app);
  if (!allowed) return null;

  const take = async () => {
    if (!picked || busy) return;
    setBusy(true);
    try { await takeGroupBreak(picked, phrase); setNow(Date.now()); setText(''); }
    catch (error) { Alert.alert(t('together.break.title'), t(breakErrorKey(error))); }
    finally { setBusy(false); }
  };
  const back = async () => {
    if (busy) return;
    setBusy(true);
    try { await comeBack(); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); if (router.canGoBack()) router.back(); else openGroup(); }
    catch { Alert.alert(t('together.break.title'), t('together.break.backFailed')); }
    finally { setBusy(false); }
  };
  const leave = <ActionButton ghost compact title={t('together.leave.action')} onPress={() => confirmLeave(t, () => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)'); })} />;

  if (view.kind === 'running') return <Screen contentStyle={{ gap: 18 }}>
    <TopBar title={t('together.break.title')} />
    <PostHogMaskView><Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
      <AppIcon appId={view.app} size={56} />
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, lineHeight: 24, fontWeight: '700', textAlign: 'center' }}>{t('together.break.runningTitle', { app: appCatalog[view.app].name })}</Text>
      <Text accessibilityRole="timer" style={{ color: c.ink, fontSize: 22, lineHeight: 28, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{t('together.break.left', { time: formatDuration(Math.ceil(view.msLeft / 60_000), locale) })}</Text>
      <Text style={{ color: c.text2, fontSize: 14, lineHeight: 20, fontWeight: '500', textAlign: 'center' }}>{t('together.break.runningBody')}</Text>
    </Card></PostHogMaskView>
    {view.waitingToSend ? <Note tone="amber" icon="info">{t('together.break.waiting')}</Note> : null}
    <ActionButton title={t('together.break.back')} disabled={busy} onPress={() => { void back(); }} />
    {leave}
  </Screen>;

  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}><Screen contentStyle={{ gap: 18 }}>
    <TopBar title={t('together.break.title')} />
    {apps.length === 0 ? <Note tone="amber" icon="info">{t('together.break.errors.notProtected')}</Note> : <>
      <Text style={{ color: c.text2, fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{t('together.break.body')}</Text>
      {askApp ? <PostHogMaskView style={{ gap: 8 }}>
        <Text style={{ color: c.text2, fontSize: 13, fontWeight: '600' }}>{t('together.break.pickApp')}</Text>
        <ListCard style={{ paddingHorizontal: 16 }}>
          {apps.map((id) => <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: picked === id }} accessibilityLabel={appCatalog[id].name} onPress={() => setPicked(id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
            <AppIcon appId={id} size={32} />
            <Text style={{ flex: 1, color: c.text, fontSize: 15, fontWeight: '600' }}>{appCatalog[id].name}</Text>
            <RadioDot selected={picked === id} />
          </Pressable>)}
        </ListCard>
      </PostHogMaskView> : null}
      <PostHogMaskView><PhraseField phrase={phrase} value={text} onChange={setText} /></PostHogMaskView>
      <ActionButton title={t('together.break.action')} disabled={busy || !picked || !phraseMatches(text, phrase)} onPress={() => { void take(); }} />
    </>}
    {leave}
  </Screen></KeyboardAvoidingView>;
}

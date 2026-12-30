import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { PostHogMaskView } from 'posthog-react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { ActionButton, Card, Note, Screen, TopBar } from '../../components/ui';
import { afterError, NAME_LENGTH, personBody } from '../../features/together/createJoin';
import { Field, GroupSubmit, useMyName } from '../../features/together/form';
import { accountApi } from '../../services/backend/accountSession';
import { BackendError } from '../../services/backend/client';
import { inviteCode, startLabel } from '../../services/together/logic';
import { joinGroup, refreshTogether } from '../../services/together/sync';
import type { TogetherInvite } from '../../services/together/types';
import { useAppStore } from '../../store/appStore';
import { useAppTheme } from '../../theme';

const shown = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

export default function JoinTogetherScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const { t } = useTranslation();
  const c = useAppTheme();
  const locale = useAppStore((state) => state.selectedLanguage);
  const mine = useMyName();
  const [text, setText] = useState(() => { const code = inviteCode(params.code ?? ''); return code ? shown(code) : params.code ?? ''; });
  const code = inviteCode(text);
  const [attempt, setAttempt] = useState(0);
  // The answer belongs to one code; while another one is typed it is not shown.
  const [answer, setAnswer] = useState<{ code: string; invite?: TogetherInvite; error?: string } | null>(null);
  const current = answer && answer.code === code ? answer : null;

  useEffect(() => {
    if (!code) return;
    let mounted = true;
    void accountApi().getTogetherInvite(code).then((invite) => { if (mounted) setAnswer({ code, invite }); }).catch(async (error) => {
      const next = afterError(error instanceof BackendError ? error.code : '');
      if (!mounted) return;
      if ('textKey' in next) { setAnswer({ code, error: next.textKey }); return; }
      await refreshTogether();
      if (mounted) router.replace(next.open);
    });
    return () => { mounted = false; };
  }, [code, attempt]);

  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}><Screen contentStyle={{ gap: 18 }}>
    <TopBar title={t('together.join.title')} />
    <Field label={t('together.join.code')} value={text} placeholder="ABCD-EFGH" autoCapitalize="characters" maxLength={200} style={{ textAlign: 'center', fontSize: 20, letterSpacing: 2, fontFamily: 'Manrope-700' }}
      onChangeText={(value) => { const pasted = inviteCode(value); setText(pasted ? shown(pasted) : value.toUpperCase()); }} />
    {!code ? <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t('together.join.hint')}</Text>
      : !current ? <ActivityIndicator accessibilityLabel={t('cloudAuth.loading')} color={c.accent} />
      : current.error ? <View style={{ gap: 12 }}>
        <Note tone="red" icon="info">{t(current.error)}</Note>
        <ActionButton secondary title={t('together.retry')} onPress={() => { setAnswer(null); setAttempt((value) => value + 1); }} />
      </View> : null}
    {current?.invite ? <>
      <PostHogMaskView><Card style={{ gap: 6 }}>
        <Text style={{ color: c.text, fontSize: 18, lineHeight: 24, fontWeight: '700' }}>{current.invite.name}</Text>
        <Text style={{ color: c.text2, fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{t('together.join.creator', { name: current.invite.creatorName })}</Text>
        <Text style={{ color: c.text2, fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{t('together.join.start', { time: startLabel(current.invite.startsAt, locale) })}</Text>
        <Text style={{ color: c.text2, fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{t('together.joinedOf', { people: current.invite.people, min: current.invite.minPeople })}</Text>
      </Card></PostHogMaskView>
      {mine.asking ? <Field label={t('together.myName')} value={mine.name} maxLength={NAME_LENGTH} autoCapitalize="words" placeholder={t('together.myNamePlaceholder')} onChangeText={mine.setTyped} /> : null}
      <GroupSubmit title={t('together.join.action')} valid={Boolean(mine.name.trim())} onRefusedText={mine.ask}
        send={async () => { await joinGroup({ ...personBody(mine.name, locale, new Date()), code: code! }); mine.save(); }} />
    </> : null}
  </Screen></KeyboardAvoidingView>;
}

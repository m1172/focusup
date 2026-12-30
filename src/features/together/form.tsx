import { useEffect, useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { router } from 'expo-router';
import { PostHogMaskView } from 'posthog-react-native';
import { Trans, useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { ActionButton, Note } from '../../components/ui';
import { accountApi } from '../../services/backend/accountSession';
import { BackendError } from '../../services/backend/client';
import { cachedDisplayName, loadProfile, rememberProfile } from '../../services/backend/profileCache';
import { refreshTogether } from '../../services/together/sync';
import { TOGETHER_RULES_VERSION } from '../../services/together/types';
import { useAccountStore } from '../../store/accountStore';
import { useTogetherStore } from '../../store/togetherStore';
import { useAppTheme } from '../../theme';
import { afterError, nameAnswer, NAME_LENGTH, nextStep } from './createJoin';
import { openGroup } from './openGroup';
import { useProtectedGate } from './useProtectedGate';

/** One labelled text field. Masked: names and codes stay out of session replay. */
export function Field({ label, style, ...input }: TextInputProps & { label: string }) {
  const c = useAppTheme();
  return <View style={{ gap: 8 }}>
    <Text style={{ color: c.text2, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    <PostHogMaskView><TextInput accessibilityLabel={label} placeholderTextColor={c.text3} autoCorrect={false} autoComplete="off" textContentType="none" returnKeyType="done" {...input}
      style={[{ minHeight: 52, borderRadius: 16, paddingHorizontal: 16, backgroundColor: c.card, boxShadow: c.sh, color: c.text, fontSize: 16, fontFamily: 'Manrope-600' }, style]} /></PostHogMaskView>
  </View>;
}

/** The name friends see: the account's name, asked for only when the account has none. */
export function useMyName() {
  const userId = useAccountStore((state) => state.user?.id);
  const [saved, setSaved] = useState<string | null>(() => cachedDisplayName(userId) || null);
  const [typed, setTyped] = useState('');
  const [asking, setAsking] = useState(false);
  const [none, setNone] = useState(false);
  useEffect(() => {
    if (!userId || saved) return;
    let mounted = true;
    void nameAnswer(() => loadProfile(userId)).then((answer) => { if (mounted) { if (answer.name) setSaved(answer.name); else { setNone(answer.none); setAsking(true); } } });
    return () => { mounted = false; };
  }, [userId, saved]);
  return {
    name: (asking ? typed : saved ?? '').slice(0, NAME_LENGTH),
    asking, setTyped,
    /** The group refused the account's name: let the person type another one. */
    ask: () => { setTyped(saved ?? ''); setAsking(true); },
    /** Best effort: the group already has the name. */
    save: () => {
      const name = typed.trim();
      if (asking && none && !saved && userId && name) void accountApi().saveProfile(name).then(() => rememberProfile(userId, name)).catch(() => undefined);
    },
  };
}

function RulesCheck({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={t('together.rules.agreeLabel')} hitSlop={12} onPress={() => onChange(!checked)}
      style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: checked ? c.accent : c.text3, backgroundColor: checked ? c.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {checked ? <Icon name="check" size={16} color="#fff" strokeWidth={3} /> : null}
    </Pressable>
    <Text style={{ flex: 1, color: c.text2, fontSize: 13, lineHeight: 19, fontWeight: '500' }}>
      <Trans i18nKey="together.rules.agree" components={{ rules: <Text accessibilityRole="link" onPress={() => router.push('/together/rules')} style={{ color: c.ink, fontWeight: '700' }} /> }} />
    </Text>
  </View>;
}

/**
 * The end of both forms: what is still missing, the rules the first time, and the one button. `send` does the work;
 * after it the group opens. `stay` keeps the screen open when it has to explain that this person is in another group.
 */
export function GroupSubmit({ title, valid, send, stay, onRefusedText }: { title: string; valid: boolean; send: () => Promise<void>; stay?: () => boolean; onRefusedText?: () => void }) {
  const { t } = useTranslation();
  const gate = useProtectedGate();
  const accepted = useTogetherStore((state) => state.rulesVersion === TOGETHER_RULES_VERSION);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const step = nextStep({ canBlock: gate.canBlock, ready: gate.ready, rulesAccepted: accepted || checked, valid });

  const submit = async () => {
    if (busy || step !== 'go') return;
    setBusy(true); setError(null);
    try {
      await send();
      useTogetherStore.setState({ rulesVersion: TOGETHER_RULES_VERSION });
      openGroup();
    } catch (failure) {
      const code = failure instanceof BackendError ? failure.code : '';
      const next = afterError(code);
      if ('open' in next) { await refreshTogether(); if (!stay?.()) openGroup(); return; }
      setError(next.textKey);
      if (code === 'TOGETHER_TEXT_REFUSED') onRefusedText?.();
    } finally { setBusy(false); }
  };

  if (step === 'cannotBlock') return <Note tone="amber" icon="info">{t('together.cannotBlock')}</Note>;
  if (step === 'protect') return <View style={{ gap: 12 }}>
    <Note tone="accent" icon="shield">{t('together.protectFirst')}</Note>
    <ActionButton title={t('together.protectAction')} arrow onPress={gate.openProtect} />
  </View>;
  return <View style={{ gap: 16 }}>
    {accepted ? null : <RulesCheck checked={checked} onChange={setChecked} />}
    {error ? <Note tone="red" icon="info">{t(error)}</Note> : null}
    <ActionButton title={busy ? t('cloudAuth.loading') : title} arrow disabled={busy || step !== 'go'} onPress={() => { void submit(); }} />
  </View>;
}

import { runSensitive } from '../family/parentData';
import { PRO_ENABLED } from '../../config/release';
import { useAppStore } from '../../store/appStore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { ActionButton, Card, Heading, IconTile, ListCard, Screen, SettingRow, TopBar } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useAppTheme } from '../../theme';
import { useAccountStore } from '../../store/accountStore';
import { accountApi, accountSession, forgetAccountSession, isBackendConfigured, signOutAccount } from '../../services/backend/accountSession';
import { updatePassword } from '../../services/backend/authentication';
import { leaveAuth, AuthField, MIN_PASSWORD_LENGTH } from '../auth/components';
import { accountErrorKey } from './errors';
import { clearFocusUpData } from '../../services/privacy/clearFocusUpData';
import { cachedDisplayName, loadProfile, rememberProfile } from '../../services/backend/profileCache';
import { PostHogMaskView } from 'posthog-react-native';

function useAccountAction() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false), locked = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const run = async (action: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true; setBusy(true);
    try { await action(); }
    catch (error) { const key = accountErrorKey(error); if (key) Alert.alert(t('cloudAuth.title'), t(key)); }
    finally { locked.current = false; if (mounted.current) setBusy(false); }
  };
  return { busy, run };
}
function Body({ children }: { children: string }) { const c = useAppTheme(); return <Text style={{ color: c.text2, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{children}</Text>; }

/** Initials on the brand gradient; a key glyph when there is no name or email yet. */
export function Avatar({ label }: { label: string }) {
  const c = useAppTheme();
  const initials = label.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('');
  return <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundImage: c.grad }}>
    {initials ? <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', letterSpacing: 0.3 }}>{initials}</Text> : <Icon name="key" size={18} color="#FFFFFF" strokeWidth={2} />}
  </View>;
}

export function AccountScreen() {
  const { t } = useTranslation();
  const { user, ready, recoveryRequired } = useAccountStore();
  useEffect(() => { void accountSession.initialize().catch(() => undefined); }, []);
  return <PostHogMaskView style={{ flex: 1 }}><KeyboardAvoidingView style={{ flex: 1 }} behavior="padding"><Screen>
    <TopBar back={!recoveryRequired} title={t('cloudAuth.title')} />
    {!isBackendConfigured() ? <Card><Body>{t('cloudAuth.unavailable')}</Body></Card> : !ready ? <ActivityIndicator accessibilityLabel={t('cloudAuth.loading')} /> : user && recoveryRequired ? <ResetPasswordForm /> : user ? <SignedInAccount key={user.id} userId={user.id} /> : <SignedOutAccount />}
  </Screen></KeyboardAvoidingView></PostHogMaskView>;
}

function SignedOutAccount() {
  const { t } = useTranslation();
  return <Card style={{ gap: 14 }}>
    <Heading size="card" title={t('cloudAuth.signedOutTitle')} subtitle={t('cloudAuth.signedOutBody')} />
    <View style={{ gap: 10 }}>
      <ActionButton title={t('cloudAuth.signIn')} onPress={() => router.push('/auth/sign-in')} />
      <ActionButton secondary title={t('cloudAuth.signUp')} onPress={() => router.push('/auth/sign-up')} />
    </View>
  </Card>;
}

/** Shown after a recovery code was verified: the session is valid only for setting a new password. */
function ResetPasswordForm() {
  const { t } = useTranslation();
  const { busy, run } = useAccountAction();
  const [password, setPassword] = useState(''), [repeat, setRepeat] = useState('');
  const submit = () => {
    if (password.length < MIN_PASSWORD_LENGTH) { Alert.alert(t('cloudAuth.title'), t('cloudAuth.passwordHint')); return; }
    if (password !== repeat) { Alert.alert(t('cloudAuth.title'), t('cloudAuth.passwordMismatch')); return; }
    void run(async () => { await updatePassword(password); setPassword(''); setRepeat(''); Alert.alert(t('cloudAuth.title'), t('cloudAuth.passwordUpdated')); void leaveAuth(!useAppStore.getState().onboardingCompleted); });
  };
  return <Card style={{ gap: 14 }}>
    <Heading size="card" title={t('cloudAuth.resetTitle')} subtitle={t('cloudAuth.passwordHint')} />
    <View style={{ gap: 14 }}>
      <AuthField disabled={busy} label={t('cloudAuth.newPassword')} value={password} onChange={setPassword} kind="password" newPassword />
      <AuthField disabled={busy} label={t('cloudAuth.repeatPassword')} value={repeat} onChange={setRepeat} kind="password" newPassword onSubmit={submit} />
    </View>
    <View style={{ gap: 6 }}>
      <ActionButton title={t(busy ? 'cloudAuth.loading' : 'save')} disabled={busy || !password || !repeat} onPress={submit} />
      <ActionButton ghost disabled={busy} title={t('cloudAuth.signOut')} onPress={() => { void run(async () => { await signOutAccount(); }); }} />
    </View>
  </Card>;
}

function SignedInAccount({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const user = useAccountStore((state) => state.user);
  const { busy, run } = useAccountAction();
  // The saved name shows at once; the server is asked only when this device has no fresh copy.
  const [name, setName] = useState(() => cachedDisplayName(userId)), [loading, setLoading] = useState(() => !cachedDisplayName(userId)), [deleteText, setDeleteText] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const mounted = useRef(true), edited = useRef(false);
  const sameAccount = useCallback(() => mounted.current && accountSession.getState().user?.id === userId, [userId]);
  useEffect(() => {
    mounted.current = true;
    // Settings back up automatically (services/backend/settingsSyncRuntime); this page only edits the profile.
    void loadProfile(userId).then((displayName) => { if (sameAccount() && displayName !== null && !edited.current) setName(displayName); })
      .catch(() => undefined).finally(() => { if (sameAccount()) setLoading(false); });
    return () => { mounted.current = false; };
  }, [sameAccount, userId]);
  const editName = (value: string) => { edited.current = true; setName(value); };
  const confirm = (title: string, body: string, action: () => Promise<void>, destructive = false) => Alert.alert(t(title), t(body), [{ text: t('cancel'), style: 'cancel' }, { text: t(destructive ? 'delete' : 'continue'), style: destructive ? 'destructive' : 'default', onPress: () => { void run(action); } }]);
  const unavailable = busy || loading;
  // The cloud account goes first; then nothing of it stays on this phone (same wipe as "Clear FocusUp data").
  const deleteEverything = async () => {
    const deleted = await runSensitive(async () => { await accountApi().deleteAccount(); return true; }, true);
    if (!deleted) return;
    try { await clearFocusUpData(); } catch { await forgetAccountSession(); }
    if (router.canDismiss()) router.dismissAll(); router.replace('/');
  };
  const signOut = () => confirm('cloudAuth.signOutConfirm', 'cloudAuth.signOutDescription', async () => { if (!(await signOutAccount())) Alert.alert(t('cloudAuth.title'), t('cloudAuth.signOutLocal')); });
  return <>
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar label={name.trim() || user?.email || ''} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '700' }}>{name.trim() || t('cloudAuth.profile')}</Text>
          <Text numberOfLines={1} style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{user?.email || t('cloudAuth.accountNoEmail')}</Text>
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <AuthField disabled={unavailable} label={t('cloudAuth.name')} value={name} onChange={editName} maxLength={80} />
        <ActionButton secondary compact disabled={unavailable} title={t('save')} onPress={() => { void run(async () => { const profile = await accountApi().saveProfile(name.trim()); rememberProfile(userId, profile.displayName); edited.current = false; }); }} />
      </View>
    </Card>

    <ListCard style={{ opacity: busy ? 0.5 : 1 }}>
      <SettingRow icon={<IconTile name="lock" tone="neutral" />} title={t('cloudAuth.signOut')} onPress={busy ? undefined : signOut} chevron />
      {/* Deleting stays closed until it is asked for: it is the one thing here that cannot be undone. */}
      <SettingRow last icon={<IconTile name="close" tone="red" />} title={t('cloudAuth.deleteAccount')} onPress={() => setDeleteOpen((open) => !open)}
        right={<View style={{ transform: [{ rotate: deleteOpen ? '-90deg' : '90deg' }] }}><Icon name="chevron" size={16} color={c.text3} strokeWidth={2.2} /></View>} />
    </ListCard>

    {deleteOpen ? <Card style={{ gap: 12 }}>
      <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{PRO_ENABLED ? `${t('cloudAuth.deleteAccountDescription')} ${t('billing.deleteNotice')}` : t('cloudAuth.deleteAccountDescription')}</Text>
      <View style={{ gap: 12 }}>
        <AuthField disabled={busy} label={t('cloudAuth.deleteAccountHint')} value={deleteText} onChange={setDeleteText} maxLength={6} />
        <ActionButton variant="destructive" disabled={busy || deleteText !== 'DELETE'} title={t('cloudAuth.deleteAccount')} onPress={() => confirm('cloudAuth.deleteAccountConfirm', 'cloudAuth.deleteAccountDescription', deleteEverything, true)} />
      </View>
    </Card> : null}
  </>;
}

import { FAMILY_ENABLED, PRO_ENABLED } from '../../config/release';
import { PostHogMaskView } from 'posthog-react-native';
import { reasonText } from '../../features/reason/reason';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useFamilyStore } from '../../store/familyStore';
import { sentences } from '../../features/family/format';
import { useAccountStore } from '../../store/accountStore';
import { Text } from '../../components/Typography';
import { router, useFocusEffect } from 'expo-router';
import Constants from 'expo-constants';
import { useCallback } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Heading, IconTile, ListCard, Screen, SettingRow, Toggle } from '../../components/ui';
import { ExtraProtectionSettings } from '../../features/protection/ExtraProtectionSettings';
import { Avatar } from '../../features/account/AccountScreen';
import { isBackendConfigured } from '../../services/backend/accountSession';
import { loadProfile } from '../../services/backend/profileCache';
import { useProfileStore } from '../../store/profileStore';
import { useSupportUnread } from '../../features/support/unread';
import { useAppStore } from '../../store/appStore';
import { useAppTheme } from '../../theme';
import { useSubscription } from '../../hooks/useSubscription';
import { cancelStrictModeCompletion, scheduleStrictModeCompletion } from '../../services/notifications/notificationService';
import { requestWellbeingReminders } from '../../services/notifications/reminderPreference';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const subscription = useSubscription();
  const accountUser = useAccountStore((state) => state.user);
  const personal = useFamilyStore((state) => state.role === 'none');
  const reason = useOnboardingStore((state) => state.reason);
  const showPaid = personal && PRO_ENABLED && Boolean(accountUser);
  const supervision = useFamilyStore((state) => state.role === 'child' ? state.supervision : null);
  const supportUnread = useSupportUnread(Boolean(accountUser) && isBackendConfigured());
  const language = useAppStore((state) => state.selectedLanguage);
  const theme = useAppStore((state) => state.themeMode);
  const completionNotices = useAppStore((state) => state.completionNotifications);
  const setCompletionNotices = useAppStore((state) => state.setCompletionNotifications);
  const strictSession = useAppStore((state) => state.strictSession);
  const toggleCompletionNotices = (enabled: boolean) => {
    if (!enabled) { setCompletionNotices(false); void cancelStrictModeCompletion(); return; }
    void requestWellbeingReminders().then((granted) => {
      if (granted) {
        if (strictSession && strictSession.endsAt > Date.now()) void scheduleStrictModeCompletion(strictSession.endsAt);
      } else Alert.alert(t('strictNotificationUnavailable'), t('strictNotificationUnavailableDescription'), [{ text: t('cancel'), style: 'cancel' }, { text: t('openSettings'), onPress: () => { void Linking.openSettings(); } }]);
    });
  };
  const languageNames: Record<string, string> = {
    uz: 'O‘zbekcha',
    ru: 'Русский',
    en: 'English',
  };
  const currentLanguageName = languageNames[language] ?? language.toUpperCase();

  // The profile name is saved on the device; the server is asked only when no fresh copy exists.
  const profileName = useProfileStore((state) => accountUser && state.profile?.userId === accountUser.id ? state.profile.displayName.trim() : '');
  useFocusEffect(useCallback(() => {
    if (accountUser) void loadProfile(accountUser.id).catch(() => undefined);
  }, [accountUser]));
  const version = Constants.expoConfig?.version ?? '1.0';
  // A supervised child's phone has no personal account here: it shows who supervises it instead.
  const profile = supervision
    ? { title: sentences(t('family.child.supervisedBy', { parent: supervision.parentName || t('family.child.yourParent') })), body: t('family.child.rulesTitle'), href: '/family/supervised' as const, avatar: <IconTile name="shieldCheck" tone="mint" size={36} /> }
    : accountUser ? { title: profileName || accountUser.email || t('cloudAuth.profile'), body: profileName && accountUser.email ? accountUser.email : t('settingsPages.profileBody'), href: '/account' as const, avatar: <Avatar label={profileName || accountUser.email || ''} /> }
      : { title: t('settingsPages.signInTitle'), body: t('settingsPages.signInBody'), href: '/auth/sign-in' as const, avatar: <IconTile name="key" size={36} /> };
  return <Screen glowDarkOnly>
    <Heading size="large" title={t('settings')} />

    <ListCard>
      <SettingRow icon={profile.avatar} title={profile.title} subtitle={profile.body} onPress={() => router.push(profile.href)} last={!showPaid && !(FAMILY_ENABLED && accountUser && !supervision)} />
      {showPaid ? <SettingRow icon={<IconTile name="sparkle" />} title={t('billing.pro')} value={subscription.isPro ? t('active') : undefined} onPress={() => router.push({ pathname: '/pro', params: { source: 'settings' } })} last={!FAMILY_ENABLED} /> : null}
      {FAMILY_ENABLED && accountUser && !supervision ? <SettingRow icon={<IconTile name="users" tone="mint" />} title={t('family.settingsRow')} onPress={() => router.push('/family')} last /> : null}
    </ListCard>

    <ListCard>
      <SettingRow icon={<IconTile name="globe" tone="blue" />} title={t('language')} value={currentLanguageName} onPress={() => router.push('/language')} />
      <SettingRow icon={<IconTile name="contrast" />} title={t('theme')} value={t(`ui.themeValue.${theme}`)} onPress={() => router.push('/theme')} />
      {personal ? <SettingRow icon={<IconTile name="target" tone="mint" />} title={t('reason.row')} chevron onPress={() => router.push('/my-reason')}
        right={<PostHogMaskView style={{ maxWidth: '50%' }}>
          <Text numberOfLines={1} style={{ color: c.text2, fontSize: 13, fontWeight: '500' }}>{reason ? reasonText(reason, t) : t('reason.notSet')}</Text>
        </PostHogMaskView>} /> : null}
      {showPaid ? <SettingRow icon={<IconTile name="bell" tone="red" />} title={t('ui.notifications')} right={<Toggle label={t('ui.notifications')} value={completionNotices} onChange={toggleCompletionNotices} />} /> : null}
      <SettingRow icon={<IconTile name="key" tone="mint" />} title={t('design.permissions')} onPress={() => router.push('/permissions')} last />
    </ListCard>

    {/* The adult-website filter lives with the other blocking settings on the Protect tab. */}
    <ExtraProtectionSettings only={['uninstallProtection', 'grayscale']} title={null} />

    <ListCard>
      {accountUser ? <SettingRow icon={<IconTile name="comment" tone="blue" />} title={t('supportChat.rowTitle')} right={supportUnread ? <View accessible={false} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} /> : undefined} chevron onPress={() => router.push('/support')} /> : null}
      <SettingRow icon={<IconTile name="sparkles" />} title={t('features.title')} onPress={() => router.push('/capabilities')} />
      <SettingRow icon={<IconTile name="shield" tone="mint" />} title={t('ui.privacy')} onPress={() => router.push('/privacy')} last />
    </ListCard>

    <Text style={{ color: c.text3, fontSize: 12, fontWeight: '500', textAlign: 'center' }}>Vaqtim · {t('settingsPages.version', { version })}</Text>
  </Screen>;
}

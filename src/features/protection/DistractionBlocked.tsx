import { useState } from 'react';
import { Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useProtectionClock } from './useDistractionBlock';
import { appCatalog } from '../apps/catalog';
import { BrowserLaunchScreen } from '../webview/BrowserLaunchScreen';
import { POST_MODE_CHOICES, POST_MODE_MINUTES, postsLeft, activeRoutines } from '../../services/protection/engine';
import { startPostMode } from '../../services/protection/controller';
import { openRealApp } from '../../services/protection/realApp';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { useSubscriptionStore } from '../../store/subscriptionStore';
import { canUseFeature } from '../../services/subscription/subscriptionService';
import { useAppStore } from '../../store/appStore';
import { useFamilyStore } from '../../store/familyStore';
import type { SocialAppId } from '../../types/app';

export function DistractionBlocked({ appId, block }: { appId: SocialAppId; block: 'focus' | 'jail' }) {
  const { t } = useTranslation();
  const name = appCatalog[appId].name;
  const left = useWellbeingStore(state => postsLeft(state.posts, new Date(), state.postLimit));
  const child = useFamilyStore(state => state.role === 'child');
  const strictAllowed = useSubscriptionStore(state => canUseFeature(state.isPro, 'strictMode'));
  const strict = useAppStore(state => state.strictSession);
  const schedules = useAppStore(state => state.schedules);
  const [minutes, setMinutes] = useState<number>(POST_MODE_MINUTES);
  const locale = useAppStore(state => state.selectedLanguage);
  const focusEndsAt = useWellbeingStore(state => state.focus?.endsAt ?? 0);
  const focusEnd = new Date(focusEndsAt).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const [busy, setBusy] = useState(false);
  const now = useProtectionClock(strict?.endsAt);
  const hard = strict && strict.endsAt > now && (strict.protectedPlatforms ?? strict.appIds).includes(appId);
  const strictRoutine = activeRoutines(schedules, new Date(now)).some(routine => routine.strict && routine.apps.includes(appId) && !routine.allowedApps?.includes(appId));

  function post() {
    setBusy(true);
    void startPostMode(appId, minutes, () => openRealApp(appId, { appOnly: true })).catch((error: Error) => {
      const key = error.message === 'appNotOpened' ? 'browser.postModeOpenFailed'
        : error.message === 'noPostsLeft' ? 'browser.postModeNone'
          : error.message === 'strictActive' ? 'browser.postModeStrict'
            : error.message === 'groupBreakRunning' ? 'together.breakRunning' : 'browser.postModeUnavailable';
      Alert.alert(t('browser.postModeTitle'), t(key, { name }));
    }).finally(() => setBusy(false));
  }

  return <SafeAreaView style={{ flex: 1, backgroundColor: '#302538' }}>
    <BrowserLaunchScreen name={name} blocked={{ appId, title: t(block === 'jail' ? 'limits.jailBlocked' : 'limits.focusBlocked', { name }), note: block === 'jail' ? t('limits.jailNote') : t('strictEndsAt', { time: focusEnd }) }}
      onLeave={() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)'); }}
      post={child || (strictAllowed && (hard || strictRoutine)) ? undefined : { minutes, choices: POST_MODE_CHOICES, onMinutes: setMinutes, left, busy, onPress: post }} />
  </SafeAreaView>;
}

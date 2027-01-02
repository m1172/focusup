import { useState } from 'react';
import { Alert, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { appCatalog } from '../apps/catalog';
import { TurnOffSheet } from './FrictionControls';
import { useKeepRunningStep } from './KeepRunningSheet';
import { useDistractedApps } from './useDistractionBlock';
import { enableAfterNativeBlock, enableAppsAfterNativeBlock, isRealAppBlocked } from './nativeAppSetup';
import { appDailySavings, SHORT_VIDEO_FILTER, usualMinutes, type SavingsAppId } from '../savings/savings';
import { useAppStore } from '../../store/appStore';
import { useOnboardingStore } from '../../store/onboardingStore';
import { isPlatformLocked } from '../../services/strict-mode/strictModeController';
import { shortVideoBlockedApps } from '../../services/protection/engine';
import { inActiveChallenge } from '../../services/together/sync';
import { turnOffTarget } from './turnOffFriction';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import type { SocialAppId } from '../../types/app';

export const FEED_NAME: Record<SavingsAppId, string> = { instagram: 'Reels', youtube: 'Shorts', tiktok: 'For You' };
export const isSavingsApp = (appId: SocialAppId): appId is SavingsAppId => appId in SHORT_VIDEO_FILTER;

/**
 * Connecting an app to OwnMinute (clean mode with its short-video feed hidden, after blocking the real app)
 * and disconnecting it behind the typing step. Used by the Protect tab; render `sheet` once there.
 */
export function useAppConnection() {
  const { t } = useTranslation();
  const apps = useAppStore((state) => state.apps);
  const strict = useAppStore((state) => state.strictSession);
  const setAppEnabled = useAppStore((state) => state.setAppEnabled);
  const setFilter = useAppStore((state) => state.setFilter);
  const setBlocking = useAppStore((state) => state.setBlocking);
  const usualSource = useOnboardingStore((state) => state.source);
  const shortFormMinutes = useOnboardingStore((state) => state.shortFormMinutes);
  const measured = useOnboardingStore((state) => state.measured);
  const status = useProtectionStatusStore((state) => state.status);
  const checked = useProtectionStatusStore((state) => state.checked);
  const [turnOff, setTurnOff] = useState<SocialAppId | null>(null);
  const [connecting, setConnecting] = useState(0);
  const keepRunning = useKeepRunningStep();

  const locked = (appId: SocialAppId) => isPlatformLocked(appId, strict);
  const distracted = useDistractedApps();
  const blockSwitches = shortVideoBlockedApps(apps);
  // Added = shown in OwnMinute AND the real app is blocked right now. Without the block (no Screen Time access,
  // app not picked in Apple's list, permission taken back) the app is not added.
  // Focus Mode and App Jail block an app that is off here too, so it shows as on until they end.
  const isConnected = (appId: SocialAppId) => locked(appId) || (Boolean(distracted(appId)) && isRealAppBlocked(appId, true, status, checked)) || (Boolean(apps[appId]?.enabled)
    && (!isSavingsApp(appId) || isRealAppBlocked(appId, blockSwitches.includes(appId), status, checked)));

  const turnOn = (appId: SocialAppId) => {
    const feed = isSavingsApp(appId) ? SHORT_VIDEO_FILTER[appId] : null;
    if (!useAppStore.getState().apps[appId]?.enabled) setAppEnabled(appId, true);
    if (feed && !useAppStore.getState().apps[appId]?.filters[feed]) setFilter(appId, feed, true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };
  // `confirmed`: the caller already explained the permission. The app is added only once its real app is blocked.
  const connect = (appId: SocialAppId, confirmed = false) => {
    if (!isSavingsApp(appId)) { turnOn(appId); return; }
    const name = appCatalog[appId].name;
    setConnecting((count) => count + 1);
    void enableAfterNativeBlock(appId, name, FEED_NAME[appId], (blocked) => {
      if (!blocked) { Alert.alert(t('ui.cannotAddTitle', { name }), t('ui.cannotAddBody')); return; }
      setBlocking(appId, 'blockNativeApp', true);
      turnOn(appId);
      // Android: one more step so battery saving does not stop the block later.
      keepRunning.offer();
    }, { confirmed }).then((state) => {
      // iOS: Screen Time access was refused, so the app stays out. Android finishes in system settings and adds it on return.
      if (state === 'needsPermission' && Platform.OS === 'ios') Alert.alert(t('ui.cannotAddTitle', { name }), t('ui.noAccessBody', { name }));
    }).catch(() => Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.failed')))
      .finally(() => setConnecting((count) => count - 1));
  };
  /** Several apps after one explanation, which the caller has already shown (onboarding). */
  const connectAll = (appIds: SavingsAppId[]) => {
    const picked = appIds.map((appId) => ({ appId, name: appCatalog[appId].name, feature: FEED_NAME[appId] }));
    setConnecting((count) => count + 1);
    void enableAppsAfterNativeBlock(picked, (appId, blocked) => {
      if (!blocked) return;
      setBlocking(appId, 'blockNativeApp', true);
      turnOn(appId);
      keepRunning.offer();
    }).then((state) => {
      if (state === 'unsupported') Alert.alert(t('ui.cannotAddAppsTitle'), t('ui.cannotAddBody'));
      if (state === 'needsPermission' && Platform.OS === 'ios') Alert.alert(t('ui.cannotAddAppsTitle'), t('ui.noAccessAppsBody'));
    }).catch(() => Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.failed')))
      .finally(() => setConnecting((count) => count - 1));
  };
  const disconnect = (appId: SocialAppId) => {
    const target = turnOffTarget({ hardMode: locked(appId), activeChallenge: inActiveChallenge() });
    if (target === 'locked') { Alert.alert(t('ui.hardMode'), t('strictCannotChange')); return; }
    // This switch can't end Focus Mode or App Jail, so open the page that can.
    if (distracted(appId)) { router.push('/distracting-apps'); return; }
    if (target === 'break') { router.push({ pathname: '/together/break', params: { app: appId } }); return; }
    setTurnOff(appId);
  };

  const usual = usualMinutes(usualSource, shortFormMinutes, measured?.minutes ?? null);
  const minutes = turnOff && isSavingsApp(turnOff) ? appDailySavings(turnOff, apps[turnOff], usual) : 0;
  const sheet = <>{keepRunning.sheet}<TurnOffSheet target="app" visible={Boolean(turnOff)} name={turnOff ? appCatalog[turnOff].name : ''} minutesPerDay={minutes}
    onKeep={() => setTurnOff(null)}
    // Disconnecting unlocks the real app too, so nothing stays blocked for an app OwnMinute no longer shows.
    onTurnOff={() => { if (turnOff) { setAppEnabled(turnOff, false); setBlocking(turnOff, 'blockNativeApp', false); } setTurnOff(null); }} /></>;

  return { connect, connectAll, disconnect, isConnected, sheet, busy: connecting > 0 || keepRunning.open };
}

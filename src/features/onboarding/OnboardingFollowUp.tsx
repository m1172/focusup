import { useEffect } from 'react';
import { router, useSegments } from 'expo-router';
import { PRO_ENABLED } from '../../config/release';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { shortVideoBlockedApps } from '../../services/protection/engine';
import { useAppStore } from '../../store/appStore';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { AVAILABLE_APPS } from '../apps/catalog';
import { isRealAppBlocked } from '../protection/nativeAppSetup';
import { afterOnboarding } from './afterOnboarding';

/**
 * Opens the protection step once, right after onboarding, and then the paywall when Pro is on. Both can be
 * closed, and blocking (free) comes first, so it is never held behind the paywall. Mounted outside the root
 * Stack so navigation updates don't re-create its Protected groups.
 *
 * It waits until Home is shown. The end of onboarding also makes the launch screen and leaveAuth replace the
 * current screen with Home, and a screen opened before that was replaced too, so nobody saw it.
 */
export function OnboardingFollowUp({ enabled }: { enabled: boolean }) {
  const homeShown = useSegments()[0] === '(tabs)';
  const protectPending = useOnboardingStore((s) => s.protectPending);
  const paywallPending = useOnboardingStore((s) => s.paywallPending);
  const checked = useProtectionStatusStore((s) => s.checked);
  useEffect(() => {
    if (!enabled || !homeShown) return;
    const { status } = useProtectionStatusStore.getState();
    const { apps } = useAppStore.getState();
    const alreadyProtected = protectPending && checked
      && AVAILABLE_APPS.some((id) => apps[id]?.enabled && isRealAppBlocked(id, shortVideoBlockedApps(apps).includes(id), status, checked));
    const next = afterOnboarding({ protectPending, paywallPending, checked, supported: status.supported, alreadyProtected });
    if (next === 'check') void protectionBridge.getStatus().then(useProtectionStatusStore.getState().setStatus);
    if (next === 'protect') router.push('/onboarding/protect');
    if (next === 'skipProtect') useOnboardingStore.getState().clearProtectStep();
    if (next === 'paywall') {
      useOnboardingStore.getState().clearPaywall();
      if (PRO_ENABLED) router.push('/pro');
    }
  }, [checked, enabled, homeShown, paywallPending, protectPending]);
  return null;
}

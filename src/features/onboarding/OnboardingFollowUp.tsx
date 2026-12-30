import { useEffect } from 'react';
import { router, usePathname, useSegments } from 'expo-router';
import { PRO_ENABLED } from '../../config/release';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { shortVideoBlockedApps } from '../../services/protection/engine';
import { useAppStore } from '../../store/appStore';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { useTogetherStore } from '../../store/togetherStore';
import { AVAILABLE_APPS } from '../apps/catalog';
import { isRealAppBlocked } from '../protection/nativeAppSetup';
import { afterOnboarding } from './afterOnboarding';

/**
 * Opens the protection step once, right after onboarding, then the choice between a group and solo, and then
 * the paywall when Pro is on. All can be closed, and blocking (free) comes first, so it is never held behind the paywall. Mounted outside the root
 * Stack so navigation updates don't re-create its Protected groups.
 *
 * It waits until Home is shown. The end of onboarding also makes the launch screen and leaveAuth replace the
 * current screen with Home, and a screen opened before that was replaced too, so nobody saw it.
 */
export function OnboardingFollowUp({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  // The group is a tab too, but someone who just made one is still busy there.
  const homeShown = useSegments()[0] === '(tabs)' && pathname !== '/together';
  const protectPending = useOnboardingStore((s) => s.protectPending);
  const togetherPending = useOnboardingStore((s) => s.togetherPending);
  const paywallPending = useOnboardingStore((s) => s.paywallPending);
  const checked = useProtectionStatusStore((s) => s.checked);
  // The choice counts as answered as soon as it is on screen: closing the app or going Back means solo.
  const choiceShown = pathname === '/onboarding/together' || pathname.startsWith('/together');
  useEffect(() => { if (choiceShown && togetherPending) useOnboardingStore.getState().clearTogetherStep(); }, [choiceShown, togetherPending]);
  useEffect(() => {
    if (!enabled || !homeShown) return;
    const { status } = useProtectionStatusStore.getState();
    const { apps } = useAppStore.getState();
    const alreadyProtected = protectPending && checked
      && AVAILABLE_APPS.some((id) => apps[id]?.enabled && isRealAppBlocked(id, shortVideoBlockedApps(apps).includes(id), status, checked));
    const next = afterOnboarding({ protectPending, togetherPending, paywallPending, checked, supported: status.supported, alreadyProtected });
    if (next === 'check') void protectionBridge.getStatus().then(useProtectionStatusStore.getState().setStatus);
    if (next === 'protect') router.push('/onboarding/protect');
    if (next === 'skipProtect') useOnboardingStore.getState().clearProtectStep();
    // An invite opened before onboarding is the answer already (InviteCatcher opens it).
    if (next === 'together' && !useTogetherStore.getState().pendingInvite) router.push('/onboarding/together');
    if (next === 'paywall') {
      useOnboardingStore.getState().clearPaywall();
      if (PRO_ENABLED) router.push('/pro');
    }
  }, [checked, enabled, homeShown, paywallPending, protectPending, togetherPending]);
  return null;
}

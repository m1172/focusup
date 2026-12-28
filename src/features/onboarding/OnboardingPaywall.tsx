import { useEffect } from 'react';
import { router, useSegments } from 'expo-router';
import { PRO_ENABLED } from '../../config/release';
import { useOnboardingStore } from '../../store/onboardingStore';

/**
 * Opens the paywall once, right after onboarding, when Pro is on. The paywall has its own close button, so
 * blocking (free) is never held behind it. Mounted outside the root Stack so navigation updates don't
 * re-create its Protected groups.
 *
 * It waits until Home is shown. The end of onboarding also makes the launch screen and leaveAuth replace the
 * current screen with Home, and a paywall opened before that was replaced too, so nobody saw it.
 */
export function OnboardingPaywall({ enabled }: { enabled: boolean }) {
  const homeShown = useSegments()[0] === '(tabs)';
  const pending = useOnboardingStore((s) => s.paywallPending);
  useEffect(() => {
    if (!enabled || !pending || !homeShown) return;
    useOnboardingStore.getState().clearPaywall();
    if (PRO_ENABLED) router.push('/pro');
  }, [enabled, homeShown, pending]);
  return null;
}

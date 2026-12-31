import { router } from 'expo-router';
import { useOnboardingStore } from '../../store/onboardingStore';

export type AfterOnboardingInput = {
  protectPending: boolean;
  togetherPending: boolean;
  paywallPending: boolean;
  /** The phone has answered whether it can block apps. */
  checked: boolean;
  supported: boolean;
  /** An app is already added with its real app blocked, for example after a settings restore. */
  alreadyProtected: boolean;
};

/**
 * What opens on Home after onboarding: the protection step first, then the choice between a group and solo, then the paywall.
 * `check`: ask the phone first. `skipProtect`: there is nothing to offer, so go on.
 */
export function afterOnboarding({ protectPending, togetherPending, paywallPending, checked, supported, alreadyProtected }: AfterOnboardingInput): 'check' | 'protect' | 'skipProtect' | 'together' | 'paywall' | 'none' {
  if (protectPending) {
    if (!checked) return 'check';
    return supported && !alreadyProtected ? 'protect' : 'skipProtect';
  }
  if (togetherPending) return 'together';
  return paywallPending ? 'paywall' : 'none';
}

/**
 * Whether the notifications page follows the protection step: only in onboarding (a group can open the step later),
 * and only while the system can still show its question.
 */
export function asksForNotifications({ onboarding, granted, canAskAgain }: { onboarding: boolean; granted: boolean; canAskAgain: boolean }): boolean {
  return onboarding && !granted && canAskAgain;
}

/** Closes the protection step for good. The mark goes first, so Home does not open the step again. */
export function leaveProtectStep() {
  useOnboardingStore.getState().clearProtectStep();
  if (router.canGoBack()) router.back(); else router.replace('/(tabs)');
}

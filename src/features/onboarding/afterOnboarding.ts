import { router } from 'expo-router';
import { AVAILABLE_APPS } from '../apps/catalog';
import type { SavingsAppId } from '../savings/savings';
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

/** The app chosen in advance: the one used most when Android measured it, Instagram otherwise. */
export function suggestedApp(measured: Partial<Record<SavingsAppId, number>> | null): SavingsAppId {
  return AVAILABLE_APPS.reduce<SavingsAppId>((best, id) => ((measured?.[id] ?? 0) > (measured?.[best] ?? 0) ? id : best), AVAILABLE_APPS[0]);
}

/** Closes the protection step for good. The mark goes first, so Home does not open the step again. */
export function leaveProtectStep() {
  useOnboardingStore.getState().clearProtectStep();
  if (router.canGoBack()) router.back(); else router.replace('/(tabs)');
}

import { useFamilyStore } from '../../store/familyStore';
import { useOnboardingStore } from '../../store/onboardingStore';

/** Pairing a phone doesn't erase the previous personal answers. */
export function usePersonalReason() {
  const personal = useFamilyStore((state) => state.role === 'none');
  return useOnboardingStore((state) => personal ? state.reason : null);
}

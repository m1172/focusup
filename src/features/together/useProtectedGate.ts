import { useEffect } from 'react';
import { router } from 'expo-router';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { phoneProtected } from '../../services/together/sync';
import { useAppStore } from '../../store/appStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { useWellbeingStore } from '../../store/wellbeingStore';

/** Whether this phone blocks an app right now, kept up to date while the screen is open. */
export function usePhoneProtected(): boolean {
  // The answer comes from all three stores, so a change in any of them asks again.
  useAppStore(phoneProtected);
  useWellbeingStore(phoneProtected);
  return useProtectionStatusStore(phoneProtected);
}

/** A group needs a phone with at least one blocked app: create and join both wait for it. */
export function useProtectedGate(): { ready: boolean; canBlock: boolean; openProtect: () => void } {
  const checked = useProtectionStatusStore((state) => state.checked);
  const supported = useProtectionStatusStore((state) => state.status.supported);
  const ready = usePhoneProtected();
  useEffect(() => { void protectionBridge.getStatus().then(useProtectionStatusStore.getState().setStatus).catch(() => undefined); }, []);
  return { ready: checked && ready, canBlock: !checked || supported, openProtect: () => router.push('/onboarding/protect') };
}

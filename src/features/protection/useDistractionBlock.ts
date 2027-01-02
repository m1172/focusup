import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { SocialAppId } from '../../types/app';
import { blockReason } from '../../services/protection/limits';
import { useAccountStore } from '../../store/accountStore';
import { useFamilyStore } from '../../store/familyStore';
import { useSubscriptionStore } from '../../store/subscriptionStore';
import { useWellbeingStore } from '../../store/wellbeingStore';

export function useProtectionClock(endsAt?: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const app = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const timer = endsAt && endsAt > Date.now() ? setInterval(() => {
      refresh();
      if (Date.now() >= endsAt) clearInterval(timer);
    }, 500) : undefined;
    return () => { app.remove(); clearInterval(timer); };
  }, [endsAt]);
  return now;
}

/** Why Focus Mode or App Jail closes an app right now, for any app. */
export function useDistractedApps(): (appId: SocialAppId) => 'focus' | 'jail' | null {
  const focus = useWellbeingStore(state => state.focus);
  const jailed = useWellbeingStore(state => state.jailed);
  // The plan is still unknown only while a signed-in, unsupervised person waits for it. Nobody else could end a block.
  const mayHavePro = useAccountStore(state => Boolean(state.user));
  const personal = useFamilyStore(state => state.role === 'none');
  const canBlock = useSubscriptionStore(state => state.isPro || (!state.isInitialized && mayHavePro && personal));
  const now = useProtectionClock(focus?.endsAt);
  return (appId) => canBlock ? blockReason(appId, { focus, jailed }, now) : null;
}

export function useDistractionBlock(appId: SocialAppId) {
  return useDistractedApps()(appId);
}

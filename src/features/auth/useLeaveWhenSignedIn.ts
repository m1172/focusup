import { useCallback, useEffect } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAccountStore } from '../../store/accountStore';
import { accountSession } from '../../services/backend/accountSession';
import { leaveAuth } from './navigation';

/**
 * Any successful sign-in on an auth page (email, code, Apple, OAuth) leaves the page. Only the page on screen
 * does this: the last onboarding step stays under the sign-up form, and both leaving would leave twice.
 */
export function useLeaveWhenSignedIn(fromOnboarding: boolean) {
  const user = useAccountStore((state) => state.user);
  useEffect(() => { void accountSession.initialize().catch(() => undefined); }, []);
  useFocusEffect(useCallback(() => { if (user) void leaveAuth(fromOnboarding); }, [user, fromOnboarding]));
}

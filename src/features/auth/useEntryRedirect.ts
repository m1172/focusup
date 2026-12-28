import { useEffect } from 'react';
import { router, useNavigation } from 'expo-router';
import { entryDestination } from '../../services/backend/accessPolicy';
import type { SessionState } from '../../services/backend/sessionManager';
import type { FamilyRole } from '../../store/familyStore';

type Entry = { hydrated: boolean; account: SessionState; completed: boolean; destination: string; familyRole: FamilyRole };

/**
 * The launch screen moves on to the right first screen as soon as saved settings and the account are loaded.
 *
 * It can stay under Home after onboarding, so it moves on again only when the destination changes. A refreshed
 * session is a new account object with the same destination, and must not replace the screen that is open.
 */
export function useEntryRedirect({ hydrated, account, completed, destination, familyRole }: Entry) {
  const navigation = useNavigation();
  const target = hydrated && account.ready ? entryDestination(account, completed, destination, familyRole) : null;
  // Text, so that the same destination compares as equal on every render.
  const href = target && typeof target === 'object' ? `/browser/${target.params.appId}` as const : target;
  useEffect(() => {
    if (!href) return;
    // This screen stays under the pairing screen. Once the phone is paired, that screen's guard opens the
    // supervision screen, so a covered launch screen must not send the child to Home on top of it.
    if (familyRole === 'child' && !navigation.isFocused()) return;
    router.replace(href);
  }, [href, familyRole, navigation]);
}

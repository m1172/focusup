import { useEffect } from 'react';
import { router, useNavigation } from 'expo-router';
import { entryDestination } from '../../services/backend/accessPolicy';
import type { SessionState } from '../../services/backend/sessionManager';
import type { FamilyRole } from '../../store/familyStore';

type Entry = { hydrated: boolean; account: SessionState; completed: boolean; destination: string; familyRole: FamilyRole };

/** The launch screen moves on to the right first screen as soon as saved settings and the account are loaded. */
export function useEntryRedirect({ hydrated, account, completed, destination, familyRole }: Entry) {
  const navigation = useNavigation();
  useEffect(() => {
    if (!hydrated || !account.ready) return;
    // This screen stays under the pairing screen. Once the phone is paired, that screen's guard opens the
    // supervision screen, so a covered launch screen must not send the child to Home on top of it.
    if (familyRole === 'child' && !navigation.isFocused()) return;
    const target = entryDestination(account, completed, destination, familyRole);
    if (target) router.replace(target);
  }, [account, completed, destination, hydrated, familyRole, navigation]);
}

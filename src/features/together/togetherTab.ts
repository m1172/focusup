import { TOGETHER_ENABLED } from '../../config/release';
import { isBackendConfigured } from '../../services/backend/accountSession';
import { useAccountStore } from '../../store/accountStore';
import { useFamilyStore } from '../../store/familyStore';
import { useTogetherStore } from '../../store/togetherStore';
import { unreadBadge } from './entry';

/** Whether this phone can have a group: groups are on, signed in, not a supervised phone. The same rule as the group screens in `_layout.tsx`. */
export function useShowsTogetherTab() {
  const signedIn = useAccountStore((state) => Boolean(state.user));
  const role = useFamilyStore((state) => state.role);
  return TOGETHER_ENABLED && signedIn && isBackendConfigured() && role === 'none';
}

/** Messages not read yet, from what the phone already knows; null when there are none. */
export function useTogetherBadge() {
  return useTogetherStore((state) => state.group ? unreadBadge(state.messages, state.seenId, state.me?.memberId ?? null) : null);
}

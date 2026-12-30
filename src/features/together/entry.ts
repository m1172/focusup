import { challengeDay, inviteCode, phaseAt, unreadCount } from '../../services/together/logic';
import type { TogetherGroup, TogetherMessage } from '../../services/together/types';

/** Ways into Vaqtim Together: an invite link and the row on Home. */

/** The invite code in a link that opened the app, or null for every other link. */
export function linkedInvite(url: string | null): string | null {
  return url ? inviteCode(url) : null;
}

/** An invite waits until Home is shown and the step that protects the first app is over: joining needs a blocked app. */
export function inviteStep({ pendingInvite, homeShown, protectPending }: { pendingInvite: string | null; homeShown: boolean; protectPending: boolean }): 'wait' | 'open' | 'none' {
  if (!pendingInvite) return 'none';
  return homeShown && !protectPending ? 'open' : 'wait';
}

type HomeRowState = { group: TogetherGroup | null; messages: TogetherMessage[]; seenId: number; myMemberId: string | null; /** The server's clock. */ now: number };
export function homeRow({ group, messages, seenId, myMemberId, now }: HomeRowState): { kind: 'start' } | { kind: 'group'; name: string; day: number | null; badge: string | null } {
  if (!group) return { kind: 'start' };
  const unread = unreadCount(messages, seenId, myMemberId ?? '');
  return {
    kind: 'group', name: group.name, day: phaseAt(group, now) === 'active' ? challengeDay(group, now) : null,
    badge: unread > 99 ? '99+' : unread ? String(unread) : null,
  };
}

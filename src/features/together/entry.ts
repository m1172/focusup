import { inviteCode, unreadCount } from '../../services/together/logic';
import type { TogetherMessage } from '../../services/together/types';

/** Ways into OwnMinute Together: an invite link and the tab. */

/** The invite code in a link that opened the app, or null for every other link. */
export function linkedInvite(url: string | null): string | null {
  return url ? inviteCode(url) : null;
}

/** An invite waits until Home is shown and the step that protects the first app is over: joining needs a blocked app. */
export function inviteStep({ pendingInvite, homeShown, protectPending }: { pendingInvite: string | null; homeShown: boolean; protectPending: boolean }): 'wait' | 'open' | 'none' {
  if (!pendingInvite) return 'none';
  return homeShown && !protectPending ? 'open' : 'wait';
}

/** The unread count as the tab shows it, or null when everything is read. */
export function unreadBadge(messages: TogetherMessage[], seenId: number, myMemberId: string | null): string | null {
  const unread = unreadCount(messages, seenId, myMemberId ?? '');
  return unread > 99 ? '99+' : unread ? String(unread) : null;
}

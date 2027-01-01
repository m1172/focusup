import type { ServerLocale } from '../../types/app';

/** What the server sends about OwnMinute Together (supabase/migrations/202612300001_together.sql, `together_view`). */
export type TogetherState = 'gathering' | 'active' | 'finished' | 'closed';
export type TogetherKind = 'text' | 'break' | 'joined' | 'left' | 'started' | 'moved' | 'back' | 'finished' | 'closed';
/** Only `text` and `break` have a body; the phone writes the other lines itself. `startsAt` is the new start of a `moved` line. */
export type TogetherMessage = { id: number; clientId: string | null; memberId: string | null; name: string | null; kind: TogetherKind; body: string | null; startsAt: string | null; createdAt: string };
export type TogetherPerson = { memberId: string; name: string; status: 'in' | 'break' | 'unprotected' | 'unseen'; breakEndsAt: string | null; breaks: number };
/** `code` is there only while people can still join. */
export type TogetherGroup = { id: string; name: string; code: string | null; state: TogetherState; startsAt: string; endsAt: string | null; minPeople: number; moves: number; creatorMemberId: string };
export type TogetherView = {
  serverTime: string; group: TogetherGroup | null; me: { memberId: string; muted: boolean } | null; people: TogetherPerson[];
  messages: TogetherMessage[]; cursor: number; more: boolean; deletedIds: number[]; blocks: { id: string; name: string }[];
};
export type TogetherInvite = { name: string; creatorName: string; startsAt: string; people: number; minPeople: number };

/** The group rules people accept before they create or join; the server checks the same value (backend/src/togetherSchemas.ts). */
export const TOGETHER_RULES_VERSION = '2027-01';
type TogetherMe = { displayName: string; locale: ServerLocale; utcOffset: number; rulesVersion: string };
export type CreateTogetherBody = TogetherMe & { name: string; startsAt: string; minPeople: number };
export type JoinTogetherBody = TogetherMe & { code: string };
/** `secondsAgo`, not a time: the phone's clock may be wrong, and it may have been offline. */
export type TogetherBreakBody = { groupId: string; breakId: string; secondsAgo: number; body: string };
export type TogetherBackBody = { groupId: string; breakId: string; secondsAgo: number };

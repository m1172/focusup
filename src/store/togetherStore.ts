import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { TogetherGroup, TogetherMessage, TogetherPerson, TogetherView } from '../services/together/types';
import type { SocialAppId } from '../types/app';

/** What the group still has to hear. Items wait here while the phone is offline, for the account that made them. */
export type OutboxItem = { userId: string; groupId: string } & (
  | { type: 'break'; id: string; app: SocialAppId; startedAt: number; body: string }
  | { type: 'back'; id: string; endedAt: number }
  | { type: 'leave' });

export type TogetherStore = {
  /** Whose group this is. */
  userId: string | null;
  group: TogetherGroup | null;
  me: TogetherView['me'];
  people: TogetherPerson[];
  blocks: TogetherView['blocks'];
  /** Server time minus phone time, in milliseconds. */
  clockOffset: number;
  /** The newest message this person has seen. */
  seenId: number;
  outbox: OutboxItem[];
  /** The group break this phone started; `accessId` is the opening it belongs to. */
  localBreak: { id: string; groupId: string; app: SocialAppId; accessId: string; endsAt: number } | null;
  /** An invite code opened before the person could join. */
  pendingInvite: string | null;
  /** The group rules this person accepted. */
  rulesVersion: string | null;
  lastStatus: { value: boolean; at: number } | null;
  // In memory only: other people's words are never written to the phone.
  messages: TogetherMessage[];
  cursor: number;
  hasOlder: boolean;
  refreshedAt: number;
};

const empty: TogetherStore = {
  userId: null, group: null, me: null, people: [], blocks: [], clockOffset: 0, seenId: 0, outbox: [], localBreak: null,
  pendingInvite: null, rulesVersion: null, lastStatus: null, messages: [], cursor: 0, hasOlder: false, refreshedAt: 0,
};

export const useTogetherStore = create<TogetherStore>()(persist(() => empty, {
  // Under "focusup-", so "Clear OwnMinute data" and account deletion remove it.
  name: 'focusup-together-v1',
  version: 1,
  storage: createJSONStorage(() => AsyncStorage),
  partialize: ({ userId, group, me, people, blocks, clockOffset, seenId, outbox, localBreak, pendingInvite, rulesVersion, lastStatus }) =>
    ({ userId, group, me, people, blocks, clockOffset, seenId, outbox, localBreak, pendingInvite, rulesVersion, lastStatus }),
}));

/** Signing out: forgets the group, and keeps what was not sent yet until the same account signs in again. */
export function clearTogether() {
  useTogetherStore.setState((state) => ({ ...empty, outbox: state.outbox }), true);
}

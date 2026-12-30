import { BackendError } from '../../services/backend/client';
import type { TogetherApi } from '../../services/backend/client';
import { mergeTogether, pollDelay } from '../../services/together/logic';
import type { useTogetherStore } from '../../store/togetherStore';

/** A message typed on this phone that the server has not confirmed yet. */
export type PendingTogether = { clientId: string; body: string; state: 'sending' | 'failed' };
export type ChatProblem = 'offline' | 'refused' | null;
const MESSAGE_LENGTH = 500;

/** Unsent messages outlive the screen: leaving the chat and coming back must not lose what someone wrote. In memory only. */
type Unsent = { items: (PendingTogether & { userId: string | null; groupId: string })[]; sending: Promise<unknown>; /** The newest screen. */ changed: () => void };
export const createUnsent = (): Unsent => ({ items: [], sending: Promise.resolve(), changed: () => undefined });
const sharedUnsent = createUnsent();

type Deps = {
  api: Pick<TogetherApi, 'sendTogetherMessage' | 'getOlderTogether'>;
  store: typeof useTogetherStore;
  /** Asks the server for news; false when there was no answer. */
  refresh: () => Promise<boolean>;
  newId: () => string;
  onChange: () => void;
  unsent?: Unsent;
};

/**
 * The open chat without React: asks for news while the screen is in front, sends messages in the order they were
 * written, and keeps the ones that did not go through.
 */
export function createChatController({ api, store, refresh, newId, onChange, unsent = sharedUnsent }: Deps) {
  unsent.changed = onChange;
  let active = false, run = 0, lastActivityAt = 0, loadingOlder = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let problem: ChatProblem = null;

  const groupId = () => store.getState().group?.id ?? null;
  /** The same person in the same group; someone else may have signed in since. */
  const isMine = (item: Unsent['items'][number]) => item.groupId === groupId() && item.userId === store.getState().userId;
  const lastId = () => store.getState().messages.at(-1)?.id ?? 0;
  const markSeen = () => { if (active && lastId() > store.getState().seenId) store.setState({ seenId: lastId() }); };
  const tick = async () => {
    clearTimeout(timer);
    const mine = ++run, before = lastId();
    const answered = await refresh();
    // A newer question, for example after a push, has its own timer.
    if (!active || mine !== run) return;
    if (lastId() > before) lastActivityAt = Date.now();
    if (!answered) problem ??= 'offline'; else if (problem === 'offline') problem = null;
    markSeen();
    onChange();
    timer = setTimeout(() => { void tick(); }, pollDelay(lastActivityAt, Date.now()));
  };

  const mark = (clientId: string, state: PendingTogether['state']) => { unsent.items = unsent.items.map((item) => item.clientId === clientId ? { ...item, state } : item); unsent.changed(); };
  const drop = (clientId: string) => { unsent.items = unsent.items.filter((item) => item.clientId !== clientId); };
  const deliver = async (clientId: string): Promise<'sent' | 'failed' | 'refused'> => {
    const item = unsent.items.find((entry) => entry.clientId === clientId);
    if (!item) return 'failed';
    if (!isMine(item)) { mark(clientId, 'failed'); return 'failed'; }
    try {
      const message = await api.sendTogetherMessage(clientId, item.body);
      drop(clientId);
      if (problem === 'refused') problem = null;
      // The cursor stays: other people may have written before this message.
      if (isMine(item)) store.setState((state) => ({ messages: mergeTogether(state.messages, { messages: [message], deletedIds: [] }) }));
      markSeen();
      unsent.changed();
      return 'sent';
    } catch (error) {
      const code = error instanceof BackendError ? error.code : '';
      if (code === 'TOGETHER_TEXT_REFUSED') { drop(clientId); problem = 'refused'; unsent.changed(); return 'refused'; }
      mark(clientId, 'failed');
      if (code === 'TOGETHER_NOT_MEMBER' && active) void tick();
      return 'failed';
    }
  };
  /** One at a time, so friends read messages in the order they were written. */
  const queue = (clientId: string) => { const work = unsent.sending.then(() => deliver(clientId)); unsent.sending = work; return work; };

  return {
    /** The screen is shown and the app is in front. */
    setActive(next: boolean) {
      if (next === active) return;
      active = next;
      clearTimeout(timer);
      if (!active) { run++; return; }
      lastActivityAt = Date.now();
      markSeen();
      void tick();
    },
    /** A notification about this group arrived. */
    pushed() { if (active) { lastActivityAt = Date.now(); void tick(); } },
    /** `refused`: the text holds a link or an offensive word, and the caller may put it back into the field. */
    async send(text: string): Promise<'sent' | 'failed' | 'refused' | 'empty'> {
      const body = text.trim().slice(0, MESSAGE_LENGTH), group = groupId();
      if (!body || !group) return 'empty';
      const clientId = newId();
      unsent.items = [...unsent.items, { clientId, body, state: 'sending', groupId: group, userId: store.getState().userId }];
      lastActivityAt = Date.now();
      onChange();
      return queue(clientId);
    },
    /** The same id as before, so a message that did arrive is not posted twice. */
    retry(clientId: string) { mark(clientId, 'sending'); void queue(clientId); },
    async loadOlder(): Promise<void> {
      const { messages, hasOlder } = store.getState();
      const first = messages[0]?.id, group = groupId();
      if (loadingOlder || !hasOlder || !first) return;
      loadingOlder = true;
      try {
        const page = await api.getOlderTogether(first);
        // The list may have been loaded again meanwhile, for example after someone was blocked.
        if (group === groupId() && store.getState().messages[0]?.id === first) store.setState((state) => ({ messages: mergeTogether(state.messages, { messages: page.messages, deletedIds: [] }), hasOlder: page.more }));
      } catch { /* Scrolling up again asks again. */ } finally { loadingOlder = false; }
    },
    state(): { pending: PendingTogether[]; problem: ChatProblem } {
      return { pending: unsent.items.filter(isMine).map(({ clientId, body, state }) => ({ clientId, body, state })), problem };
    },
  };
}

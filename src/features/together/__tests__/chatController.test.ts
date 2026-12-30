import { BackendError } from '../../../services/backend/client';
import type { TogetherGroup, TogetherMessage } from '../../../services/together/types';
import { useTogetherStore } from '../../../store/togetherStore';
import { createChatController, createUnsent } from '../chatController';

const group = (id = 'g1'): TogetherGroup => ({ id, name: 'No Reels', code: null, state: 'active', startsAt: '2027-01-11T04:00:00Z', endsAt: '2027-01-25T04:00:00Z', minPeople: 2, moves: 0, creatorMemberId: 'me' });
const message = (id: number, extra: Partial<TogetherMessage> = {}): TogetherMessage => ({ id, clientId: null, memberId: 'b', name: 'Bek', kind: 'text', body: `m${id}`, startsAt: null, createdAt: '2027-01-12T04:00:00Z', ...extra });
const offline = () => new BackendError(0, 'NETWORK_ERROR', 'offline');

const api = { sendTogetherMessage: jest.fn(), getOlderTogether: jest.fn() };
const refresh = jest.fn();
const onChange = jest.fn();
let ids = 0;
let unsent = createUnsent();
const create = () => createChatController({ unsent, api, store: useTogetherStore, refresh, newId: () => `c${++ids}`, onChange });
let chat: ReturnType<typeof create>;
const messages = () => useTogetherStore.getState().messages.map((item) => item.id);
const settle = () => jest.advanceTimersByTimeAsync(0);

beforeEach(() => {
  jest.useFakeTimers({ now: Date.parse('2027-01-12T05:00:00Z') });
  ids = 0;
  unsent = createUnsent();
  useTogetherStore.setState({ ...useTogetherStore.getInitialState(), userId: 'u1', group: group(), me: { memberId: 'me', muted: false } }, true);
  refresh.mockReset().mockResolvedValue(true);
  api.sendTogetherMessage.mockReset();
  api.getOlderTogether.mockReset();
  onChange.mockReset();
  chat = create();
});
afterEach(() => { chat.setActive(false); jest.useRealTimers(); });

it('shows a message at once and keeps it after a failure', async () => {
  api.sendTogetherMessage.mockRejectedValueOnce(offline());
  const sent = chat.send('  Hello  ');
  expect(chat.state().pending).toEqual([{ clientId: 'c1', body: 'Hello', state: 'sending' }]);
  expect(await sent).toBe('failed');
  expect(chat.state().pending).toEqual([{ clientId: 'c1', body: 'Hello', state: 'failed' }]);
  api.sendTogetherMessage.mockResolvedValueOnce(message(7, { clientId: 'c1', memberId: 'me', body: 'Hello' }));
  chat.retry('c1');
  expect(chat.state().pending[0]!.state).toBe('sending');
  await settle();
  expect(api.sendTogetherMessage.mock.calls).toEqual([['c1', 'Hello'], ['c1', 'Hello']]);
  expect(chat.state().pending).toEqual([]);
  expect(messages()).toEqual([7]);
  // Messages other people sent before this one are still to be fetched.
  expect(useTogetherStore.getState().cursor).toBe(0);
});

it('sends in the order they were written, and nothing empty', async () => {
  let first: (value: TogetherMessage) => void = () => undefined;
  api.sendTogetherMessage.mockImplementationOnce(() => new Promise((resolve) => { first = resolve; })).mockResolvedValue(message(2));
  void chat.send('one'); void chat.send('two'); void chat.send('   ');
  await settle();
  expect(api.sendTogetherMessage).toHaveBeenCalledTimes(1);
  first(message(1));
  await settle();
  expect(api.sendTogetherMessage.mock.calls).toEqual([['c1', 'one'], ['c2', 'two']]);
  expect(messages()).toEqual([1, 2]);
});

it('hands a refused text back instead of offering a retry', async () => {
  api.sendTogetherMessage.mockRejectedValue(new BackendError(400, 'TOGETHER_TEXT_REFUSED', ''));
  expect(await chat.send('www.example.com')).toBe('refused');
  expect(chat.state()).toEqual({ pending: [], problem: 'refused' });
  api.sendTogetherMessage.mockResolvedValue(message(1));
  expect(await chat.send('ok')).toBe('sent');
  expect(chat.state().problem).toBeNull();
});

it('still shows an unsent message after the chat was closed and opened again', async () => {
  api.sendTogetherMessage.mockRejectedValueOnce(offline());
  await chat.send('Hello');
  let answer: (value: TogetherMessage) => void = () => undefined;
  api.sendTogetherMessage.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
  void chat.send('Second');
  await settle();
  chat.setActive(false);
  chat = create();
  expect(chat.state().pending).toEqual([{ clientId: 'c1', body: 'Hello', state: 'failed' }, { clientId: 'c2', body: 'Second', state: 'sending' }]);
  // The new screen hears about an answer to what the old one sent.
  onChange.mockClear();
  answer(message(3, { clientId: 'c2', memberId: 'me', body: 'Second' }));
  await settle();
  expect(onChange).toHaveBeenCalled();
  expect(chat.state().pending).toEqual([{ clientId: 'c1', body: 'Hello', state: 'failed' }]);
});

it('never shows or sends an unsent message for another account', async () => {
  let answer: (value: TogetherMessage) => void = () => undefined;
  api.sendTogetherMessage.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
  void chat.send('one'); void chat.send('two');
  await settle();
  // The same group, somebody else on this phone.
  useTogetherStore.setState({ userId: 'u2' });
  answer(message(1));
  await settle();
  expect(api.sendTogetherMessage).toHaveBeenCalledTimes(1);
  expect(messages()).toEqual([]);
  expect(chat.state().pending).toEqual([]);
  useTogetherStore.setState({ userId: 'u1' });
  expect(chat.state().pending).toEqual([{ clientId: 'c2', body: 'two', state: 'failed' }]);
});

it('drops unsent messages when the group changes', async () => {
  api.sendTogetherMessage.mockRejectedValue(offline());
  await chat.send('Hello');
  useTogetherStore.setState({ group: group('g2') });
  expect(chat.state().pending).toEqual([]);
});

it('asks every 4 seconds, then every 15, and stops in the background', async () => {
  chat.setActive(true);
  await settle();
  expect(refresh).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(4000);
  expect(refresh).toHaveBeenCalledTimes(2);
  await jest.advanceTimersByTimeAsync(56_000);
  const quick = refresh.mock.calls.length;
  expect(quick).toBe(16);
  await jest.advanceTimersByTimeAsync(14_000);
  expect(refresh).toHaveBeenCalledTimes(quick);
  await jest.advanceTimersByTimeAsync(1000);
  expect(refresh).toHaveBeenCalledTimes(quick + 1);
  chat.setActive(false);
  await jest.advanceTimersByTimeAsync(120_000);
  expect(refresh).toHaveBeenCalledTimes(quick + 1);
});

it('asks quickly again after a new message', async () => {
  chat.setActive(true);
  await jest.advanceTimersByTimeAsync(75_000);
  refresh.mockImplementationOnce(async () => { useTogetherStore.setState({ messages: [message(1)] }); return true; });
  await jest.advanceTimersByTimeAsync(15_000);
  refresh.mockClear();
  await jest.advanceTimersByTimeAsync(4000);
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('fetches on a push only while it is open', async () => {
  chat.pushed();
  await settle();
  expect(refresh).not.toHaveBeenCalled();
  chat.setActive(true);
  await settle();
  chat.pushed();
  await settle();
  expect(refresh).toHaveBeenCalledTimes(2);
  // One timer, not two.
  await jest.advanceTimersByTimeAsync(4000);
  expect(refresh).toHaveBeenCalledTimes(3);
});

it('marks messages as seen only while it is open', async () => {
  useTogetherStore.setState({ messages: [message(5)] });
  expect(useTogetherStore.getState().seenId).toBe(0);
  chat.setActive(true);
  expect(useTogetherStore.getState().seenId).toBe(5);
  refresh.mockImplementationOnce(async () => { useTogetherStore.setState({ messages: [message(5), message(9)] }); return true; });
  await jest.advanceTimersByTimeAsync(4000);
  expect(useTogetherStore.getState().seenId).toBe(9);
});

it('says when there is no connection, and stops saying it', async () => {
  refresh.mockResolvedValueOnce(false);
  chat.setActive(true);
  await settle();
  expect(chat.state().problem).toBe('offline');
  await jest.advanceTimersByTimeAsync(4000);
  expect(chat.state().problem).toBeNull();
});

it('loads older messages once at a time', async () => {
  useTogetherStore.setState({ messages: [message(50)], hasOlder: true });
  api.getOlderTogether.mockResolvedValue({ messages: [message(48), message(49)], more: false });
  await Promise.all([chat.loadOlder(), chat.loadOlder()]);
  expect(api.getOlderTogether.mock.calls).toEqual([[50]]);
  expect(messages()).toEqual([48, 49, 50]);
  await chat.loadOlder();
  expect(api.getOlderTogether).toHaveBeenCalledTimes(1);
});

import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendError } from '../../backend/client';
import { endTemporaryAccess, startGroupBreak } from '../../protection/controller';
import { captureProductEvent } from '../../analytics/productAnalytics';
import { useAccountStore } from '../../../store/accountStore';
import { useAppStore } from '../../../store/appStore';
import { useFamilyStore } from '../../../store/familyStore';
import { useProtectionStatusStore } from '../../../store/protectionStatusStore';
import { clearTogether, useTogetherStore } from '../../../store/togetherStore';
import { useWellbeingStore } from '../../../store/wellbeingStore';
import { syncSupportPush } from '../../../features/support/push';
import { turnOffTarget } from '../../../features/protection/turnOffFriction';
import { comeBack, createGroup, flushOutbox, inActiveChallenge, joinGroup, leaveGroup, phoneProtected, protectedApps, refreshTogether, reloadTogether, reportStatus, startTogetherSync, switchGroup, takeGroupBreak } from '../sync';
import type { TogetherView } from '../types';

const mockApi = {
  getTogether: jest.fn(), getTogetherInvite: jest.fn(), createTogether: jest.fn(), joinTogether: jest.fn(), leaveTogether: jest.fn(),
  sendTogetherBreak: jest.fn(), sendTogetherBack: jest.fn(), reportTogetherStatus: jest.fn(),
};
jest.mock('../../../config/release', () => ({ ...jest.requireActual('../../../config/release'), TOGETHER_ENABLED: true }));
const mockRelease = jest.requireMock<{ TOGETHER_ENABLED: boolean }>('../../../config/release');
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('react-native-purchases', () => ({ __esModule: true, default: {}, LOG_LEVEL: {}, PACKAGE_TYPE: {}, PURCHASES_ERROR_CODE: {} }));
jest.mock('react-native-purchases-ui', () => ({ __esModule: true, default: {} }));
jest.mock('../../backend/accountSession', () => ({ accountApi: () => mockApi, isBackendConfigured: () => true }));
jest.mock('../../protection/controller', () => ({ startGroupBreak: jest.fn(), endTemporaryAccess: jest.fn() }));
jest.mock('../../../features/support/push', () => ({ syncSupportPush: jest.fn(async () => true) }));
jest.mock('../../analytics/productAnalytics', () => ({ captureProductEvent: jest.fn() }));

const HOUR = 3_600_000, DAY = 24 * HOUR;
const T = Date.parse('2027-01-13T10:00:00Z');
const view = (extra: Partial<TogetherView> = {}, group: object = {}): TogetherView => ({
  serverTime: new Date(Date.now()).toISOString(), me: { memberId: 'me', muted: false }, people: [], messages: [], cursor: 0, more: false, deletedIds: [], blocks: [],
  group: { id: 'g1', name: 'No Reels', code: null, state: 'active', startsAt: new Date(T - DAY).toISOString(), endsAt: new Date(T + 13 * DAY).toISOString(), minPeople: 2, moves: 0, creatorMemberId: 'me', ...group }, ...extra,
});
const offline = () => new BackendError(0, 'NETWORK_ERROR', 'offline');
const outbox = () => useTogetherStore.getState().outbox;
const setBlocked = (blocked: boolean) => useProtectionStatusStore.getState().setStatus({ supported: true, authorized: true, selectedCount: 1, active: blocked, protectedPlatforms: blocked ? ['instagram'] : [] });

beforeEach(async () => {
  jest.useFakeTimers({ now: T });
  mockRelease.TOGETHER_ENABLED = true;
  for (const call of Object.values(mockApi)) call.mockReset().mockResolvedValue(undefined);
  mockApi.getTogether.mockImplementation(async () => view());
  useAccountStore.setState({ ready: true, recoveryRequired: false, user: { id: 'u1', email: null } as never });
  useFamilyStore.setState({ role: 'none' });
  useTogetherStore.setState(useTogetherStore.getInitialState(), true);
  useWellbeingStore.setState(useWellbeingStore.getInitialState(), true);
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setAppEnabled('instagram', true);
  useAppStore.getState().setFilter('instagram', 'reels', true);
  useAppStore.getState().setBlocking('instagram', 'blockNativeApp', true);
  setBlocked(true);
  (startGroupBreak as jest.Mock).mockReset().mockImplementation(async (platform) => {
    const access = { id: `group-${Date.now()}`, platform, startedAt: Date.now(), endsAt: Date.now() + DAY, kind: 'group' as const };
    useWellbeingStore.getState().setTemporary(access);
    return access;
  });
  (endTemporaryAccess as jest.Mock).mockReset().mockImplementation(async () => { useWellbeingStore.getState().setTemporary(null); });
  await refreshTogether();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

it('opens the app first and sends the text later when offline', async () => {
  mockApi.sendTogetherBreak.mockRejectedValue(offline());
  await takeGroupBreak('instagram', 'I need a day');
  expect(startGroupBreak).toHaveBeenCalledWith('instagram');
  expect(outbox()).toHaveLength(1);
  expect(captureProductEvent).toHaveBeenCalledWith('together_break_taken');
  jest.setSystemTime(T + 2 * HOUR);
  mockApi.sendTogetherBreak.mockResolvedValue({});
  expect(await flushOutbox()).toBe(true);
  expect(mockApi.sendTogetherBreak).toHaveBeenLastCalledWith({ groupId: 'g1', breakId: expect.stringMatching(/^[0-9a-f-]{36}$/), secondsAgo: 7200, body: 'I need a day' });
  expect(outbox()).toEqual([]);
});

it('sends a waiting break by itself once the connection is back, while the app stays open', async () => {
  const stop = startTogetherSync();
  mockApi.sendTogetherBreak.mockRejectedValue(offline());
  await takeGroupBreak('instagram', 'I need a day');
  await jest.advanceTimersByTimeAsync(60_000);
  expect(outbox()).toHaveLength(1);
  mockApi.sendTogetherBreak.mockClear().mockResolvedValue({});
  await jest.advanceTimersByTimeAsync(15_000);
  expect(mockApi.sendTogetherBreak).toHaveBeenCalledTimes(1);
  expect(outbox()).toEqual([]);
  await jest.advanceTimersByTimeAsync(60_000);
  expect(mockApi.sendTogetherBreak).toHaveBeenCalledTimes(1);
  stop();
});

it('does not pile up tries while one is still waiting for an answer, and stops with the app', async () => {
  const stop = startTogetherSync();
  let fail = (_: unknown) => {};
  mockApi.sendTogetherBreak.mockImplementation(() => new Promise((_, reject) => { fail = reject; }));
  await takeGroupBreak('instagram', 'I need a day');
  await jest.advanceTimersByTimeAsync(60_000);
  expect(mockApi.sendTogetherBreak).toHaveBeenCalledTimes(1);
  fail(offline());
  await jest.advanceTimersByTimeAsync(0);
  expect(mockApi.sendTogetherBreak).toHaveBeenCalledTimes(1);
  stop();
  await jest.advanceTimersByTimeAsync(60_000);
  expect(mockApi.sendTogetherBreak).toHaveBeenCalledTimes(1);
});

it('sends nothing when the phone refuses the break', async () => {
  (startGroupBreak as jest.Mock).mockRejectedValue(new Error('strictActive'));
  await expect(takeGroupBreak('instagram', 'text')).rejects.toThrow('strictActive');
  expect(outbox()).toEqual([]);
  expect(useTogetherStore.getState().localBreak).toBeNull();
  expect(mockApi.sendTogetherBreak).not.toHaveBeenCalled();
});

it('keeps the order, and drops only what the server refuses', async () => {
  mockApi.sendTogetherBreak.mockRejectedValue(new BackendError(503, 'DATABASE_UNAVAILABLE', ''));
  await takeGroupBreak('instagram', 'text');
  jest.setSystemTime(T + HOUR);
  await comeBack();
  leaveGroup();
  await flushOutbox();
  expect(outbox().map((item) => item.type)).toEqual(['break', 'back', 'leave']);
  expect(mockApi.leaveTogether).not.toHaveBeenCalled();
  mockApi.sendTogetherBreak.mockRejectedValue(new BackendError(409, 'TOGETHER_BREAK_RUNNING', ''));
  expect(await flushOutbox()).toBe(true);
  expect(mockApi.sendTogetherBack).toHaveBeenCalledTimes(1);
  expect(mockApi.leaveTogether).toHaveBeenCalledWith('g1');
});

it('leaves at once, and an old leave names the old group', async () => {
  mockApi.leaveTogether.mockRejectedValue(offline());
  leaveGroup();
  expect(useTogetherStore.getState().group).toBeNull();
  expect(inActiveChallenge()).toBe(false);
  // The server still answers with the old group until the leave arrives: it stays gone here.
  await refreshTogether();
  expect(useTogetherStore.getState().group).toBeNull();
  await expect(createGroup({} as never)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  expect(mockApi.createTogether).not.toHaveBeenCalled();
  mockApi.leaveTogether.mockResolvedValue(undefined);
  mockApi.createTogether.mockResolvedValue(view({}, { id: 'g2', state: 'gathering' }));
  await createGroup({} as never);
  expect(mockApi.leaveTogether).toHaveBeenLastCalledWith('g1');
  expect(useTogetherStore.getState().group?.id).toBe('g2');
});

it('asks for notifications once someone is in a group, and only then', async () => {
  mockApi.joinTogether.mockRejectedValueOnce(new BackendError(409, 'TOGETHER_FULL', ''));
  await expect(joinGroup({} as never)).rejects.toMatchObject({ code: 'TOGETHER_FULL' });
  expect(syncSupportPush).not.toHaveBeenCalled();
  mockApi.createTogether.mockResolvedValue(view({}, { state: 'gathering' }));
  await createGroup({} as never);
  expect(syncSupportPush).toHaveBeenCalledTimes(1);
  expect(syncSupportPush).toHaveBeenCalledWith(true);
});

it('leaves the old group for a new one only when the new one still takes people', async () => {
  const body = { code: 'ABCDEFGH' } as never;
  for (const error of [offline(), new BackendError(409, 'TOGETHER_FULL', '')]) {
    mockApi.getTogetherInvite.mockRejectedValueOnce(error);
    await expect(switchGroup(body)).rejects.toBe(error);
    expect(useTogetherStore.getState().group?.id).toBe('g1');
  }
  expect(mockApi.leaveTogether).not.toHaveBeenCalled();
  mockApi.getTogetherInvite.mockResolvedValue({});
  mockApi.joinTogether.mockResolvedValue(view({}, { id: 'g2', state: 'gathering' }));
  await switchGroup(body);
  expect(mockApi.getTogetherInvite).toHaveBeenLastCalledWith('ABCDEFGH');
  expect(mockApi.leaveTogether).toHaveBeenCalledWith('g1');
  expect(mockApi.leaveTogether.mock.invocationCallOrder[0]).toBeLessThan(mockApi.joinTogether.mock.invocationCallOrder[0]!);
  expect(useTogetherStore.getState().group?.id).toBe('g2');
});

it('turns apps off as usual after leaving offline', () => {
  const target = () => turnOffTarget({ hardMode: false, activeChallenge: inActiveChallenge() });
  mockApi.leaveTogether.mockRejectedValue(offline());
  expect(target()).toBe('break');
  leaveGroup();
  expect(target()).toBe('sheet');
});

it('lists the apps this phone blocks', () => {
  expect(protectedApps()).toEqual(['instagram']);
  setBlocked(false);
  expect(protectedApps()).toEqual([]);
});

it('ignores an answer that was asked for before the person left', async () => {
  let answer: (value: TogetherView) => void = () => undefined;
  mockApi.getTogether.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
  const asked = refreshTogether();
  await Promise.resolve(); await Promise.resolve();
  leaveGroup();
  await flushOutbox();
  answer(view());
  await asked;
  expect(useTogetherStore.getState().group).toBeNull();
});

it('blocks the app again when someone leaves during a break', async () => {
  await takeGroupBreak('instagram', 'text');
  leaveGroup();
  expect(endTemporaryAccess).toHaveBeenCalled();
  expect(useTogetherStore.getState().localBreak).toBeNull();
});

it('reports protected during a break', async () => {
  setBlocked(false);
  expect(phoneProtected()).toBe(false);
  await takeGroupBreak('instagram', 'text');
  expect(phoneProtected()).toBe(true);
});

it('reports the status when it changes or once an hour', async () => {
  await reportStatus();
  await reportStatus();
  expect(mockApi.reportTogetherStatus.mock.calls).toEqual([[true]]);
  setBlocked(false);
  await reportStatus();
  expect(mockApi.reportTogetherStatus).toHaveBeenLastCalledWith(false);
  jest.setSystemTime(T + HOUR + 1);
  await reportStatus();
  expect(mockApi.reportTogetherStatus).toHaveBeenCalledTimes(3);
  useProtectionStatusStore.setState({ checked: false });
  jest.setSystemTime(T + 9 * HOUR);
  await reportStatus();
  expect(mockApi.reportTogetherStatus).toHaveBeenCalledTimes(3);
});

it('adds one "back" when the break ended without the app', async () => {
  const stop = startTogetherSync();
  await takeGroupBreak('instagram', 'text');
  jest.setSystemTime(T + DAY + HOUR);
  useWellbeingStore.getState().setTemporary(null);
  useWellbeingStore.getState().setTemporary(null);
  await flushOutbox();
  expect(mockApi.sendTogetherBack).toHaveBeenCalledTimes(1);
  expect(useTogetherStore.getState().localBreak).toBeNull();
  stop();
});

it('says nothing about coming back when the phone could not block again', async () => {
  const stop = startTogetherSync();
  await takeGroupBreak('instagram', 'text');
  // The controller clears the break, fails, and puts it back.
  (endTemporaryAccess as jest.Mock).mockImplementation(async () => {
    const open = useWellbeingStore.getState().temporary;
    useWellbeingStore.getState().setTemporary(null);
    useWellbeingStore.getState().setTemporary(open);
    throw new Error('nativeUnavailable');
  });
  await expect(comeBack()).rejects.toThrow('nativeUnavailable');
  await flushOutbox();
  expect(mockApi.sendTogetherBack).not.toHaveBeenCalled();
  expect(useTogetherStore.getState().localBreak).not.toBeNull();
  stop();
});

it('never throws and keeps the group when the server is down', async () => {
  mockApi.getTogether.mockRejectedValue(offline());
  await expect(refreshTogether()).resolves.toBe(false);
  expect(useTogetherStore.getState().group?.id).toBe('g1');
  expect(inActiveChallenge()).toBe(true);
});

it('asks again at most as often as wanted', async () => {
  await refreshTogether({ maxAgeMs: 60_000 });
  expect(mockApi.getTogether).not.toHaveBeenCalled();
  jest.setSystemTime(T + 61_000);
  await refreshTogether({ maxAgeMs: 60_000 });
  expect(mockApi.getTogether).toHaveBeenCalledTimes(1);
});

it('uses the server clock, not the phone clock', async () => {
  // This phone is 20 days ahead; the challenge is on day 2.
  mockApi.getTogether.mockResolvedValue(view({ serverTime: new Date(T).toISOString() }));
  jest.setSystemTime(T + 20 * DAY);
  await refreshTogether();
  expect(inActiveChallenge()).toBe(true);
});

it('reads everything that is new, and starts over in another group', async () => {
  const message = (id: number) => ({ id, clientId: null, memberId: 'b', name: 'Bek', kind: 'text' as const, body: `m${id}`, startsAt: null, createdAt: '' });
  mockApi.getTogether.mockResolvedValueOnce(view({ messages: [message(1)], cursor: 1 }));
  await refreshTogether();
  mockApi.getTogether.mockResolvedValueOnce(view({ messages: [message(2)], cursor: 2, more: true })).mockResolvedValueOnce(view({ messages: [message(3)], cursor: 3 }));
  await refreshTogether();
  expect(mockApi.getTogether.mock.calls.map(([after]) => after)).toEqual([0, 1, 2]);
  expect(useTogetherStore.getState().messages.map((item) => item.id)).toEqual([1, 2, 3]);
  mockApi.getTogether.mockResolvedValueOnce(view({ messages: [], cursor: 3 }, { id: 'g2' })).mockResolvedValueOnce(view({ messages: [message(9)], cursor: 9 }, { id: 'g2' }));
  useTogetherStore.setState({ seenId: 3 });
  await refreshTogether();
  expect(mockApi.getTogether).toHaveBeenLastCalledWith(0);
  expect(useTogetherStore.getState()).toMatchObject({ cursor: 9, seenId: 0, messages: [{ id: 9 }] });
});

it('loads the messages again after someone is blocked', async () => {
  const message = (id: number) => ({ id, clientId: null, memberId: 'b', name: 'Bek', kind: 'text' as const, body: `m${id}`, startsAt: null, createdAt: '' });
  mockApi.getTogether.mockResolvedValueOnce(view({ messages: [message(1), message(2)], cursor: 2 }));
  await refreshTogether();
  useTogetherStore.setState({ seenId: 2 });
  // An answer asked for before the block must not bring the messages back.
  let late: (value: TogetherView) => void = () => undefined;
  mockApi.getTogether.mockImplementationOnce(() => new Promise((resolve) => { late = resolve; })).mockResolvedValueOnce(view({ messages: [message(2)], cursor: 2 }));
  const before = refreshTogether();
  await Promise.resolve();
  expect(await reloadTogether()).toBe(true);
  late(view({ messages: [message(3)], cursor: 3 }));
  await before;
  expect(mockApi.getTogether).toHaveBeenLastCalledWith(0);
  expect(useTogetherStore.getState()).toMatchObject({ messages: [{ id: 2 }], seenId: 2, cursor: 2 });
});

it("keeps another account's outbox to itself", async () => {
  mockApi.leaveTogether.mockRejectedValue(offline());
  leaveGroup();
  await flushOutbox();
  clearTogether();
  useAccountStore.setState({ user: { id: 'u2', email: null } as never });
  mockApi.leaveTogether.mockReset().mockResolvedValue(undefined);
  expect(await flushOutbox()).toBe(true);
  expect(mockApi.leaveTogether).not.toHaveBeenCalled();
  useAccountStore.setState({ user: { id: 'u1', email: null } as never });
  await flushOutbox();
  expect(mockApi.leaveTogether).toHaveBeenCalledWith('g1');
});

it('forgets the group of the person who used this phone before', async () => {
  const stop = startTogetherSync();
  mockApi.getTogether.mockResolvedValue({ ...view(), group: null, me: null });
  useAccountStore.setState({ user: { id: 'u2', email: null } as never });
  expect(useTogetherStore.getState().group).toBeNull();
  expect(useTogetherStore.getState().userId).toBe('u2');
  stop();
});

it('does nothing with the switch off, signed out or on a supervised phone', async () => {
  const quiet = async () => {
    const stop = startTogetherSync();
    await refreshTogether(); await reportStatus();
    stop();
    for (const call of Object.values(mockApi)) expect(call).not.toHaveBeenCalled();
    expect(inActiveChallenge()).toBe(false);
  };
  mockRelease.TOGETHER_ENABLED = false; await quiet();
  mockRelease.TOGETHER_ENABLED = true;
  useFamilyStore.setState({ role: 'child' }); await quiet();
  useFamilyStore.setState({ role: 'none' });
  useAccountStore.setState({ user: null }); await quiet();
});

it('says once that a group started and finished', async () => {
  mockApi.getTogether.mockResolvedValueOnce(view({}, { state: 'gathering' })).mockResolvedValueOnce(view()).mockResolvedValueOnce(view()).mockResolvedValue(view({}, { state: 'finished' }));
  for (let index = 0; index < 5; index++) await refreshTogether();
  expect((captureProductEvent as jest.Mock).mock.calls).toEqual([['together_started'], ['together_finished']]);
});

it('writes no message text to storage', async () => {
  mockApi.getTogether.mockResolvedValue(view({ messages: [{ id: 1, clientId: null, memberId: 'b', name: 'Bek', kind: 'text', body: 'private words', startsAt: null, createdAt: '' }], cursor: 1 }));
  await refreshTogether();
  const saved = await AsyncStorage.getItem('focusup-together-v1');
  expect(saved).toContain('No Reels');
  expect(saved).not.toContain('private words');
  expect(Object.keys(JSON.parse(saved!).state)).not.toContain('messages');
});

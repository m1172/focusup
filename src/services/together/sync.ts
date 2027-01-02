import * as Crypto from 'expo-crypto';
import { AppState } from 'react-native';
import { TOGETHER_ENABLED } from '../../config/release';
import { AVAILABLE_APPS } from '../../features/apps/catalog';
import { isRealAppBlocked } from '../../features/protection/nativeAppSetup';
import { syncSupportPush } from '../../features/support/push';
import { useAccountStore } from '../../store/accountStore';
import { useAppStore } from '../../store/appStore';
import { isFamilyDevice } from '../../store/familyStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { clearTogether, useTogetherStore, type OutboxItem } from '../../store/togetherStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import type { SocialAppId } from '../../types/app';
import { captureProductEvent } from '../analytics/productAnalytics';
import { accountApi, isBackendConfigured } from '../backend/accountSession';
import { BackendError } from '../backend/client';
import { endTemporaryAccess, startGroupBreak } from '../protection/controller';
import { runningGroupBreak, shortVideoBlockedApps } from '../protection/engine';
import { mergeTogether, phaseAt } from './logic';
import type { CreateTogetherBody, JoinTogetherBody, TogetherView } from './types';

/**
 * Keeps this phone and the group in step. The phone always acts first and tells the group afterwards, so nothing here
 * can keep someone from using OwnMinute: requests that fail wait in the outbox, and a refresh that fails keeps the last answer.
 */
const HOUR = 3_600_000;
const FOREGROUND_AGE = 15_000;
/** How often something that could not be sent is tried again while the app is open. */
const RETRY_EVERY = 15_000;

/** The signed-in person, or null when groups are off, nobody is signed in or a parent supervises this phone. */
function activeUser(): string | null {
  const { user, recoveryRequired } = useAccountStore.getState();
  return TOGETHER_ENABLED && isBackendConfigured() && user && !recoveryRequired && !isFamilyDevice() ? user.id : null;
}
/** Makes the saved group belong to this person; another person's group is forgotten. */
function adopt(userId: string) {
  const owner = useTogetherStore.getState().userId;
  if (owner === userId) return;
  if (owner) { clearTogether(); epoch++; }
  useTogetherStore.setState({ userId });
}
/** The server's clock. */
export const togetherNow = () => Date.now() + useTogetherStore.getState().clockOffset;

/** Goes up whenever this phone changes the group itself, so an answer asked for earlier is ignored. */
let epoch = 0;

// --- Outbox ---

function send(item: OutboxItem): Promise<unknown> {
  const secondsAgo = (at: number) => Math.max(0, Math.round((Date.now() - at) / 1000));
  const api = accountApi();
  if (item.type === 'break') return api.sendTogetherBreak({ groupId: item.groupId, breakId: item.id, secondsAgo: secondsAgo(item.startedAt), body: item.body });
  if (item.type === 'back') return api.sendTogetherBack({ groupId: item.groupId, breakId: item.id, secondsAgo: secondsAgo(item.endedAt) });
  return api.leaveTogether(item.groupId);
}
async function flushOnce(): Promise<boolean> {
  for (;;) {
    const userId = activeUser();
    const item = useTogetherStore.getState().outbox.find((entry) => entry.userId === userId);
    if (!item) return true;
    try { await send(item); }
    // Refused for good: it can never succeed, and must not hold back what comes after it.
    catch (error) { if (!(error instanceof BackendError && [400, 403, 404, 409].includes(error.status))) return false; }
    useTogetherStore.setState((state) => ({ outbox: state.outbox.filter((entry) => entry !== item) }));
  }
}
let running: Promise<boolean> | null = null;
let waiting: Promise<boolean> | null = null;
/** Sends what waits, oldest first. True when nothing of this person is left. */
export function flushOutbox(): Promise<boolean> {
  if (!running) {
    running = flushOnce().finally(() => { running = null; });
    return running;
  }
  waiting ??= running.then(() => { waiting = null; return flushOutbox(); });
  return waiting;
}
function add(item: OutboxItem) {
  useTogetherStore.setState((state) => ({ outbox: [...state.outbox, item] }));
  void flushOutbox();
}

// --- What the server knows ---

function apply(view: TogetherView, fromStart: boolean) {
  const state = useTogetherStore.getState();
  const same = Boolean(view.group && view.group.id === state.group?.id);
  if (same) {
    const before = state.group!.state, now = view.group!.state;
    if (before === 'gathering' && (now === 'active' || now === 'finished')) captureProductEvent('together_started');
    if ((before === 'gathering' || before === 'active') && now === 'finished') captureProductEvent('together_finished');
  }
  useTogetherStore.setState({
    group: view.group, me: view.me, people: view.people, blocks: view.blocks,
    clockOffset: Date.parse(view.serverTime) - Date.now(),
    messages: mergeTogether(same ? state.messages : [], view), cursor: view.cursor,
    // Asked from the start, `more` means older messages exist; after a cursor it means newer ones do.
    hasOlder: fromStart ? view.more : state.hasOlder,
    refreshedAt: Date.now(),
    ...(same ? {} : { seenId: 0, lastStatus: null }),
  });
}

const leaving = (userId: string) => useTogetherStore.getState().outbox.filter((item) => item.userId === userId && item.type === 'leave').map((item) => item.groupId);

async function load(userId: string) {
  const asked = epoch;
  for (let page = 0; page < 20; page++) {
    const left = leaving(userId);
    const { cursor, group } = useTogetherStore.getState();
    let after = cursor;
    let view = await accountApi().getTogether(after);
    if (after > 0 && view.group && view.group.id !== group?.id) { after = 0; view = await accountApi().getTogether(0); }
    if (epoch !== asked || activeUser() !== userId) return;
    if (view.group && [...left, ...leaving(userId)].includes(view.group.id)) return;
    apply(view, after === 0);
    if (after === 0 || !view.more) return;
  }
}
let loading: { epoch: number; work: Promise<boolean> } | null = null;
/** Asks for news. Never throws: without a connection the last known group stays, and the answer is false. */
export async function refreshTogether({ maxAgeMs = 0 }: { maxAgeMs?: number } = {}): Promise<boolean> {
  const userId = activeUser();
  if (!userId) return false;
  adopt(userId);
  const { refreshedAt, outbox } = useTogetherStore.getState();
  const age = Date.now() - refreshedAt;
  if (age >= 0 && age < maxAgeMs) return true;
  if (loading?.epoch === epoch) return loading.work;
  const mine = { epoch, work: (async () => {
    try {
      if (outbox.some((item) => item.userId === userId)) await flushOutbox();
      await load(userId);
      return true;
    } catch { return false; /* The last answer stays. */ }
  })() };
  loading = mine;
  const answered = await mine.work;
  if (loading === mine) loading = null;
  return answered;
}
/** Forgets the messages and asks for them again: after a block or an unblock the server shows other ones. */
export function reloadTogether(): Promise<boolean> {
  epoch++;
  useTogetherStore.setState({ messages: [], cursor: 0, hasOlder: false });
  return refreshTogether();
}

/** An old "leave" must arrive first, or the server says this person is still in a group. */
async function enter(event: 'together_created' | 'together_joined', ask: () => Promise<TogetherView>) {
  const userId = activeUser();
  if (!userId) throw new BackendError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
  adopt(userId);
  if (!await flushOutbox()) throw new BackendError(0, 'NETWORK_ERROR', 'Unable to reach the server.');
  const view = await ask();
  if (activeUser() !== userId) return;
  epoch++;
  apply(view, true);
  useTogetherStore.setState({ pendingInvite: null });
  captureProductEvent(event);
  void reportStatus();
  // Someone who never writes also has to hear that the group starts, or that a friend takes a break. Asks once per phone.
  void syncSupportPush(true).catch(() => undefined);
}
export const createGroup = (body: CreateTogetherBody) => enter('together_created', () => accountApi().createTogether(body));
export const joinGroup = (body: JoinTogetherBody) => enter('together_joined', () => accountApi().joinTogether(body));

/** Takes effect on this phone at once, also offline. */
export function leaveGroup() {
  const { userId, group, localBreak } = useTogetherStore.getState();
  if (!userId || !group) return;
  epoch++;
  useTogetherStore.setState({ group: null, me: null, people: [], blocks: [], messages: [], cursor: 0, hasOlder: false, seenId: 0, localBreak: null, lastStatus: null });
  // The one-day opening belongs to the group, so the app is blocked again.
  if (localBreak && runningGroupBreak(useWellbeingStore.getState().temporary)?.id === localBreak.accessId) void endTemporaryAccess().catch(() => undefined);
  add({ userId, groupId: group.id, type: 'leave' });
}

/** One group at a time. Asks about the new group first, so nobody loses their group to a dead connection or a full one. */
export async function switchGroup(body: JoinTogetherBody): Promise<void> {
  await accountApi().getTogetherInvite(body.code);
  leaveGroup();
  await joinGroup(body);
}

/** True while this person's 14 days run. Uses only what the phone already knows. */
export function inActiveChallenge(): boolean {
  const { userId, group } = useTogetherStore.getState();
  return Boolean(group && userId && userId === activeUser() && phaseAt(group, togetherNow()) === 'active');
}

// --- Breaks ---

/** Opens the app for a day, then tells the group. Throws what `startGroupBreak` throws, and then nothing is sent. */
export async function takeGroupBreak(app: SocialAppId, body: string): Promise<void> {
  const { userId, group } = useTogetherStore.getState();
  if (!userId || !group || !inActiveChallenge()) throw new Error('noChallenge');
  const access = await startGroupBreak(app);
  const id = Crypto.randomUUID();
  useTogetherStore.setState({ localBreak: { id, groupId: group.id, app, accessId: access.id, endsAt: access.endsAt } });
  add({ userId, groupId: group.id, type: 'break', id, app, startedAt: access.startedAt, body });
  captureProductEvent('together_break_taken');
}

/** True while `comeBack` blocks the app again: the opening is gone for a moment even when that fails. */
let ending = false;
/** However the opening ended (its day passed, Hard Mode, the person), the group hears it once. */
function settleBreak() {
  const { userId, localBreak } = useTogetherStore.getState();
  if (!userId || !localBreak || ending || runningGroupBreak(useWellbeingStore.getState().temporary)?.id === localBreak.accessId) return;
  useTogetherStore.setState({ localBreak: null });
  add({ userId, groupId: localBreak.groupId, type: 'back', id: localBreak.id, endedAt: Math.min(Date.now(), localBreak.endsAt) });
}
/** Ends the break early. Throws when the phone cannot block the app again; the break then goes on. */
export async function comeBack(): Promise<void> {
  ending = true;
  try { await endTemporaryAccess(); } finally { ending = false; }
  settleBreak();
}

// --- Whether this phone still blocks ---

/** The apps whose real app is blocked right now. */
export function protectedApps(): SocialAppId[] {
  const { apps } = useAppStore.getState();
  const { status, checked } = useProtectionStatusStore.getState();
  const switches = shortVideoBlockedApps(apps);
  return AVAILABLE_APPS.filter((id) => apps[id].enabled && isRealAppBlocked(id, switches.includes(id), status, checked));
}
/** A group break counts as protected: the group already sees the break itself. */
export function phoneProtected(): boolean {
  return Boolean(runningGroupBreak(useWellbeingStore.getState().temporary)) || protectedApps().length > 0;
}
/** Tells the group when it changes, and once an hour so the group knows this phone is alive. */
export async function reportStatus(): Promise<void> {
  const { userId, group, lastStatus } = useTogetherStore.getState();
  if (!group || !userId || userId !== activeUser() || !useProtectionStatusStore.getState().checked) return;
  if (['finished', 'closed'].includes(phaseAt(group, togetherNow()))) return;
  const value = phoneProtected(), age = lastStatus ? Date.now() - lastStatus.at : Infinity;
  if (lastStatus?.value === value && age >= 0 && age < HOUR) return;
  const report = { value, at: Date.now() };
  // Saved before sending, so the many store changes around it do not send it twice.
  useTogetherStore.setState({ lastStatus: report });
  try { await accountApi().reportTogetherStatus(value); }
  catch { if (useTogetherStore.getState().lastStatus === report) useTogetherStore.setState({ lastStatus: null }); }
}

/** Runs while the app is open; `_layout.tsx` starts it. */
export function startTogetherSync(): () => void {
  if (!TOGETHER_ENABLED) return () => undefined;
  const catchUp = (maxAgeMs: number) => {
    if (!activeUser()) return;
    settleBreak();
    void flushOutbox();
    void refreshTogether({ maxAgeMs }).then(reportStatus);
  };
  let stops: (() => void)[] = [];
  const begin = () => {
    const listener = AppState.addEventListener('change', (next) => { if (next === 'active') catchUp(FOREGROUND_AGE); });
    // Nothing tells the app that the connection is back, so what waits is simply tried again.
    const retry = setInterval(() => {
      const userId = activeUser();
      if (!running && AppState.currentState !== 'background' && useTogetherStore.getState().outbox.some((item) => item.userId === userId)) void flushOutbox();
    }, RETRY_EVERY);
    stops = [
      () => clearInterval(retry),
      () => listener.remove(),
      useAccountStore.subscribe(() => { const userId = activeUser(); if (userId && userId !== useTogetherStore.getState().userId) { adopt(userId); catchUp(0); } }),
      useWellbeingStore.subscribe(() => { settleBreak(); void reportStatus(); }),
      useProtectionStatusStore.subscribe(() => { void reportStatus(); }),
      useAppStore.subscribe(() => { void reportStatus(); }),
    ];
    catchUp(0);
  };
  // The saved group is read first: without it a running break would be forgotten.
  if (useTogetherStore.persist.hasHydrated()) begin();
  else stops = [useTogetherStore.persist.onFinishHydration(() => { stops.forEach((stop) => stop()); begin(); })];
  return () => stops.forEach((stop) => stop());
}

import * as SecureStore from 'expo-secure-store';
import { protectionBridge } from '../protection/nativeBridge';
import { useInstagramAccountsStore, type InstagramAccountSlot } from '../../store/instagramAccountsStore';
import { currentSupervisionRules } from '../../store/familyStore';
import { familySingleAccount } from '../family/resolver';

/**
 * OwnMinute's Instagram account switcher. Instagram's website keeps one sign-in at a time, so each account's
 * sign-in cookies are saved in the secure store and swapped back in when the user switches.
 */
export const MAX_INSTAGRAM_ACCOUNTS = 10;
export const INSTAGRAM_HOME = 'https://www.instagram.com/';
export const INSTAGRAM_LOGIN = 'https://www.instagram.com/accounts/login/';
const DOMAIN = 'instagram.com';
/** OwnMinute Family: the parent allowed one account, so nothing here adds or switches to another. */
export const instagramAccountsLocked = () => familySingleAccount(currentSupervisionRules());
/** Some iOS versions refuse keychain values above about 2 KB, so a saved sign-in is split into pieces. */
const CHUNK = 1800;
const MAX_CHUNKS = 40;
/** Instagram renews its cookies; the active account's copy is refreshed at most this often. */
const RESAVE_MS = 60_000;

const secureOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
let operations: Promise<unknown> = Promise.resolve();
let generation = 0;
// Only a user-selected legacy entry can be reused after a new login. Never restore its old cookies.
let legacyRetryId: string | undefined;
function serial<T>(operation: () => Promise<T>): Promise<T> { const next = operations.then(operation); operations = next.catch(() => undefined); return next; }
const key = (id: string, part: string | number) => `vaqtim.instagram.${id}.${part}`;
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const store = () => useInstagramAccountsStore.getState();

type Cookie = { name: string; value: string; expires?: number; raw?: string };

function sessionIdentity(json: string): string | null {
  const cookies = JSON.parse(json) as Cookie[];
  const session = cookies.find(cookie => cookie.name === 'sessionid' && cookie.value);
  if (!session) return null;
  const id = cookies.find(cookie => cookie.name === 'ds_user_id')?.value;
  if (!id || !/^\d+$/.test(id)) throw new Error('unknownInstagramAccount');
  return id;
}

function restorable(json: string, accountId?: string) {
  try {
    if (!accountId || sessionIdentity(json) !== accountId) return false;
    return (JSON.parse(json) as Cookie[]).every(cookie => {
      if (cookie.name !== 'sessionid' && cookie.name !== 'ds_user_id') return true;
      const expires = cookie.expires ?? Date.parse(cookie.raw?.match(/;\s*expires=([^;]+)/i)?.[1] ?? '');
      return Number.isNaN(expires) || expires > Date.now();
    });
  } catch { return false; }
}

async function partCount(id: string) {
  const count = Number(await SecureStore.getItemAsync(key(id, 'n')));
  return Number.isInteger(count) && count > 0 && count <= MAX_CHUNKS ? count : 0;
}

async function writeParts(id: string, json: string, previous: number) {
  const parts = Math.ceil(json.length / CHUNK);
  if (parts > MAX_CHUNKS) throw new Error('sessionTooLarge');
  for (let index = 0; index < parts; index++) {
    await SecureStore.setItemAsync(key(id, index), json.slice(index * CHUNK, (index + 1) * CHUNK), secureOptions);
  }
  await SecureStore.setItemAsync(key(id, 'n'), String(parts), secureOptions);
  for (let index = parts; index < previous; index++) await SecureStore.deleteItemAsync(key(id, index));
  return parts;
}

async function readParts(id: string, parts: number): Promise<string | null> {
  if (!parts) return null;
  let json = '';
  for (let index = 0; index < parts; index++) {
    const piece = await SecureStore.getItemAsync(key(id, index));
    if (piece === null) return null;
    json += piece;
  }
  try {
    const saved = JSON.parse(json);
    return saved.version === 2 && typeof saved.cookies === 'string' ? saved.cookies : null;
  } catch { return null; }
}

async function deleteParts(id: string, count: number) {
  if (!count) return;
  // Keep the count until the last deletion so a failed removal can be retried.
  for (let index = 0; index < count; index++) await SecureStore.deleteItemAsync(key(id, index));
  await SecureStore.deleteItemAsync(key(id, 'n'));
}

// Keep the last complete sign-in readable if the OS interrupts a multi-part update.
// The backup count is written last and removed only after the new copy is complete.
async function writeSession(id: string, cookies: string) {
  const backup = `${id}.backup`;
  let protectedParts = await partCount(backup);
  const previous = await partCount(id);
  if (protectedParts && !await readParts(backup, protectedParts)) {
    // Cleanup itself was interrupted after a successful update.
    await deleteParts(backup, protectedParts);
    protectedParts = 0;
  }
  if (!protectedParts && previous) {
    const old = await readParts(id, previous);
    if (old === cookies) return;
    if (old) {
      protectedParts = await writeParts(backup, JSON.stringify({ version: 2, cookies: old }), 0);
    }
  }
  await writeParts(id, JSON.stringify({ version: 2, cookies }), previous);
  await deleteParts(backup, protectedParts);
}

async function readSession(id: string): Promise<string | null> {
  const backup = `${id}.backup`;
  const count = await partCount(backup);
  const previous = await readParts(backup, count);
  return previous ?? readParts(id, await partCount(id));
}

async function deleteSession(id: string) {
  for (const copy of [id, `${id}.backup`]) await deleteParts(copy, await partCount(copy));
}

export const canSwitchInstagramAccounts = () => protectionBridge.canSwitchAccounts();
export const isPendingInstagramAccount = (slot: InstagramAccountSlot) => !slot.username && !slot.accountId;

type Profile = Pick<InstagramAccountSlot, 'username' | 'avatar'>;

/** The inbox can lack a profile tab. Save by native identity even if the page hasn't supplied a name. */
async function rememberSession(json: string, profile?: Profile, now = Date.now(), force = false) {
  const accountId = sessionIdentity(json);
  const { slots, activeId, setSlots } = store();
  const pending = slots.find(isPendingInstagramAccount);
  if (!accountId) {
    if (!profile && activeId && activeId !== pending?.id) setSlots(slots, null);
    return null;
  }
  const existing = slots.find(slot => slot.accountId === accountId);
  const legacy = slots.find(slot => slot.id === legacyRetryId && !slot.accountId);
  const selected = existing ?? pending ?? legacy;
  if (!selected && slots.length >= MAX_INSTAGRAM_ACCOUNTS) throw new Error('instagramAccountLimit');
  // A late message from the old page must not relabel the account we just restored.
  const duplicate = profile && slots.some(slot => slot.accountId && slot.accountId !== accountId
    && slot.username.toLowerCase() === profile.username.toLowerCase());
  const slot = { ...(selected ?? { id: newId(), savedAt: 0, username: '', avatar: '' }), accountId };
  if (legacy && selected === legacy) {
    slot.username = '';
    slot.avatar = '';
  }
  if (profile && !duplicate) {
    slot.username = profile.username;
    slot.avatar = profile.avatar || slot.avatar;
  }
  // A fresh login may replace an expired or incomplete snapshot within the refresh interval.
  if (force || slot.id !== activeId || !slot.savedAt || now - slot.savedAt >= RESAVE_MS) {
    await writeSession(slot.id, json);
    slot.savedAt = now;
  }
  legacyRetryId = undefined;
  if (selected && activeId === slot.id && !pending && slot.username === selected.username
    && slot.avatar === selected.avatar && slot.savedAt === selected.savedAt) return slot.id;
  const next = selected ? slots.map(item => item.id === slot.id ? slot : item) : [...slots, slot];
  setSlots(existing && pending ? next.filter(item => item.id !== pending.id) : next, slot.id);
  return slot.id;
}

function syncAccount(profile?: Profile, now?: number) {
  const expected = generation;
  return serial(async () => {
    if (expected !== generation || !canSwitchInstagramAccounts() || instagramAccountsLocked()) return;
    const json = await protectionBridge.getSiteCookies(DOMAIN);
    if (expected === generation) await rememberSession(json, profile, now);
  });
}

export function refreshInstagramAccount() { return syncAccount(); }
export function instagramAccountDetected(username: string, avatar: string, now = Date.now()) {
  return syncAccount({ username, avatar }, now);
}

async function restore(json: string) {
  if (!await protectionBridge.setSiteCookies(DOMAIN, json)) return false;
  const actual = await protectionBridge.getSiteCookies(DOMAIN);
  const sessionValue = (snapshot: string) => (JSON.parse(snapshot) as Cookie[]).find(cookie => cookie.name === 'sessionid')?.value;
  return sessionIdentity(actual) === sessionIdentity(json) && sessionValue(actual) === sessionValue(json);
}

/** Save before clearing, and put the original cookies back if the new sign-in doesn't take. */
async function changeAccount(target?: InstagramAccountSlot, retryId?: string, beforeClear?: () => void): Promise<boolean> {
  if (!canSwitchInstagramAccounts() || instagramAccountsLocked()) return false;
  const saved = target ? await readSession(target.id) : null;
  const original = await protectionBridge.getSiteCookies(DOMAIN);
  // The browser may already have signed in to the target with fresher cookies.
  if (target && (!saved || !restorable(saved, target.accountId)) && (!target.accountId || sessionIdentity(original) !== target.accountId)) return false;
  const currentId = await rememberSession(original, undefined, Date.now(), true);
  const { slots, setSlots } = store();
  const accounts = slots.filter(slot => !isPendingInstagramAccount(slot));
  if (retryId && !accounts.some(slot => slot.id === retryId && slot.id !== currentId)) return false;
  if (!target && accounts.length >= MAX_INSTAGRAM_ACCOUNTS && !retryId) return false;
  if (instagramAccountsLocked()) return false;
  if (target && currentId === target.id) return true;
  beforeClear?.();
  if (!await protectionBridge.clearSiteData(DOMAIN)) throw new Error('cookieClearFailed');
  legacyRetryId = accounts.find(slot => slot.id === retryId && !slot.accountId)?.id;
  if (target && saved) {
    try {
      if (instagramAccountsLocked() || !await restore(saved)) throw new Error('cookieRestoreFailed');
    } catch (error) {
      // A partial restore can leave the destination's cookies mixed with the original ones.
      setSlots(accounts, null);
      if (await protectionBridge.clearSiteData(DOMAIN) && currentId && await restore(original)) setSlots(accounts, currentId);
      throw error;
    }
    setSlots(accounts, target.id);
  } else if (retryId) {
    // Signing back in to a saved account does not need an eleventh slot.
    setSlots(accounts, null);
  } else {
    const pending = { id: newId(), username: '', avatar: '', savedAt: 0 };
    setSlots([...accounts, pending], pending.id);
  }
  return true;
}

/** Forgets an account that is not in use: its saved sign-in is deleted from this phone. */
async function removeInstagramAccountInternal(id: string): Promise<boolean> {
  const { slots, activeId } = store();
  if (instagramAccountsLocked() || id === activeId || !slots.some((slot) => slot.id === id)) return false;
  await deleteSession(id);
  store().setSlots(store().slots.filter((slot) => slot.id !== id), store().activeId);
  return true;
}

export function switchInstagramAccount(id: string, beforeClear?: () => void) {
  generation++;
  return serial(async () => {
    const target = store().slots.find(slot => slot.id === id);
    return target && id !== store().activeId ? changeAccount(target, undefined, beforeClear) : false;
  });
}
export function addInstagramAccount(retryId?: string, beforeClear?: () => void) {
  generation++;
  return serial(() => changeAccount(undefined, retryId, beforeClear));
}
export function removeInstagramAccount(id: string) { generation++; return serial(() => removeInstagramAccountInternal(id)); }

/** Called after the user confirms clearing OwnMinute data, once the browser is closed. */
export function clearInstagramAccounts() {
  generation++;
  return serial(async () => {
    legacyRetryId = undefined;
    for (const slot of store().slots) await deleteSession(slot.id);
    store().setSlots([], null);
  });
}

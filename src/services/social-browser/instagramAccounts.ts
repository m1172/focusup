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
function serial<T>(operation: () => Promise<T>): Promise<T> { const next = operations.then(operation); operations = next.catch(() => undefined); return next; }
const accountIdentity = (json: string): string | null => { try { const cookies = JSON.parse(json) as Cookie[]; const id = cookies.find(c => c.name === 'ds_user_id')?.value; return id && /^\d+$/.test(id) ? id : null; } catch { return null; } };
const key = (id: string, part: string | number) => `vaqtim.instagram.${id}.${part}`;
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const store = () => useInstagramAccountsStore.getState();

type Cookie = { name: string; value: string; domain: string };
const signedIn = (json: string) => {
  try { return (JSON.parse(json) as Cookie[]).some((cookie) => cookie.name === 'sessionid' && cookie.value.length > 0); } catch { return false; }
};

async function writeSession(id: string, json: string) {
  json = JSON.stringify({ version: 2, cookies: json });
  const parts = Math.ceil(json.length / CHUNK);
  if (parts > MAX_CHUNKS) throw new Error('sessionTooLarge');
  for (let index = 0; index < parts; index++) await SecureStore.setItemAsync(key(id, index), json.slice(index * CHUNK, (index + 1) * CHUNK), secureOptions);
  const previous = Number(await SecureStore.getItemAsync(key(id, 'n'))) || 0;
  await SecureStore.setItemAsync(key(id, 'n'), String(parts), secureOptions);
  for (let index = parts; index < previous; index++) await SecureStore.deleteItemAsync(key(id, index));
}
async function readSession(id: string): Promise<string | null> {
  const parts = Number(await SecureStore.getItemAsync(key(id, 'n'))) || 0;
  if (!parts || parts > MAX_CHUNKS) return null;
  let json = '';
  for (let index = 0; index < parts; index++) {
    const piece = await SecureStore.getItemAsync(key(id, index));
    if (piece === null) return null;
    json += piece;
  }
  try { const saved = JSON.parse(json); return saved.version === 2 && typeof saved.cookies === 'string' ? saved.cookies : null; } catch { return null; }
}
async function deleteSession(id: string) {
  const parts = Number(await SecureStore.getItemAsync(key(id, 'n'))) || 0;
  for (let index = 0; index < Math.min(parts, MAX_CHUNKS); index++) await SecureStore.deleteItemAsync(key(id, index));
  await SecureStore.deleteItemAsync(key(id, 'n'));
}

function update(id: string, change: Partial<InstagramAccountSlot>) {
  const { slots, activeId } = store();
  store().setSlots(slots.map((slot) => slot.id === id ? { ...slot, ...change } : slot), activeId);
}

export const canSwitchInstagramAccounts = () => protectionBridge.canSwitchAccounts();

/** Saves the browser's current Instagram sign-in into the active account. Returns false when nobody is signed in. */
async function saveActiveInstagramSessionInternal(): Promise<boolean> {
  const { activeId } = store();
  if (!activeId || !canSwitchInstagramAccounts()) return false;
  const json = await protectionBridge.getSiteCookies(DOMAIN);
  if (!signedIn(json) || !accountIdentity(json) || store().slots.find(slot => slot.id === activeId)?.accountId !== accountIdentity(json)) return false;
  await writeSession(activeId, json);
  update(activeId, { savedAt: Date.now() });
  return true;
}

/** The page reported who is signed in: keep the account list in step and refresh the saved sign-in. */
export function saveActiveInstagramSession() { return serial(saveActiveInstagramSessionInternal); }
export function instagramAccountDetected(username: string, avatar: string, now = Date.now()) {
  const expected = generation;
  return serial(async () => {
    if (expected !== generation || !canSwitchInstagramAccounts()) return;
    const json = await protectionBridge.getSiteCookies(DOMAIN);
    const accountId = accountIdentity(json);
    if (!accountId || !signedIn(json)) return;
    const { slots, activeId } = store();
    const existing = slots.find(slot => slot.accountId === accountId);
    const pending = slots.find(slot => slot.id === activeId && !slot.username && !slot.accountId);
    const selected = existing ?? pending;
    if (!selected && slots.length >= MAX_INSTAGRAM_ACCOUNTS) return;
    const slot = { ...(selected ?? { id: newId(), savedAt: 0 }), accountId, username, avatar };
    const next = selected ? slots.map(item => item.id === selected.id ? slot : item) : [...slots, slot];
    store().setSlots(existing && pending && pending.id !== existing.id ? next.filter(item => item.id !== pending.id) : next, slot.id);
    if (now - slot.savedAt >= RESAVE_MS) await saveActiveInstagramSessionInternal();
  });
}

/**
 * Saves the browser's sign-in before it is cleared, also when the page has not reported the account yet.
 * Returns it, or null when nobody is signed in. Throws when it cannot be saved, so a sign-in is never thrown away.
 */
async function keepBrowserSignIn(): Promise<string | null> {
  const json = await protectionBridge.getSiteCookies(DOMAIN);
  if (!signedIn(json)) return null;
  if (await saveActiveInstagramSessionInternal()) return json;
  const accountId = accountIdentity(json);
  const { slots, activeId } = store();
  const known = slots.find((slot) => slot.accountId === accountId) ?? slots.find((slot) => slot.id === activeId && !slot.username && !slot.accountId);
  if (!accountId || (!known && slots.length >= MAX_INSTAGRAM_ACCOUNTS)) throw new Error('signInNotSaved');
  const slot = { ...(known ?? { id: newId(), username: '', avatar: '' }), accountId, savedAt: Date.now() };
  await writeSession(slot.id, json);
  store().setSlots(known ? slots.map((item) => item.id === slot.id ? slot : item) : [...slots, slot], slot.id);
  return json;
}

/** Signs the browser in to another saved account. The caller reloads Instagram afterwards. */
async function switchInstagramAccountInternal(id: string): Promise<boolean> {
  const { slots, activeId: leavingId } = store();
  if (id === leavingId || !slots.some((slot) => slot.id === id) || !canSwitchInstagramAccounts() || instagramAccountsLocked()) return false;
  const kept = await keepBrowserSignIn();
  // Read after saving: the browser may already be signed in to this account, with newer cookies than the saved ones.
  const saved = await readSession(id);
  if (!saved || accountIdentity(saved) !== store().slots.find(slot => slot.id === id)?.accountId) return false;
  await protectionBridge.clearSiteData(DOMAIN);
  if (!await protectionBridge.setSiteCookies(DOMAIN, saved)) {
    await protectionBridge.clearSiteData(DOMAIN);
    if (kept) await protectionBridge.setSiteCookies(DOMAIN, kept);
    throw new Error('cookieRestoreFailed');
  }
  // An account that was being added but never finished signing in is dropped.
  store().setSlots(store().slots.filter((slot) => slot.id !== leavingId || slot.username || slot.accountId), id);
  return true;
}

/** Keeps the current sign-in, signs the browser out and adds a new account. The caller opens the login page. */
async function addInstagramAccountInternal(): Promise<boolean> {
  if (store().slots.length >= MAX_INSTAGRAM_ACCOUNTS || !canSwitchInstagramAccounts() || instagramAccountsLocked()) return false;
  // Signed in, but the page has not reported the username yet: that account is not waiting for a sign-in.
  const kept = await keepBrowserSignIn();
  if (store().slots.length >= MAX_INSTAGRAM_ACCOUNTS) return false;
  const pending = store().slots.find((slot) => !slot.username && !slot.accountId);
  if (!kept && pending && pending.id === store().activeId) return true;
  await protectionBridge.clearSiteData(DOMAIN);
  const slot = pending ?? { id: newId(), username: '', avatar: '', savedAt: 0 };
  store().setSlots(pending ? store().slots : [...store().slots, slot], slot.id);
  return true;
}

/** Forgets an account that is not in use: its saved sign-in is deleted from this phone. */
async function removeInstagramAccountInternal(id: string): Promise<boolean> {
  const { slots, activeId } = store();
  if (id === activeId || !slots.some((slot) => slot.id === id)) return false;
  await deleteSession(id);
  store().setSlots(store().slots.filter((slot) => slot.id !== id), store().activeId);
  return true;
}

export function switchInstagramAccount(id: string) { generation++; return serial(() => switchInstagramAccountInternal(id)); }
export function addInstagramAccount() { generation++; return serial(addInstagramAccountInternal); }
export function removeInstagramAccount(id: string) { generation++; return serial(() => removeInstagramAccountInternal(id)); }

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { FEED_APP_PACKAGES, FEED_ONLY_APPS, setRemoteFeedButtons, setRemoteFeedScreens, type AndroidFeedButton, type AndroidFeedButtons, type AndroidFeedScreens } from '../protection/androidFeeds';

/**
 * Android only: the view IDs of the Reels and Shorts screens in the real apps, and of the buttons that open them,
 * fetched from the website so they can be fixed in minutes when Instagram or YouTube changes. It is its own file
 * because builds already in use reject blocker-config.json when it gains a key they do not know.
 */
const FILE_NAME = 'android-feed-screens.json';
const CACHE_KEY = '@focusup/android-feed-screens-v1';
const MAX_RESPONSE_BYTES = 8_192;
const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60_000;
const REQUEST_TIMEOUT_MS = 4_000;
const MIN_REFRESH_INTERVAL_MS = 15 * 60_000;
const MAX_IDS_PER_APP = 8;
const MAX_BUTTONS_PER_APP = 4;
const MAX_BUTTON_CHILD = 11;
export type AndroidFeedFile = { screens: AndroidFeedScreens; /** null: the file has no `buttons`, so the built-in ones stay. */ buttons: AndroidFeedButtons | null };
let initialized = false;
let lastRequestAt = 0;
let requestInFlight: Promise<boolean> | null = null;
let generation = 0;
let requestId = 0;

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isViewId(id: unknown, app: (typeof FEED_ONLY_APPS)[number]): id is string {
  const prefix = FEED_APP_PACKAGES[app] + ':id/';
  return typeof id === 'string' && id.length < 200 && id.startsWith(prefix) && /^[A-Za-z0-9_]+$/.test(id.slice(prefix.length));
}

const COLOUR = /^#[0-9A-Fa-f]{6}$/;
const BUTTON_KEYS = ['id', 'child', 'light', 'dark'];

/** One button to cover: an ID of the app it is for, a small whole number for `child`, and plain #RRGGBB colours. */
function validateButton(value: unknown, app: (typeof FEED_ONLY_APPS)[number]): AndroidFeedButton | null {
  if (!isObject(value) || Object.keys(value).some((key) => !BUTTON_KEYS.includes(key)) || !isViewId(value.id, app)) return null;
  const button: AndroidFeedButton = { id: value.id };
  if (value.child !== undefined) {
    if (typeof value.child !== 'number' || !Number.isInteger(value.child) || value.child < 0 || value.child > MAX_BUTTON_CHILD) return null;
    button.child = value.child;
  }
  for (const key of ['light', 'dark'] as const) {
    const colour = value[key];
    if (colour === undefined) continue;
    if (typeof colour !== 'string' || !COLOUR.test(colour)) return null;
    button[key] = colour;
  }
  return button;
}

/** A list is used only when every ID belongs to the app it is for; anything else rejects the whole file. */
export function validateAndroidFeedFile(value: unknown): AndroidFeedFile | null {
  if (!isObject(value) || Object.keys(value).some((key) => key !== 'schemaVersion' && key !== 'screens' && key !== 'buttons') || value.schemaVersion !== 1 || !isObject(value.screens)) return null;
  const apps: readonly string[] = FEED_ONLY_APPS;
  if (Object.keys(value.screens).some((key) => !apps.includes(key))) return null;
  const screens: AndroidFeedScreens = {};
  for (const app of FEED_ONLY_APPS) {
    const ids = value.screens[app];
    if (ids === undefined) continue;
    if (!Array.isArray(ids) || ids.length > MAX_IDS_PER_APP || !ids.every((id) => isViewId(id, app))) return null;
    screens[app] = [...new Set(ids as string[])];
  }
  if (value.buttons === undefined) return { screens, buttons: null };
  if (!isObject(value.buttons) || Object.keys(value.buttons).some((key) => !apps.includes(key))) return null;
  const buttons: AndroidFeedButtons = {};
  for (const app of FEED_ONLY_APPS) {
    const list = value.buttons[app];
    if (list === undefined) continue;
    if (!Array.isArray(list) || list.length > MAX_BUTTONS_PER_APP) return null;
    const checked = list.map((item) => validateButton(item, app));
    if (checked.some((item) => item === null)) return null;
    buttons[app] = checked as AndroidFeedButton[];
  }
  return { screens, buttons };
}

function applyFile(file: AndroidFeedFile) { setRemoteFeedScreens(file.screens); setRemoteFeedButtons(file.buttons); }

/** The file sits next to blocker-config.json; only https addresses are used. */
export function androidFeedScreensUrl(blockerConfigUrl: string | undefined): string | null {
  if (!blockerConfigUrl) return null;
  try {
    const url = new URL(FILE_NAME, blockerConfigUrl);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch { return null; }
}

function parseCached(raw: string | null): { file: AndroidFeedFile; fetchedAt: number } | null {
  if (!raw || raw.length > MAX_RESPONSE_BYTES * 2) return null;
  try {
    const cached = JSON.parse(raw) as unknown;
    if (!isObject(cached) || typeof cached.fetchedAt !== 'number') return null;
    const file = validateAndroidFeedFile({ schemaVersion: 1, screens: cached.screens, ...(isObject(cached.buttons) ? { buttons: cached.buttons } : {}) });
    return file ? { file, fetchedAt: cached.fetchedAt } : null;
  } catch { return null; }
}

/** Loads the saved list, then asks the website for a newer one. Resolves to true when the list in use changed. */
export async function initializeAndroidFeedScreens(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (initialized) return refreshAndroidFeedScreens();
  initialized = true;
  let changed = false;
  try {
    const cached = parseCached(await AsyncStorage.getItem(CACHE_KEY));
    if (cached && Date.now() - cached.fetchedAt <= CACHE_MAX_AGE_MS) {
      applyFile(cached.file);
      changed = true;
      if (cached.fetchedAt <= Date.now()) lastRequestAt = cached.fetchedAt;
    }
  } catch { /* The built-in list stays in use when the saved copy cannot be read. */ }
  return (await refreshAndroidFeedScreens()) || changed;
}

export function refreshAndroidFeedScreens(): Promise<boolean> {
  if (Platform.OS !== 'android') return Promise.resolve(false);
  if (requestInFlight) return requestInFlight;
  const endpoint = androidFeedScreensUrl(process.env.EXPO_PUBLIC_BLOCKER_CONFIG_URL);
  const now = Date.now();
  if (!endpoint || now - lastRequestAt < MIN_REFRESH_INTERVAL_MS) return Promise.resolve(false);
  lastRequestAt = now;
  const requestedGeneration = generation;
  const id = ++requestId;
  requestInFlight = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) return false;
      const body = await response.text();
      if (body.length > MAX_RESPONSE_BYTES) return false;
      let decoded: unknown;
      try { decoded = JSON.parse(body); } catch { return false; }
      const file = validateAndroidFeedFile(decoded);
      if (!file || requestedGeneration !== generation) return false;
      applyFile(file);
      try { await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ screens: file.screens, ...(file.buttons ? { buttons: file.buttons } : {}), fetchedAt: Date.now() })); } catch { /* The list still works for this run. */ }
      return true;
    } catch { return false; /* Offline: the saved or built-in list stays in use. */ }
    finally { clearTimeout(timer); if (id === requestId) requestInFlight = null; }
  })();
  return requestInFlight;
}

export function resetAndroidFeedScreens() {
  generation += 1; requestId += 1; requestInFlight = null; lastRequestAt = 0; initialized = false; setRemoteFeedScreens(null); setRemoteFeedButtons(null);
}

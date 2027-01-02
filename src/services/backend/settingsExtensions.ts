import type { SocialAppId } from '../../types/app';
import type { CloudBackup, CloudSettings, CloudSettingsExtensions } from './types';

/**
 * Backups made by this build keep the newer settings in `extensions` (backend/src/settingsCompat.ts):
 * grayscale, daily and session limits, and the filters the first backup format doesn't know. The old fields stay exactly
 * as before, so servers that haven't been updated still accept the rest of the backup.
 */
const FIRST_EXTENSION_FILTERS: readonly string[] = ['stories', 'messagesOnly'];
export const EXTENSION_FILTERS: readonly string[] = [...FIRST_EXTENSION_FILTERS, 'searchPosts', 'videoPosts', 'favoritesFeed', 'savedPosts', 'reposts', 'aiPosts', 'searchOnly', 'feedAutoplay', 'friends', 'search'];
const isExtensionFilter = (key: string) => EXTENSION_FILTERS.includes(key);

type Filters = Record<string, boolean>;
const withoutExtensionFilters = (filters: Filters | undefined) => filters ? Object.fromEntries(Object.entries(filters).filter(([key]) => !isExtensionFilter(key))) : filters;

/** Moves the newer filters out of the old fields and adds grayscale and daily limits. */
export function addExtensions(settings: CloudSettings, local: { grayscale: boolean; dailyLimits: Partial<Record<SocialAppId, number>>; sessionLimits?: Partial<Record<SocialAppId, number>>; resetMinute?: number; postLimit?: number }): CloudSettings {
  const filters: NonNullable<CloudSettingsExtensions['filters']> = {};
  const apps = Object.fromEntries(Object.entries(settings.preferences.apps).map(([appId, app]) => {
    const moved = Object.fromEntries(Object.entries(app.filters).filter(([key]) => isExtensionFilter(key)));
    if (Object.keys(moved).length) filters[appId as SocialAppId] = moved;
    return [appId, { ...app, filters: withoutExtensionFilters(app.filters) ?? {} }];
  })) as CloudSettings['preferences']['apps'];
  // Routine filters are copies of an app's filters; the newer ones aren't kept per routine.
  const schedules = settings.preferences.schedules.map((schedule) => schedule.filters
    ? { ...schedule, filters: Object.fromEntries(Object.entries(schedule.filters).map(([appId, value]) => [appId, withoutExtensionFilters(value) ?? {}])) }
    : schedule);
  const extensions: CloudSettingsExtensions = { version: 1, grayscale: local.grayscale, dailyLimits: { ...local.dailyLimits } };
  if (local.sessionLimits && Object.keys(local.sessionLimits).length) extensions.sessionLimits = { ...local.sessionLimits };
  if (local.resetMinute !== undefined) extensions.resetMinute = local.resetMinute;
  if (local.postLimit !== undefined) extensions.postLimit = local.postLimit;
  if (Object.keys(filters).length) extensions.filters = filters;
  return { ...settings, preferences: { ...settings.preferences, apps, schedules }, extensions };
}

/** The settings a backup restores, with its extensions put back into the app filters. Null fields mean "keep what's on the phone". */
export function readExtensions(settings: CloudSettings) {
  const extensions = settings.extensions;
  const apps = Object.fromEntries(Object.entries(settings.preferences.apps).map(([appId, app]) => [appId, { ...app, filters: { ...app.filters, ...(extensions?.filters?.[appId as SocialAppId] ?? {}) } }])) as CloudSettings['preferences']['apps'];
  return { apps, grayscale: extensions?.grayscale ?? null, dailyLimits: extensions?.dailyLimits ?? null, sessionLimits: extensions?.sessionLimits ?? null };
}

export function withoutExtensions(settings: CloudSettings): CloudSettings {
  const copy = { ...settings };
  delete copy.extensions;
  return copy;
}

/** Only what servers from before the Pro filters accept; null when the backup has nothing newer. */
function withFirstExtensions(settings: CloudSettings): CloudSettings | null {
  const extensions = settings.extensions;
  if (!extensions) return null;
  const { sessionLimits, filters, resetMinute, postLimit, ...rest } = extensions;
  const known = Object.fromEntries(Object.entries(filters ?? {})
    .map(([appId, values]) => [appId, Object.fromEntries(Object.entries(values ?? {}).filter(([key]) => FIRST_EXTENSION_FILTERS.includes(key)))] as const)
    .filter(([, values]) => Object.keys(values).length));
  const hasNewer = Boolean(sessionLimits) || resetMinute !== undefined || postLimit !== undefined || Object.values(filters ?? {}).some((values) => Object.keys(values ?? {}).some((key) => !FIRST_EXTENSION_FILTERS.includes(key)));
  return hasNewer ? { ...settings, extensions: { ...rest, ...(Object.keys(known).length ? { filters: known } : {}) } } : null;
}

/** Only what servers from before the reset time and Post mode allowance accept; null when the backup has neither. */
function withoutLimits(settings: CloudSettings): CloudSettings | null {
  const { resetMinute, postLimit, ...extensions } = settings.extensions ?? { version: 1 as const };
  return resetMinute === undefined && postLimit === undefined ? null : { ...settings, extensions };
}

const errorCode = (error: unknown) => error && typeof error === 'object' && 'code' in error ? String(error.code) : '';

/**
 * A server that hasn't been updated rejects settings it doesn't know (VALIDATION_ERROR). Then the backup is saved
 * without the newest ones, and if that fails too without `extensions`, so everything else is still backed up; they
 * are sent again on the next change.
 */
export async function saveCompatible(save: (revision: number, payload: CloudSettings) => Promise<CloudBackup>, revision: number, payload: CloudSettings): Promise<CloudBackup> {
  const attempts = [payload, withoutLimits(payload), withFirstExtensions(payload), payload.extensions ? withoutExtensions(payload) : null].filter((item): item is CloudSettings => item !== null);
  for (const [index, attempt] of attempts.entries()) {
    try { return await save(revision, attempt); }
    catch (error) { if (index === attempts.length - 1 || errorCode(error) !== 'VALIDATION_ERROR') throw error; }
  }
  throw new Error('unreachable');
}

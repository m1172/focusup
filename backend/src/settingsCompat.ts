import type { Backup } from './gateway.ts';
import { firstExtensionFilterNames, type Settings } from './schemas.ts';

/**
 * Settings backups have four client versions:
 * 1. builds before November 2026: no `extensions`, and their strict check rejects a backup that has one;
 * 2. builds that send `x-vaqtim-settings: 2` keep grayscale, daily limits, Stories and messages-only in `extensions`,
 *    and reject any other key there;
 * 3. builds that also send `x-vaqtim-extras: 1` know the Pro filters and session limits too. A separate header, because
 *    a server from before this version reads any other settings value as version 1;
 * 4. builds that also send `x-vaqtim-limits: 1` know the reset time and the Post mode allowance.
 */
export const SETTINGS_VERSION_HEADER = 'x-vaqtim-settings';
export const SETTINGS_EXTRAS_HEADER = 'x-vaqtim-extras';
export const LIMITS_HEADER = 'x-vaqtim-limits';
export type SettingsClientVersion = 1 | 2 | 3 | 4;
type Header = string | string[] | null | undefined;
type Extensions = NonNullable<Settings['extensions']>;
type ExtensionFilters = NonNullable<Extensions['filters']>;

const first = (value: Header) => Array.isArray(value) ? value[0] : value;
export function settingsClientVersion(value: Header, extras?: Header, limits?: Header): SettingsClientVersion {
  if (first(value) !== '2') return 1;
  if (first(extras) !== '1') return 2;
  return first(limits) === '1' ? 4 : 3;
}

function pickFilters(filters: ExtensionFilters | undefined, keep: (name: string) => boolean): ExtensionFilters {
  return Object.fromEntries(Object.entries(filters ?? {})
    .map(([app, values]) => [app, Object.fromEntries(Object.entries(values ?? {}).filter(([name]) => keep(name)))] as const)
    .filter(([, values]) => Object.keys(values).length > 0)) as ExtensionFilters;
}
const knownToVersion2 = (name: string) => (firstExtensionFilterNames as readonly string[]).includes(name);

/** What a version 3 build understands. */
function forVersion3(extensions: Extensions): Extensions {
  const known = { ...extensions };
  delete known.resetMinute;
  delete known.postLimit;
  return known;
}

/** What a version 2 build understands. */
function forVersion2({ filters, version, grayscale, dailyLimits }: Extensions): Extensions {
  const known = pickFilters(filters, knownToVersion2);
  return { version, ...(grayscale !== undefined ? { grayscale } : {}), ...(dailyLimits !== undefined ? { dailyLimits } : {}), ...(Object.keys(known).length ? { filters: known } : {}) };
}

/** Older builds never see settings they don't know, so their own check keeps accepting the backup. */
export function backupForClient(backup: Backup, version: SettingsClientVersion): Backup {
  if (version === 4 || !backup.payload?.extensions) return backup;
  const { extensions, ...payload } = backup.payload;
  if (version === 1) return { ...backup, payload };
  return { ...backup, payload: { ...payload, extensions: version === 2 ? forVersion2(extensions) : forVersion3(extensions) } };
}

/**
 * A save from an older build lacks the settings it doesn't know. Keep the stored ones so that build can't erase
 * them. Only when the save is based on the current revision; otherwise the save fails anyway.
 */
export async function payloadToSave(payload: Settings, expectedRevision: number, version: SettingsClientVersion, current: () => Promise<Backup>): Promise<Settings> {
  if (version === 4 || (version === 1 && payload.extensions)) return payload;
  const stored = await current();
  const kept = stored.revision === expectedRevision ? stored.payload?.extensions : undefined;
  if (!kept) return payload;
  if (version === 1) return { ...payload, extensions: kept };
  const limits = { ...(kept.resetMinute !== undefined ? { resetMinute: kept.resetMinute } : {}), ...(kept.postLimit !== undefined ? { postLimit: kept.postLimit } : {}) };
  if (version === 3) return Object.keys(limits).length ? { ...payload, extensions: { version: 1, ...payload.extensions, ...limits } } : payload;
  const newer = pickFilters(kept.filters, (name) => !knownToVersion2(name));
  if (!kept.sessionLimits && !Object.keys(newer).length && !Object.keys(limits).length) return payload;
  const sent = payload.extensions?.filters ?? {};
  const filters = Object.fromEntries([...new Set([...Object.keys(sent), ...Object.keys(newer)])].map((app) => {
    const id = app as keyof ExtensionFilters;
    return [app, { ...sent[id], ...newer[id] }];
  })) as ExtensionFilters;
  return { ...payload, extensions: { version: 1, ...payload.extensions, ...limits, ...(kept.sessionLimits ? { sessionLimits: kept.sessionLimits } : {}), ...(Object.keys(filters).length ? { filters } : {}) } };
}

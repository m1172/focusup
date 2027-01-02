import { blockReason, selectedApps, validFocus, type Distractions, type ResetSchedule } from './limits';
import { canUseFeature } from '../subscription/subscriptionService';
import type { FocusSchedule, SocialAppId, SocialAppSettings, StrictSession } from '../../types/app';
import { isScheduleActive, parseClock } from '../schedules/time';
import type { SleepPlan, TemporaryAccess, ProtectionReason, NativeProtectionPlan } from './types';

export const ALL_PLATFORMS: SocialAppId[] = ['instagram', 'youtube', 'tiktok', 'snapchat', 'x', 'facebook', 'linkedin', 'reddit'];
const clock = (value: number) => `${Math.floor(((value % 1440) + 1440) % 1440 / 60)}`.padStart(2, '0') + ':' + `${((value % 60) + 60) % 60}`.padStart(2, '0');

/** Each short-video app's feed filter. Blocking these apps, their feeds and their websites is free in every release. */
export const SHORT_VIDEO_FILTERS: Partial<Record<SocialAppId, string>> = { instagram: 'reels', youtube: 'shorts', tiktok: 'forYou' };

/** Websites blocked by an app's "Block the website" switch. Subdomains are listed because iOS matches exact domains. */
export const WEBSITE_DOMAINS: Partial<Record<SocialAppId, string[]>> = {
  instagram: ['instagram.com', 'www.instagram.com', 'm.instagram.com'],
  youtube: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
  tiktok: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'],
};

/** Instagram, YouTube and TikTok: only their switch on the Protect tab decides whether the real app may be blocked. */
export const isShortVideoApp = (id: SocialAppId) => id in SHORT_VIDEO_FILTERS;

/** Original apps that open FocusUp instead: on in the Protect tab. Settings saved before the block switch existed follow the feed filter. */
export function shortVideoBlockedApps(apps: Partial<Record<SocialAppId, SocialAppSettings>>): SocialAppId[] {
  return (Object.keys(SHORT_VIDEO_FILTERS) as SocialAppId[]).filter((id) => {
    const app = apps[id];
    return Boolean(app?.enabled && (app.blockNativeApp ?? app.filters[SHORT_VIDEO_FILTERS[id]!]));
  });
}

/** Website domains to block, per platform, from each app's "Block the website" switch. */
export function blockedWebsites(apps: Partial<Record<SocialAppId, SocialAppSettings>>): Partial<Record<SocialAppId, string[]>> {
  return Object.fromEntries((Object.keys(WEBSITE_DOMAINS) as SocialAppId[]).filter((id) => apps[id]?.blockWebsite).map((id) => [id, WEBSITE_DOMAINS[id]!]));
}

export function sleepRoutine(sleep: SleepPlan): FocusSchedule {
  const bedtime = parseClock(sleep.bedtime);
  const wake = parseClock(sleep.wakeTime);
  const shiftedDays = sleep.weekdays.map((day) => (day + (bedtime - sleep.windDownMinutes < 0 ? 6 : 0)) % 7);
  return { id: 'focusup-sleep', name: 'Sleep', enabled: sleep.enabled, start: clock(bedtime - sleep.windDownMinutes), end: clock(wake + sleep.morningMinutes), weekdays: shiftedDays, apps: sleep.apps, allowedApps: sleep.allowedApps, notify: sleep.notify };
}

export function validateSleepPlan(value: unknown): value is SleepPlan {
  if (!value || typeof value !== 'object') return false;
  const sleep = value as SleepPlan;
  if (typeof sleep.bedtime !== 'string' || typeof sleep.wakeTime !== 'string' || typeof sleep.enabled !== 'boolean' || typeof sleep.notify !== 'boolean' || !Array.isArray(sleep.weekdays) || !Array.isArray(sleep.apps) || !Array.isArray(sleep.allowedApps) || ![...sleep.apps, ...sleep.allowedApps].every((app) => ALL_PLATFORMS.includes(app))) return false;
  const bed = parseClock(sleep.bedtime), wake = parseClock(sleep.wakeTime);
  if (!Number.isFinite(bed) || !Number.isFinite(wake) || bed === wake) return false;
  if (![sleep.windDownMinutes, sleep.morningMinutes].every((value) => Number.isInteger(value) && value >= 0 && value <= 180)) return false;
  const total = ((wake - bed + 1440) % 1440) + sleep.windDownMinutes + sleep.morningMinutes;
  return total >= 15 && total < 1440 && sleep.weekdays.length > 0 && sleep.weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) && sleep.apps.length > 0;
}

/** OwnMinute Together: a break the group sees opens one app for a day. */
export const GROUP_BREAK_MINUTES = 1440;
/** The longest each kind may run; saved breaks are checked against it too. */
export function longestAccessMinutes(kind: TemporaryAccess['kind']): number {
  return kind === 'group' ? GROUP_BREAK_MINUTES : 120;
}

export function createTemporaryAccess(platform: SocialAppId, minutes: number, minimumMinutes: number, now = Date.now(), kind: TemporaryAccess['kind'] = 'break'): TemporaryAccess {
  if (!ALL_PLATFORMS.includes(platform) || !Number.isInteger(minutes) || minutes < minimumMinutes || minutes > longestAccessMinutes(kind)) throw new RangeError('Invalid temporary access duration');
  return { id: `${kind === 'post' || kind === 'group' ? kind : 'access'}-${now}`, platform, startedAt: now, endsAt: now + minutes * 60_000, kind };
}

/**
 * Post mode: posting, sending videos and other things OwnMinute's browser can't do happen in the real app. It opens the
 * real app for a few minutes, a few times a day, for everyone (free). Strict routines still win.
 */
export const POST_MODE_MINUTES = 10;
/** The times a person can pick; the shortest is the least iOS can schedule. */
export const POST_MODE_CHOICES = [5, 10, 15, 30] as const;
export const POSTS_PER_DAY = 3;

/** Only the listed times are accepted; anything else falls back to the usual one. */
export function postModeMinutes(value: unknown): number {
  return (POST_MODE_CHOICES as readonly unknown[]).includes(value) ? value as number : POST_MODE_MINUTES;
}

export function postsLeft(posts: { day: string; count: number }, now = new Date(), limit = POSTS_PER_DAY): number {
  return Math.max(0, limit - (posts.day === localDayKey(now) ? posts.count : 0));
}

/** Breaks a day while Hard Mode is on. */
export const BREAKS_PER_DAY = 2;
export const BREAK_MINUTES = [5, 10, 15] as const;

/** Local calendar day used to count breaks. */
export function localDayKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function breaksLeft(breaks: { day: string; count: number }, now = new Date()): number {
  return Math.max(0, BREAKS_PER_DAY - (breaks.day === localDayKey(now) ? breaks.count : 0));
}

export function activeRoutines(routines: FocusSchedule[], now = new Date()): FocusSchedule[] {
  return routines.filter((routine) => isScheduleActive(routine, now.getDay(), now.getHours() * 60 + now.getMinutes()));
}

type PlanInput = Partial<Distractions> & { reset?: ResetSchedule; baseline: SocialAppId[]; filterBlocked?: SocialAppId[]; websites?: Partial<Record<SocialAppId, string[]>>; adultFilter?: boolean; uninstallProtection?: boolean; dailyLimits?: Partial<Record<SocialAppId, number>>; routines: FocusSchedule[]; sleep: SleepPlan; strict: StrictSession | null; temporary: TemporaryAccess | null; isPro: boolean };

/** Which timed modes apply. Schedules, sleep and daily limits are free; Hard Mode, breaks and extra apps stay Pro. */
function modeAccess(isPro: boolean) {
  const extraApps = canUseFeature(isPro, 'nativeProtection');
  return { extraApps, strict: extraApps && canUseFeature(isPro, 'strictMode'), schedules: canUseFeature(isPro, 'schedules'), sleep: canUseFeature(isPro, 'sleepMode'), temporary: canUseFeature(isPro, 'temporaryAccess') };
}

/** The group break that is open right now, if any. */
export function runningGroupBreak(temporary: TemporaryAccess | null, now = Date.now()): TemporaryAccess | null {
  return temporary?.kind === 'group' && temporary.endsAt > now ? temporary : null;
}

function inHardMode(platform: SocialAppId, input: PlanInput, access: ReturnType<typeof modeAccess>, now: Date): boolean {
  return Boolean(access.strict && input.strict && input.strict.endsAt > now.getTime() && (input.strict.protectedPlatforms ?? input.strict.appIds).includes(platform));
}

/** Breaks need Pro; Post mode and group breaks are free. A group break lasts a day, so Hard Mode turned on during it wins. */
function usableTemporary(input: PlanInput, access: ReturnType<typeof modeAccess>, now: Date): TemporaryAccess | null {
  const { temporary } = input;
  if (!temporary) return null;
  if (temporary.kind === 'group') return inHardMode(temporary.platform, input, access, now) ? null : temporary;
  return access.temporary || temporary.kind === 'post' ? temporary : null;
}

/** Routines that apply; a strict routine counts as an ordinary one while Hard Mode is unavailable. */
function usableRoutines(routines: FocusSchedule[], access: ReturnType<typeof modeAccess>): FocusSchedule[] {
  return access.schedules ? (routines ?? []).map((routine) => routine.strict && !access.strict ? { ...routine, strict: false } : routine) : [];
}

export function protectionReason(platform: SocialAppId, input: PlanInput, now = new Date()): ProtectionReason {
  const access = modeAccess(input.isPro);
  const routines = activeRoutines(usableRoutines(input.routines, access), now).filter((routine) => routine.enabled !== false && routine.apps.includes(platform) && !routine.allowedApps?.includes(platform));
  const strict = inHardMode(platform, input, access, now);
  if (routines.some((routine) => routine.strict)) return 'strict';
  // A break lifts Hard Mode for its one app; strict routines above still win.
  const temporary = usableTemporary(input, access, now);
  const activeAccess = temporary?.platform === platform && temporary.endsAt > now.getTime() ? temporary : null;
  if (strict && activeAccess?.kind === 'post') return 'strict';
  const distracted = canUseFeature(input.isPro, 'distractingApps') && blockReason(platform, input, now.getTime());
  if (distracted && activeAccess?.kind !== 'post') return 'protected';
  if (activeAccess) return 'temporary';
  if (strict) return 'strict';
  if (access.sleep && input.sleep && activeRoutines([sleepRoutine(input.sleep)], now).some((routine) => routine.apps.includes(platform) && !routine.allowedApps?.includes(platform))) return 'sleep';
  if (routines.length) return 'routine';
  return input.filterBlocked?.includes(platform) || access.extraApps && input.baseline.includes(platform) ? 'protected' : 'unprotected';
}

export function buildNativePlan(input: PlanInput, now = new Date()): NativeProtectionPlan {
  const access = modeAccess(input.isPro);
  // Short-video blocking protects its original app for everyone; Pro adds other apps and Hard Mode.
  const paid = canUseFeature(input.isPro, 'distractingApps');
  const baseline = [...new Set([...(input.filterBlocked ?? []), ...(access.extraApps ? input.baseline : [])])];
  // Schedules, sleep and daily limits never block an app that is off on the Protect tab. A Hard Mode routine still
  // does: while it runs, the Protect tab shows its apps as on and locked.
  const mayBlock = (id: SocialAppId) => !isShortVideoApp(id) || baseline.includes(id);
  const routines = [...usableRoutines(input.routines, access), ...(access.sleep && input.sleep ? [sleepRoutine(input.sleep)] : [])].filter((item) => item.enabled)
    .map((item) => item.strict ? item : { ...item, apps: item.apps.filter(mayBlock) });
  const dailyLimits = Object.fromEntries(Object.entries(input.dailyLimits ?? {}).filter(([id]) => mayBlock(id as SocialAppId)));
  return {
    schemaVersion: 1, locale: 'en', liveActivity: false, utcOffsetMinutes: 0, baseline,
    websites: canUseFeature(input.isPro, 'blockWebsiteVersion') ? input.websites ?? {} : {},
    adultFilter: canUseFeature(input.isPro, 'adultContentFilter') && Boolean(input.adultFilter),
    uninstallProtection: canUseFeature(input.isPro, 'uninstallProtection') && Boolean(input.uninstallProtection),
    reset: input.reset,
    focus: paid ? validFocus(input.focus, now.getTime()) : null,
    jailed: paid ? selectedApps(input.jailed) : [],
    dailyLimits: canUseFeature(input.isPro, 'dailyLimits') ? dailyLimits : {},
    routines,
    strict: access.strict && input.strict ? { startedAt: input.strict.startedAt ?? input.strict.endsAt - 30 * 60_000, endsAt: input.strict.endsAt, platforms: (input.strict.protectedPlatforms ?? input.strict.appIds).filter((platform) => baseline.includes(platform)) } : null,
    temporary: usableTemporary(input, access, now),
  };
}

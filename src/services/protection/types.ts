import type { Distractions, ResetSchedule } from './limits';
import type { FocusSchedule, Locale, SocialAppId } from '../../types/app';

export type SleepPlan = {
  enabled: boolean;
  bedtime: string;
  wakeTime: string;
  windDownMinutes: number;
  morningMinutes: number;
  weekdays: number[];
  apps: SocialAppId[];
  allowedApps: SocialAppId[];
  notify: boolean;
};
/** A break (Pro), Post mode (free, a few short ones a day for posting in the real app) or a one-day group break (free, OwnMinute Together). */
export type TemporaryAccess = { id: string; platform: SocialAppId; startedAt: number; endsAt: number; kind?: 'break' | 'post' | 'group' };
export type NativeProtectionPlan = Partial<Distractions> & {
  reset?: ResetSchedule;
  schemaVersion: 1;
  /** Native builds from before a language was added show their texts in English for it. */
  locale: Locale;
  liveActivity: boolean;
  utcOffsetMinutes: number;
  baseline: SocialAppId[];
  /** Website domains blocked system-wide on iOS, per platform; a platform's temporary access lifts its websites too. */
  websites: Partial<Record<SocialAppId, string[]>>;
  /** iOS: Apple's adult-website filter. */
  adultFilter: boolean;
  /** iOS: OwnMinute cannot be deleted while this is on. */
  uninstallProtection: boolean;
  /** Minutes a day per app before the original app is blocked until reset. */
  dailyLimits: Partial<Record<SocialAppId, number>>;
  routines: FocusSchedule[];
  strict: { startedAt: number; endsAt: number; platforms: SocialAppId[] } | null;
  temporary: TemporaryAccess | null;
  /** Android: baseline apps whose real app stays usable with only Reels/Shorts blocked (see androidFeeds.ts). */
  feedsOnly?: SocialAppId[];
  /** Android: view IDs of each app's short-video screen. */
  feedScreens?: Partial<Record<SocialAppId, string[]>>;
  /** Android: the Reels/Shorts button of each app's bottom bar, which the service covers (see androidFeeds.ts). */
  feedButtons?: Partial<Record<SocialAppId, { id: string; child?: number; light?: string; dark?: string }[]>>;
  /** Android: the short message shown when OwnMinute leaves a Reels/Shorts screen. */
  feedNotice?: string;
};
export type ProtectionReason = 'unprotected' | 'protected' | 'routine' | 'sleep' | 'strict' | 'temporary';
export type NativeProtectionStatus = { supportsDistractions?: boolean; fullyBlockedPlatforms?: SocialAppId[]; supported: boolean; authorized: boolean; selectedCount: number; active: boolean; protectedPlatforms?: SocialAppId[]; /** iOS: apps picked in Apple's list, protected or not. */ selectedPlatforms?: SocialAppId[];
  /** iOS: which Screen Time authorization OwnMinute last received. Missing on builds before OwnMinute Family. */
  member?: 'child' | 'individual' | null };
/** iOS: the result of asking for Screen Time as a supervised child (a parent approves with their Apple ID). */
export type ChildAuthorizationResult = 'approved' | 'denied' | 'notChildAccount' | 'restricted' | 'networkError' | 'unavailable';
export type NativeProtectionBridge = {
  consumePendingLaunch?: () => Promise<string | null>;
  getStatus(): Promise<NativeProtectionStatus>;
  requestAuthorization(): Promise<boolean>;
  /** iOS: Screen Time for a child in Family Sharing. Builds before OwnMinute Family do not have it. */
  requestChildAuthorization?: () => Promise<string>;
  selectApps(platform: string): Promise<number>;
  applyPlan(json: string): Promise<void>;
  clearBrowserData(): Promise<boolean>;
  /** Android: this build can close TikTok's For You tab and leave the rest of the app open. */
  closesTabFeeds?: () => boolean;
  /** Android: writes the browser's cookies to disk now. Missing in older builds. */
  saveBrowserCookies?: () => Promise<void>;
  /** Builds before the account switcher do not have these three. Cookies cross as a JSON string. */
  supportsSecureCookies?: () => boolean;
  getSiteCookies?: (domain: string) => Promise<string>;
  /** Android: the web view's default user agent. */
  getWebViewUserAgent?: () => Promise<string>;
  setSiteCookies?: (domain: string, json: string) => Promise<boolean>;
  clearSiteData?: (domain: string) => Promise<boolean>;
  reset(): Promise<void>;
};

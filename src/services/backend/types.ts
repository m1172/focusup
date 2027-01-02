import type { FocusSchedule, ServerLocale, SocialAppId, SocialAppSettings, ThemeMode } from '../../types/app';
import type { SleepPlan } from '../protection/types';

/** Only explicit user preferences enter cloud backups. Device permissions,
 * strict sessions, browsing data, analytics and purchases remain device-owned. */
export type CloudSettings = {
  schemaVersion: 1;
  preferences: {
    /** Builds from before 2027 and the server refuse any other language, so the rest are saved as English. */
    selectedLanguage: ServerLocale;
    themeMode: ThemeMode;
    apps: Record<SocialAppId, SocialAppSettings>;
    schedules: FocusSchedule[];
    dailyGoalMinutes: number;
    goalNotifications: boolean;
    completionNotifications: boolean;
  };
  wellbeing: { launchDestination: 'home' | 'instagram' | 'youtube' | 'tiktok'; sleep: SleepPlan };
  /**
   * Whether this account finished onboarding, with the daily scrolling time it gave (Home's savings start from it).
   * Personal answers (age, reasons, goals) and the invite code stay on the phone. Missing in backups from builds
   * before 3 November 2026.
   */
  onboarding?: CloudOnboarding;
  /** Newer free settings (settingsExtensions.ts). Missing in backups from builds before November 2026. */
  extensions?: CloudSettingsExtensions;
};
export type CloudSettingsExtensions = {
  version: 1;
  grayscale?: boolean;
  resetMinute?: number;
  postLimit?: number;
  dailyLimits?: Partial<Record<SocialAppId, number>>;
  /** Pro: minutes per sitting. Unknown to servers and builds before December 2026. */
  sessionLimits?: Partial<Record<SocialAppId, number>>;
  filters?: Partial<Record<SocialAppId, Record<string, boolean>>>;
};
export type CloudOnboarding = { completed: boolean; usualMinutes: number; cut: number };
export type CloudBackup = { revision: number; payload: CloudSettings | null; updatedAt: string | null };
export type AccountProfile = { displayName: string; updatedAt: string | null };
export type Account = { id: string; email: string | null; profile: AccountProfile };
export type AuthSession = { accessToken: string; refreshToken: string; expiresAt: number | null; user: { id: string; email: string | null } };
export type OAuthProvider = 'apple' | 'google' | 'telegram';
export type Credentials = { email: string; password: string; captchaToken?: string };
/** `family`: the parent's OwnMinute Family records (children, rules, phones, consents), or null. Missing from older servers. */
export type AccountExport = { exportedAt: string; account: Pick<Account, 'id' | 'email'>; profile: AccountProfile; settings: CloudBackup; family?: unknown; together?: unknown };
/** One message of the user's support thread; `support` messages are the team's Telegram replies. */
export type SupportMessage = { id: number; sender: 'user' | 'support'; body: string; createdAt: string };
export type SupportThread = { available: boolean; messages: SupportMessage[] };

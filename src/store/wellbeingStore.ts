import { validFocus, selectedApps, validReset, changeReset, type ResetSchedule, type Distractions } from '../services/protection/limits';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { SocialAppId } from '../types/app';
import type { SleepPlan, TemporaryAccess } from '../services/protection/types';
import { ALL_PLATFORMS, isShortVideoApp, longestAccessMinutes, validateSleepPlan } from '../services/protection/engine';

export const defaultSleepPlan: SleepPlan = { enabled: false, bedtime: '22:30', wakeTime: '07:00', windDownMinutes: 30, morningMinutes: 30, weekdays: [0, 1, 2, 3, 4, 5, 6], apps: ['instagram', 'youtube', 'tiktok'], allowedApps: [], notify: false };
type WellbeingState = Distractions & {
  reset: ResetSchedule;
  postLimit: number;
  setReset: (minute: number) => void;
  setPostLimit: (limit: number) => void;
  launchDestination: 'home' | 'instagram' | 'youtube' | 'tiktok';
  /** Extra blocked apps (Pro). Never Instagram, YouTube or TikTok: their Protect switch decides (appStore). */
  nativeApps: SocialAppId[];
  sleep: SleepPlan;
  temporary: TemporaryAccess | null;
  liveActivity: boolean;
  /** iOS: Apple's adult-website filter (Pro). */
  adultFilter: boolean;
  /** iOS: OwnMinute cannot be deleted while this is on (Pro). */
  uninstallProtection: boolean;
  /** Shows the clean browser in black and white (Pro). */
  grayscale: boolean;
  /** Minutes a day per app before it is blocked until reset. */
  dailyLimits: Partial<Record<SocialAppId, number>>;
  /** Minutes in one sitting per app before the clean browser closes it (Pro). */
  sessionLimits: Partial<Record<SocialAppId, number>>;
  /** Breaks taken today in Hard Mode, by local date. */
  breaks: { day: string; count: number };
  /** Post mode used today, by local date (free, a few a day). */
  posts: { day: string; count: number };
  setLiveActivity: (enabled: boolean) => void;
  setAdultFilter: (enabled: boolean) => void;
  setUninstallProtection: (enabled: boolean) => void;
  setGrayscale: (enabled: boolean) => void;
  setDailyLimit: (appId: SocialAppId, minutes: number | null) => void;
  setSessionLimit: (appId: SocialAppId, minutes: number | null) => void;
  recordBreak: (day: string) => void;
  recordPost: (day: string) => void;
  setLaunchDestination: (value: WellbeingState['launchDestination']) => void;
  setNativeApps: (apps: SocialAppId[]) => void;
  setSleep: (sleep: SleepPlan) => void;
  setTemporary: (access: TemporaryAccess | null) => void;
};
/** Daily limits are whole minutes between 5 and 600 for known apps. */
export function validDailyLimits(value: unknown): Partial<Record<SocialAppId, number>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([app, minutes]) => ALL_PLATFORMS.includes(app as SocialAppId) && Number.isInteger(minutes) && (minutes as number) >= 5 && (minutes as number) <= 600)) as Partial<Record<SocialAppId, number>>;
}

/** Session limits are whole minutes between 1 and 180 for known apps. */
export function validSessionLimits(value: unknown): Partial<Record<SocialAppId, number>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([app, minutes]) => ALL_PLATFORMS.includes(app as SocialAppId) && Number.isInteger(minutes) && (minutes as number) >= 1 && (minutes as number) <= 180)) as Partial<Record<SocialAppId, number>>;
}

export const useWellbeingStore = create<WellbeingState>()(persist((set) => ({
  focus: null, jailed: [], reset: { minute: 0 }, postLimit: 3,
  setReset: (minute) => set(state => ({ reset: changeReset(state.reset, minute) })),
  setPostLimit: (postLimit) => { if (Number.isInteger(postLimit) && postLimit >= 1 && postLimit <= 10) set({ postLimit }); },
  launchDestination: 'home', nativeApps: [], sleep: defaultSleepPlan, temporary: null, liveActivity: false,
  adultFilter: false, uninstallProtection: false, grayscale: false, dailyLimits: {}, sessionLimits: {}, breaks: { day: '', count: 0 }, posts: { day: '', count: 0 },
  setLiveActivity: (liveActivity) => set({ liveActivity }),
  setAdultFilter: (adultFilter) => set({ adultFilter }),
  setUninstallProtection: (uninstallProtection) => set({ uninstallProtection }),
  setGrayscale: (grayscale) => set({ grayscale }),
  setDailyLimit: (appId, minutes) => set((state) => {
    const dailyLimits = { ...state.dailyLimits };
    if (minutes === null) delete dailyLimits[appId]; else dailyLimits[appId] = minutes;
    return { dailyLimits };
  }),
  setSessionLimit: (appId, minutes) => set((state) => {
    const sessionLimits = { ...state.sessionLimits };
    if (minutes === null) delete sessionLimits[appId]; else sessionLimits[appId] = minutes;
    return { sessionLimits };
  }),
  recordBreak: (day) => set((state) => ({ breaks: { day, count: state.breaks.day === day ? state.breaks.count + 1 : 1 } })),
  recordPost: (day) => set((state) => ({ posts: { day, count: state.posts.day === day ? state.posts.count + 1 : 1 } })),
  setLaunchDestination: (launchDestination) => set({ launchDestination }),
  setNativeApps: (nativeApps) => set({ nativeApps: [...new Set(nativeApps)].filter((app) => !isShortVideoApp(app)) }),
  setSleep: (sleep) => set({ sleep }),
  setTemporary: (temporary) => set({ temporary }),
}), { name: 'focusup-wellbeing-v1', version: 1, storage: createJSONStorage(() => AsyncStorage), merge: (persisted, current) => {
  const raw = persisted && typeof persisted === 'object' ? persisted as Partial<WellbeingState> : {};
  const temporary = raw.temporary;
  const validTemporary = temporary && ALL_PLATFORMS.includes(temporary.platform) && typeof temporary.id === 'string' && temporary.id.length < 100 && Number.isFinite(temporary.startedAt) && Number.isFinite(temporary.endsAt) && temporary.endsAt > temporary.startedAt && temporary.endsAt - temporary.startedAt <= longestAccessMinutes(temporary.kind) * 60_000
    && (temporary.kind === undefined || temporary.kind === 'break' || temporary.kind === 'post' || temporary.kind === 'group');
  return { ...current, launchDestination: raw.launchDestination === 'instagram' || raw.launchDestination === 'youtube' || raw.launchDestination === 'tiktok' ? raw.launchDestination : 'home', nativeApps: Array.isArray(raw.nativeApps) ? [...new Set(raw.nativeApps.filter((app) => ALL_PLATFORMS.includes(app) && !isShortVideoApp(app)))] : [], sleep: validateSleepPlan(raw.sleep) ? raw.sleep : defaultSleepPlan, temporary: validTemporary ? temporary : null, liveActivity: raw.liveActivity === true,
    adultFilter: raw.adultFilter === true, uninstallProtection: raw.uninstallProtection === true, grayscale: raw.grayscale === true,
    dailyLimits: validDailyLimits(raw.dailyLimits), sessionLimits: validSessionLimits(raw.sessionLimits),
    focus: validFocus(raw.focus), jailed: selectedApps(raw.jailed), reset: validReset(raw.reset),
    postLimit: raw.postLimit && Number.isInteger(raw.postLimit) && raw.postLimit >= 1 && raw.postLimit <= 10 ? raw.postLimit : 3,
    breaks: raw.breaks && typeof raw.breaks.day === 'string' && Number.isSafeInteger(raw.breaks.count) && raw.breaks.count >= 0 ? raw.breaks : { day: '', count: 0 },
    posts: raw.posts && typeof raw.posts.day === 'string' && Number.isSafeInteger(raw.posts.count) && raw.posts.count >= 0 ? raw.posts : { day: '', count: 0 } };
} }));

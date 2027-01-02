import { useEffect, useState } from 'react';
import { getLocalAnalytics } from '../../services/analytics/localAnalytics';
import { getDailyStatistics } from '../../services/analytics/statisticsCalculator';
import { canUseFeature } from '../../services/subscription/subscriptionService';
import { useSubscriptionStore } from '../../store/subscriptionStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { getUnsavedActiveMs } from '../../services/analytics/sessionTracker';
import { limitWindow, savedUsage, type ResetSchedule } from '../../services/protection/limits';
import { startOfLocalDay } from '../../utils/date';
import type { SocialAppId } from '../../types/app';

/** Foreground time in OwnMinute's clean browser for one app since the last reset, including the session that is still open. Statistics keep calendar days. */
export async function msUsedToday(appId: SocialAppId, now = new Date(), reset: ResetSchedule = useWellbeingStore.getState().reset): Promise<number> {
  const storage = await getLocalAnalytics();
  const { start } = limitWindow(reset, now);
  const saved = start === startOfLocalDay(now).getTime()
    ? getDailyStatistics(storage.daily, now).platforms.find(item => item.platform === appId)?.durationMs ?? 0
    : savedUsage(storage.events, appId, start, now.getTime());
  return saved + getUnsavedActiveMs(appId, start, now.getTime());
}

/** The same in whole minutes. */
export async function minutesUsedToday(appId: SocialAppId, now = new Date(), reset?: ResetSchedule): Promise<number> {
  return Math.floor(await msUsedToday(appId, now, reset) / 60_000);
}

export const LIMIT_CHECK_MS = 5_000;

export function useDailyLimitReached(appId: SocialAppId, extraLimitMinutes?: number | null): boolean {
  const personal = useWellbeingStore(state => state.dailyLimits[appId]);
  const reset = useWellbeingStore(state => state.reset);
  const temporary = useWellbeingStore(state => state.temporary);
  const allowed = useSubscriptionStore(state => canUseFeature(state.isPro, 'dailyLimits'));
  const hasLimit = Boolean((personal && allowed) || extraLimitMinutes);
  const [reached, setReached] = useState(false);
  useEffect(() => {
    if (!hasLimit) return;
    let active = true;
    const check = async () => {
      const now = new Date();
      const onBreak = temporary?.kind !== 'post' && temporary?.platform === appId && temporary.endsAt > now.getTime();
      const own = Boolean(personal && allowed && !onBreak && await msUsedToday(appId, now, reset) >= personal * 60_000);
      // A custom reset or break must never extend a parent's calendar-day allowance.
      const parent = Boolean(extraLimitMinutes && await msUsedToday(appId, now, { minute: 0 }) >= extraLimitMinutes * 60_000);
      if (active) setReached(own || parent);
    };
    const refresh = () => { void check().catch(() => undefined); };
    refresh();
    const timer = setInterval(refresh, LIMIT_CHECK_MS);
    return () => { active = false; clearInterval(timer); };
  }, [appId, personal, reset, temporary, allowed, extraLimitMinutes, hasLimit]);
  return hasLimit && reached;
}

import type { SocialAppId } from '../../types/app';
import { supportedAppIds, useAppStore } from '../../store/appStore';
import { isScheduleActive } from '../schedules/time';
import { useSubscriptionStore } from '../../store/subscriptionStore';
import { isRemoteFeatureEnabled } from '../../store/remoteBlockerConfigStore';
import { canUseFeature, FEATURE_ACCESS } from '../subscription/subscriptionService';
import { filterFeature, PAGE_MODES } from './filterAccess';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { sleepRoutine } from '../protection/engine';
import { currentSupervisionRules } from '../../store/familyStore';
import { activeDowntime, familyForcedFilters, isBrowserApp } from '../family/resolver';

const SHORT_VIDEO: Partial<Record<SocialAppId, string>> = { instagram: 'reels', youtube: 'shorts', tiktok: 'forYou' };

/**
 * `enabled` is clean mode (the app is added to OwnMinute); `blocking` says whether blockers run at all.
 * The short-video feed is blocked even for apps that are not added, and users cannot turn it off.
 */
/**
 * Whether a filter can be changed by the user right now. Pro-only filters can't while Pro is off, and the
 * short-video feed (Reels, Shorts, For You) stays blocked across tiers.
 */
export function isFilterAdjustable(appId: SocialAppId, key: string, isPro: boolean): boolean {
  if (SHORT_VIDEO[appId] === key) return canUseFeature(isPro, 'shortVideoControl');
  const access = filterFeature(appId, key);
  return !access || canUseFeature(isPro, access);
}

export function getEffectiveAppConfig(appId: SocialAppId, now = new Date()) {
  const state = useAppStore.getState();
  const base = state.apps[appId] ?? { enabled: false, filters: {} };
  const minutes = now.getHours() * 60 + now.getMinutes();
  const weekday = now.getDay();
  const isPro = useSubscriptionStore.getState().isPro;
  const routines = [...(canUseFeature(isPro, 'schedules') ? state.schedules : []), ...(canUseFeature(isPro, 'sleepMode') ? [sleepRoutine(useWellbeingStore.getState().sleep)] : [])];
  const scheduledRoutines = routines.filter((schedule) => {
    if (!schedule.enabled || !schedule.apps.includes(appId) || schedule.allowedApps?.includes(appId)) return false;
    return isScheduleActive(schedule, weekday, minutes);
  });
  const scheduled = scheduledRoutines.length > 0;
  const strict = canUseFeature(isPro, 'strictMode') && state.strictSession && state.strictSession.endsAt > Date.now() && (state.strictSession.protectedPlatforms ?? state.strictSession.appIds).includes(appId) ? state.strictSession : null;
  const enabled = base.enabled || scheduled || Boolean(strict);
  const short = SHORT_VIDEO[appId];
  // An app that is not added keeps only the short-video block, not the free filters saved for it. Those are saved as on
  // for everyone; a Pro filter is only ever on because the person chose it, so it works right away.
  const chosenPro = Object.fromEntries(Object.entries(base.filters).filter(([key, on]) => { const feature = filterFeature(appId, key); return on && feature && FEATURE_ACCESS[feature] === 'pro' && canUseFeature(isPro, feature); }));
  const filters: Record<string, boolean> = enabled ? { ...base.filters } : short ? { ...chosenPro, [short]: true } : {};
  for (const routine of scheduledRoutines) {
    const specific = routine.filters?.[appId];
    // A routine turns the saved filters on, but not the modes that change what the page shows (PAGE_MODES).
    if (specific) Object.assign(filters, specific); else Object.keys(base.filters).forEach((key) => { if (!PAGE_MODES.includes(key)) filters[key] = true; });
  }
  const strictFilters = strict?.filters[appId];
  if (strictFilters) Object.entries(strictFilters).forEach(([key, value]) => { if (value) filters[key] = true; });
  if (strict && appId === 'instagram') filters.reels = true;
  if (strict && appId === 'youtube') filters.shorts = true;
  if (strict && appId === 'tiktok') filters.forYou = true;
  if (appId === 'instagram' || appId === 'youtube' || appId === 'tiktok') {
    Object.keys(filters).forEach((feature) => {
      if (!isRemoteFeatureEnabled(appId, feature)) filters[feature] = false;
      const access = filterFeature(appId, feature);
      if (access && !canUseFeature(isPro, access)) filters[feature] = false;
    });
  }
  // The short-video feed stays blocked whatever the saved settings, a restored backup or remote rules say.
  if (short && (!enabled || !canUseFeature(isPro, 'shortVideoControl'))) filters[short] = true;
  // OwnMinute Family: the parent's filters apply last and are free; a remotely paused blocker cannot lift them here
  // (the browser closes instead, see familyBrowserAccess).
  const rules = currentSupervisionRules();
  if (rules) Object.assign(filters, familyForcedFilters(appId, rules));
  const familyClean = Boolean(rules && isBrowserApp(appId) && rules.policy.browsers[appId]?.enabled && !activeDowntime(rules, appId, now));
  return { enabled: enabled || familyClean, blocking: enabled || familyClean || Object.values(filters).some(Boolean), filters };
}

export function getActiveScheduleAppIds(now = new Date()): SocialAppId[] {
  return supportedAppIds.filter((appId) => {
    const config = getEffectiveAppConfig(appId, now);
    return config.enabled;
  });
}

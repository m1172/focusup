import { PRO_ENABLED } from '../../config/release';
import { Platform } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { useSubscriptionStore } from '../../store/subscriptionStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import type { SocialAppId } from '../../types/app';
import type { TemporaryAccess } from './types';
import { track } from '../analytics/localAnalytics';
import { activeRoutines, blockedWebsites, breaksLeft, buildNativePlan, createTemporaryAccess, GROUP_BREAK_MINUTES, localDayKey, postModeMinutes, postsLeft, runningGroupBreak, shortVideoBlockedApps } from './engine';
import { protectionBridge } from './nativeBridge';
import { androidFeedButtons, androidFeedScreens, feedOnlyApps } from './androidFeeds';
import i18n from '../../i18n';
import { scheduleWellbeingNotifications } from '../notifications/wellbeingNotifications';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { canUseFeature } from '../subscription/subscriptionService';
import { currentSupervisionRules, isFamilyDevice } from '../../store/familyStore';
import { applyFamilyToPlan, familyBlockedApps } from '../family/resolver';

let lastPlan = '';
let lastNotificationPlan = '';
let lastNotificationDay = '';
let queue: Promise<void> = Promise.resolve();
/** Resolves to whether the phone's native blocking holds the current plan (false when it cannot block apps). */
export function reconcileProtection(requireNative = false): Promise<boolean> {
  const operation = queue.then(async () => {
    const app = useAppStore.getState(), wellbeing = useWellbeingStore.getState();
    // Breaks (Pro) and Post mode (free) both end here once their time is up.
    if (wellbeing.temporary && wellbeing.temporary.endsAt <= Date.now()) {
      const ended = wellbeing.temporary;
      wellbeing.setTemporary(null);
      void track({ type: 'PROTECTION_EVENT', event: 'temporary_access_completed', platform: ended.platform, durationMs: ended.endsAt - ended.startedAt, timestamp: ended.endsAt, eventId: ended.id + ':completed' });
    }
    const latest = useWellbeingStore.getState();
    // Family rules (OwnMinute Family) are added on top of the personal plan; they never weaken it.
    const plan = applyFamilyToPlan(buildNativePlan({ baseline: latest.nativeApps, filterBlocked: shortVideoBlockedApps(app.apps), websites: blockedWebsites(app.apps), adultFilter: latest.adultFilter, uninstallProtection: latest.uninstallProtection, dailyLimits: latest.dailyLimits, routines: app.schedules, sleep: latest.sleep, strict: app.strictSession, temporary: latest.temporary, isPro: useSubscriptionStore.getState().isPro }), currentSupervisionRules());
    plan.locale = app.selectedLanguage;
    plan.liveActivity = PRO_ENABLED && latest.liveActivity;
    plan.utcOffsetMinutes = new Date().getTimezoneOffset();
    // Android works like the real app with Reels/Shorts taken out; schedules, sleep, limits, Hard Mode
    // and the apps a parent blocks (OwnMinute Family) still close the whole app.
    plan.feedsOnly = feedOnlyApps(plan.baseline, Platform.OS === 'android', familyBlockedApps(currentSupervisionRules()));
    plan.feedScreens = Platform.OS === 'android' ? androidFeedScreens() : {};
    plan.feedButtons = Platform.OS === 'android' ? androidFeedButtons() : {};
    plan.feedNotice = plan.feedsOnly.length ? i18n.t('androidHealth.feedNotice') : '';
    const json = JSON.stringify(plan);
    const status = await protectionBridge.getStatus();
    useProtectionStatusStore.getState().setStatus(status);
    if (!status.authorized) lastPlan = '';
    if (requireNative && (!status.supported || !status.authorized)) throw new Error('nativeUnavailable');
    if (json !== lastPlan) {
      if (status.supported && status.authorized) { await protectionBridge.applyPlan(json); lastPlan = json; }
    }
    const holdsPlan = lastPlan === json;
    const today = new Date().toDateString();
    const reminderKey = json + ':' + app.completionNotifications;
    if (lastNotificationPlan !== reminderKey || lastNotificationDay !== today) {
      await scheduleWellbeingNotifications(plan); lastNotificationPlan = reminderKey; lastNotificationDay = today;
    }
    return holdsPlan;
  });
  queue = operation.then(() => undefined, () => undefined);
  return operation;
}
function inHardMode(platform: SocialAppId): boolean {
  const strict = useAppStore.getState().strictSession;
  return Boolean(strict && strict.endsAt > Date.now() && (strict.protectedPlatforms ?? strict.appIds).includes(platform));
}
function inStrictRoutine(platform: SocialAppId): boolean {
  return activeRoutines(useAppStore.getState().schedules).some((routine) => routine.strict && routine.apps.includes(platform) && !routine.allowedApps?.includes(platform));
}
/** The phone holds one opening at a time, so a shorter one would end the group break early. */
function refuseDuringGroupBreak() {
  if (runningGroupBreak(useWellbeingStore.getState().temporary)) throw new Error('groupBreakRunning');
}
export async function startTemporaryAccess(platform: SocialAppId, minutes: number): Promise<void> {
  const app = useAppStore.getState();
  if (!canUseFeature(useSubscriptionStore.getState().isPro, 'temporaryAccess')) throw new Error('proRequired');
  // Supervised phones have no breaks in this version.
  if (isFamilyDevice()) throw new Error('supervised');
  // Hard Mode allows a few short breaks a day; strict routines allow none.
  const hardMode = inHardMode(platform);
  if (hardMode && (breaksLeft(useWellbeingStore.getState().breaks) === 0 || minutes > 15)) throw new Error('noBreaksLeft');
  refuseDuringGroupBreak();
  if (inStrictRoutine(platform)) throw new Error('strictActive');
  const status = await protectionBridge.getStatus();
  if (!status.supported || !status.authorized || !status.selectedCount) throw new Error('nativeUnavailable');
  if (!useWellbeingStore.getState().nativeApps.includes(platform) && !shortVideoBlockedApps(app.apps).includes(platform) && !hardMode) throw new Error('selectProtectedApp');
  if (status.protectedPlatforms && !status.protectedPlatforms.includes(platform) && useWellbeingStore.getState().temporary?.platform !== platform) throw new Error('selectProtectedApp');
  // iOS breaks shorter than 15 minutes end on the monitor's early warning (see ProtectionShared.register).
  const access = createTemporaryAccess(platform, minutes, Platform.OS === 'ios' ? 5 : 1);
  const previous = useWellbeingStore.getState().temporary;
  useWellbeingStore.getState().setTemporary(access);
  try { lastPlan = ''; await reconcileProtection(true); }
  catch { useWellbeingStore.getState().setTemporary(previous); throw new Error('nativeUnavailable'); }
  if (hardMode) useWellbeingStore.getState().recordBreak(localDayKey());
  void track({ type: 'PROTECTION_EVENT', event: 'temporary_access_started', platform, durationMs: minutes * 60_000, timestamp: access.startedAt });
  if (previous) recordCompletion(previous);
}
/**
 * Post mode (free): opens the real app for the time the person picked (5 to 30 minutes), a few times a day.
 * Not on supervised phones, not in Hard Mode, and not while a strict routine covers the app.
 */
export async function startPostMode(platform: SocialAppId, requested?: number): Promise<void> {
  const minutes = postModeMinutes(requested);
  const wellbeing = useWellbeingStore.getState();
  if (isFamilyDevice()) throw new Error('supervised');
  if (postsLeft(wellbeing.posts) === 0) throw new Error('noPostsLeft');
  const hardMode = inHardMode(platform);
  if (hardMode || inStrictRoutine(platform)) throw new Error('strictActive');
  refuseDuringGroupBreak();
  const status = await protectionBridge.getStatus();
  if (!status.supported || !status.authorized) throw new Error('nativeUnavailable');
  const access = createTemporaryAccess(platform, minutes, Platform.OS === 'ios' ? 5 : 1, Date.now(), 'post');
  const previous = wellbeing.temporary;
  wellbeing.setTemporary(access);
  try { lastPlan = ''; await reconcileProtection(true); }
  catch { useWellbeingStore.getState().setTemporary(previous); throw new Error('nativeUnavailable'); }
  useWellbeingStore.getState().recordPost(localDayKey());
  void track({ type: 'PROTECTION_EVENT', event: 'temporary_access_started', platform, durationMs: minutes * 60_000, timestamp: access.startedAt });
  if (previous) recordCompletion(previous);
}
/**
 * OwnMinute Together (free): opens one blocked app for a day. The phone blocks it again by itself, also when OwnMinute is
 * closed. The group hears about it from services/together/sync.ts, only after this worked.
 */
export async function startGroupBreak(platform: SocialAppId): Promise<TemporaryAccess> {
  if (isFamilyDevice()) throw new Error('supervised');
  if (inHardMode(platform) || inStrictRoutine(platform)) throw new Error('strictActive');
  refuseDuringGroupBreak();
  const status = await protectionBridge.getStatus();
  if (!status.supported || !status.authorized) throw new Error('nativeUnavailable');
  const blocked = shortVideoBlockedApps(useAppStore.getState().apps).includes(platform) && (status.protectedPlatforms?.includes(platform) ?? true);
  const previous = useWellbeingStore.getState().temporary;
  // Post mode may have this app open right now; it is still one of the blocked apps.
  if (!blocked && previous?.platform !== platform) throw new Error('selectProtectedApp');
  const access = createTemporaryAccess(platform, GROUP_BREAK_MINUTES, 5, Date.now(), 'group');
  useWellbeingStore.getState().setTemporary(access);
  try { lastPlan = ''; await reconcileProtection(true); }
  catch { useWellbeingStore.getState().setTemporary(previous); throw new Error('nativeUnavailable'); }
  void track({ type: 'PROTECTION_EVENT', event: 'temporary_access_started', platform, durationMs: GROUP_BREAK_MINUTES * 60_000, timestamp: access.startedAt });
  if (previous) recordCompletion(previous);
  return access;
}
function recordCompletion(access: NonNullable<ReturnType<typeof useWellbeingStore.getState>['temporary']>) {
  const timestamp = Math.min(Date.now(), access.endsAt);
  void track({ type: 'PROTECTION_EVENT', event: 'temporary_access_completed', platform: access.platform, durationMs: Math.max(0, timestamp - access.startedAt), timestamp, eventId: access.id + ':completed' });
}
export async function endTemporaryAccess(): Promise<void> {
  const previous = useWellbeingStore.getState().temporary;
  useWellbeingStore.getState().setTemporary(null);
  lastPlan = '';
  try { await reconcileProtection(true); } catch { useWellbeingStore.getState().setTemporary(previous); throw new Error('nativeUnavailable'); }
  if (previous) recordCompletion(previous);
}
export function resetProtectionController() { lastPlan = ''; lastNotificationPlan = ''; lastNotificationDay = ''; }

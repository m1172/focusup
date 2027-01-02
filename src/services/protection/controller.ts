import { blockReason, selectedApps, validFocus, type Distractions } from './limits';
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
let changeQueue: Promise<void> = Promise.resolve();

function serializeChange<T>(change: () => Promise<T>): Promise<T> {
  const operation = changeQueue.then(change);
  changeQueue = operation.then(() => undefined, () => undefined);
  return operation;
}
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
    const billing = useSubscriptionStore.getState();
    // Only the server's answer ends these. Around a renewal `isPro` is briefly false; the plan below skips them until then.
    if (billing.status?.tier === 'free' && (wellbeing.focus || wellbeing.jailed.length)) {
      useWellbeingStore.setState({ focus: null, jailed: [] });
    } else if (wellbeing.focus && wellbeing.focus.endsAt <= Date.now()) {
      useWellbeingStore.setState({ focus: null });
    }
    const latest = useWellbeingStore.getState();
    // Family rules (OwnMinute Family) are added on top of the personal plan; they never weaken it.
    const plan = applyFamilyToPlan(buildNativePlan({ baseline: latest.nativeApps, filterBlocked: shortVideoBlockedApps(app.apps), websites: blockedWebsites(app.apps), adultFilter: latest.adultFilter, uninstallProtection: latest.uninstallProtection, dailyLimits: latest.dailyLimits, reset: latest.reset, focus: latest.focus, jailed: latest.jailed, routines: app.schedules, sleep: latest.sleep, strict: app.strictSession, temporary: latest.temporary, isPro: useSubscriptionStore.getState().isPro }), currentSupervisionRules());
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
export function startTemporaryAccess(platform: SocialAppId, minutes: number): Promise<void> {
  return serializeChange(() => applyBreak(platform, minutes));
}

async function applyBreak(platform: SocialAppId, minutes: number): Promise<void> {
  const app = useAppStore.getState();
  if (!canUseFeature(useSubscriptionStore.getState().isPro, 'temporaryAccess')) throw new Error('proRequired');
  if (blockReason(platform, useWellbeingStore.getState())) throw new Error('strictActive');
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
  if (blockReason(platform, useWellbeingStore.getState())) throw new Error('strictActive');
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
export function startPostMode(platform: SocialAppId, requested?: number, open?: () => Promise<boolean>): Promise<void> {
  return serializeChange(() => applyPostMode(platform, requested, open));
}

async function applyPostMode(platform: SocialAppId, requested?: number, open?: () => Promise<boolean>): Promise<void> {
  const minutes = postModeMinutes(requested);
  const wellbeing = useWellbeingStore.getState();
  if (isFamilyDevice()) throw new Error('supervised');
  if (postsLeft(wellbeing.posts, new Date(), wellbeing.postLimit) === 0) throw new Error('noPostsLeft');
  // Without Pro a saved Hard Mode blocks nothing, so it must not stop a post either.
  if (canUseFeature(useSubscriptionStore.getState().isPro, 'strictMode') && (inHardMode(platform) || inStrictRoutine(platform))) throw new Error('strictActive');
  refuseDuringGroupBreak();
  const status = await protectionBridge.getStatus();
  if (!status.supported || !status.authorized) throw new Error('nativeUnavailable');
  const access = createTemporaryAccess(platform, minutes, Platform.OS === 'ios' ? 5 : 1, Date.now(), 'post');
  const previous = wellbeing.temporary;
  wellbeing.setTemporary(access);
  try { lastPlan = ''; await reconcileProtection(true); }
  catch { useWellbeingStore.getState().setTemporary(previous); throw new Error('nativeUnavailable'); }
  if (open && !await open()) {
    useWellbeingStore.getState().setTemporary(previous);
    await reconcileProtection().catch(() => undefined);
    throw new Error('appNotOpened');
  }
  useWellbeingStore.getState().recordPost(localDayKey());
  void track({ type: 'PROTECTION_EVENT', event: 'temporary_access_started', platform, durationMs: minutes * 60_000, timestamp: access.startedAt });
  if (previous) recordCompletion(previous);
}
/**
 * OwnMinute Together (free): opens one blocked app for a day. The phone blocks it again by itself, also when OwnMinute is
 * closed. The group hears about it from services/together/sync.ts, only after this worked.
 */
export function startGroupBreak(platform: SocialAppId): Promise<TemporaryAccess> {
  return serializeChange(() => applyGroupBreak(platform));
}

async function applyGroupBreak(platform: SocialAppId): Promise<TemporaryAccess> {
  if (isFamilyDevice()) throw new Error('supervised');
  // Focus Mode and App Jail stay closed until the person ends them, like Hard Mode.
  if (inHardMode(platform) || inStrictRoutine(platform) || blockReason(platform, useWellbeingStore.getState())) throw new Error('strictActive');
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
export function endTemporaryAccess(): Promise<void> {
  return serializeChange(endAccess);
}

async function endAccess(): Promise<void> {
  const previous = useWellbeingStore.getState().temporary;
  useWellbeingStore.getState().setTemporary(null);
  lastPlan = '';
  try { await reconcileProtection(true); } catch { useWellbeingStore.getState().setTemporary(previous); throw new Error('nativeUnavailable'); }
  if (previous) recordCompletion(previous);
}
export function resetProtectionController() { lastPlan = ''; lastNotificationPlan = ''; lastNotificationDay = ''; }

/** Change only the selected app's restrictions. A failed native start must not leave a browser-only block. */
export function changeDistractions(change: Partial<Distractions>) {
  return serializeChange(() => applyDistractions(change));
}

async function applyDistractions(change: Partial<Distractions>) {
  const before = useWellbeingStore.getState();
  if (change.focus && !validFocus(change.focus)) throw new Error('unsupported');
  const next = { focus: before.focus, jailed: before.jailed, ...change };
  const adding = [...new Set([...(change.focus?.platforms ?? []), ...next.jailed.filter(id => !before.jailed.includes(id))])];
  if (adding.length) {
    if (isFamilyDevice() || !canUseFeature(useSubscriptionStore.getState().isPro, 'distractingApps')) throw new Error('proRequired');
    if (selectedApps(adding).length !== adding.length) throw new Error('unsupported');
    const status = await protectionBridge.getStatus();
    if (!status.supportsDistractions || !status.authorized ||
        (Platform.OS === 'ios' && adding.some(id => !status.selectedPlatforms?.includes(id)))) throw new Error('nativeUnavailable');
  }
  const access = useWellbeingStore.getState().temporary;
  // A group break stays: the group knows about it, and these blocks win while they last.
  const cancelBreak = access && access.kind !== 'post' && access.kind !== 'group' && blockReason(access.platform, next);
  useWellbeingStore.setState({ ...change, ...(cancelBreak ? { temporary: null } : {}) });
  try {
    await reconcileProtection(adding.length > 0);
    if (adding.length) {
      const status = await protectionBridge.getStatus();
      if (adding.some(id => !(access?.kind === 'post' && access.platform === id && access.endsAt > Date.now()) &&
        !(status.fullyBlockedPlatforms ?? status.protectedPlatforms)?.includes(id))) throw new Error('nativeUnavailable');
    }
    if (cancelBreak) recordCompletion(access);
  } catch (error) {
    useWellbeingStore.setState({ focus: before.focus, jailed: before.jailed, ...(cancelBreak ? { temporary: access } : {}) });
    await reconcileProtection().catch(() => undefined);
    throw error;
  }
}

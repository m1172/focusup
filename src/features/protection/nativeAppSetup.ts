import { Alert, Platform } from 'react-native';
import i18n from '../../i18n';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { reconcileProtection, resetProtectionController } from '../../services/protection/controller';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import type { SocialAppId } from '../../types/app';
import type { NativeProtectionStatus } from '../../services/protection/types';
import { isFamilyDevice } from '../../store/familyStore';
import { accessPrivacy, accessSteps, askAccess, type AccessRequest } from './accessPrompt';

/** `active` means FocusUp can block the original app: permission granted and, on iOS, the app picked in Apple's list. */
export type NativeBlockState = 'unsupported' | 'needsPermission' | 'needsSelection' | 'active';

/**
 * Android identifies the app by package, so only iOS needs a selection. A supervised iPhone must hold the
 * child (Family Sharing) authorization; a personal one does not count for family rules.
 */
export function nativeBlockState(status: NativeProtectionStatus, appId: SocialAppId, supervised = isFamilyDevice()): NativeBlockState {
  if (!status.supported) return 'unsupported';
  if (!status.authorized) return 'needsPermission';
  if (supervised && Platform.OS === 'ios' && status.member !== 'child') return 'needsPermission';
  if (Platform.OS !== 'ios') return 'active';
  // Builds before `selectedPlatforms` only report apps the current plan protects.
  return (status.selectedPlatforms ?? status.protectedPlatforms)?.includes(appId) ? 'active' : 'needsSelection';
}

/**
 * An app counts as added (protected) only while its real app is blocked through Screen Time (iOS)
 * or the Accessibility service (Android). Until the phone first answers, the saved switch is trusted,
 * so the Protect tab does not flash every app as removed on launch.
 */
export function isRealAppBlocked(appId: SocialAppId, blockSwitchOn: boolean, status: NativeProtectionStatus, checked: boolean): boolean {
  if (!blockSwitchOn) return false;
  return !checked || nativeBlockState(status, appId) === 'active';
}

/**
 * Apple's rule (App Review 5.1.1(iv)): a message shown before a system permission request must always lead to
 * that request, so on iOS it has one button and cannot be skipped or closed. The user says yes or no in
 * Apple's own prompt. Android keeps "Not now": Google requires a way to decline the Accessibility disclosure.
 */
export function permissionMessageMustContinue(platform: string = Platform.OS): boolean {
  return platform === 'ios';
}

const confirm = (title: string, message: string, action: string) => new Promise<boolean>((resolve) => {
  Alert.alert(title, message, [
    { text: i18n.t('subscription.notNow'), style: 'cancel', onPress: () => resolve(false) },
    { text: action, onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) });
});

/** The access page when it is mounted; the same words in a system alert otherwise. */
export const explainAccess = (request: Omit<AccessRequest, 'mustContinue'>, asksSystem: boolean): Promise<boolean> => {
  const mustContinue = asksSystem && permissionMessageMustContinue();
  const page = askAccess({ ...request, mustContinue });
  if (page) return page;
  const message = [request.body, request.steps.map((step) => step.text).join('\n'), request.privacy].filter(Boolean).join('\n\n');
  if (!mustContinue) return confirm(request.title, message, request.action);
  return new Promise<boolean>((resolve) => {
    Alert.alert(request.title, message, [{ text: request.action, onPress: () => resolve(true) }], { cancelable: false });
  });
};

/** The explanation shown right before the system permission request. Resolves false only where it may be declined. */
export const explainPermission = (title: string, privacy: string, action: string = i18n.t('wellbeing.authorize')) =>
  explainAccess({ title, steps: [], privacy, action }, true);

/** A supervised iPhone asks for the child authorization; every other phone keeps the personal one. */
async function requestAuthorizationForThisPhone(): Promise<boolean> {
  if (Platform.OS === 'ios' && isFamilyDevice()) {
    const result = await protectionBridge.requestChildAuthorization();
    if (result !== 'approved') Alert.alert(i18n.t('family.child.screenTimeTitle'), i18n.t(`family.child.screenTime.${result}`));
    return result === 'approved';
  }
  return protectionBridge.requestAuthorization();
}

async function refreshStatus() {
  const status = await protectionBridge.getStatus();
  useProtectionStatusStore.getState().setStatus(status);
  return status;
}

/**
 * Asks for system permission and, on iOS, the app selection that lets FocusUp block the original app.
 * Android finishes in system Accessibility settings, so it returns `needsPermission` while the user is there.
 * `cancelled` means the user said no to FocusUp's explanation or Apple's picker.
 */
export async function setUpNativeAppBlock(appId: SocialAppId, name: string, options: { feature?: string; confirmed?: boolean; title?: string } = {}): Promise<NativeBlockState | 'cancelled'> {
  let status = await refreshStatus();
  const state = nativeBlockState(status, appId);
  if (state === 'unsupported' || state === 'active') return state;
  // Turning a filter on explains why the app gets blocked; the settings card only names the step.
  const title = options.title ?? i18n.t(options.feature ? 'browser.nativeBlockFirst' : 'wellbeing.disclosureTitle', { name });
  const ios = Platform.OS === 'ios';
  const body = options.feature ? i18n.t('browser.nativeBlockFirstBody', { name, feature: options.feature }) : undefined;
  if (state === 'needsPermission') {
    if (!options.confirmed && !await explainAccess({ title, body, steps: accessSteps('needsPermission', appId, ios), privacy: accessPrivacy('needsPermission', ios), action: i18n.t('wellbeing.authorize') }, true)) return 'cancelled';
    if (!await requestAuthorizationForThisPhone()) return 'needsPermission';
    status = await refreshStatus();
    if (nativeBlockState(status, appId) === 'needsPermission') return 'needsPermission';
  } else if (!options.confirmed && !await explainAccess({ title, body, steps: accessSteps('needsSelection', appId, ios), action: i18n.t('browser.nativeBlockChooseAction') }, false)) return 'cancelled';
  // A picked app is ready even when the status cannot say so yet (builds before `selectedPlatforms`).
  let picked = false;
  if (nativeBlockState(status, appId) === 'needsSelection') {
    if (await protectionBridge.selectApps(appId) === 0) { await refreshStatus(); return 'cancelled'; }
    picked = true;
  }
  resetProtectionController();
  await reconcileProtection();
  const next = nativeBlockState(await refreshStatus(), appId);
  return picked && next === 'needsSelection' ? 'active' : next;
}

/** Android: the filter waits while the user turns on the Accessibility service, then turns on when FocusUp returns. */
let pendingEnable: { appId: SocialAppId; enable: (blocked: boolean) => void; until: number } | null = null;
useProtectionStatusStore.subscribe(({ status }) => {
  if (!pendingEnable) return;
  if (Date.now() > pendingEnable.until) { pendingEnable = null; return; }
  if (nativeBlockState(status, pendingEnable.appId) !== 'active') return;
  const { enable } = pendingEnable;
  pendingEnable = null;
  enable(true);
});

/**
 * Reels/Shorts blocking requires blocking the original app first. Calls `enable` once FocusUp can block it,
 * or right away on builds that cannot block other apps (Expo Go, simulators), where only the in-app filter exists.
 * `blocked` says whether the original app is really blocked now.
 */
export async function enableAfterNativeBlock(appId: SocialAppId, name: string, feature: string, enable: (blocked: boolean) => void, options: { confirmed?: boolean; title?: string } = {}): Promise<NativeBlockState | 'cancelled'> {
  pendingEnable = null;
  const state = await setUpNativeAppBlock(appId, name, { feature, ...options });
  if (state === 'active' || state === 'unsupported') { enable(state === 'active'); return state; }
  if (state === 'needsPermission' && Platform.OS === 'android') pendingEnable = { appId, enable, until: Date.now() + 10 * 60_000 };
  return state;
}

/** The apps in the order to ask about them: the explanation names the first, so that one must still need access. */
export function needsAccessFirst<T extends SocialAppId>(status: NativeProtectionStatus, appIds: T[]): T[] {
  const ready = (appId: T) => nativeBlockState(status, appId) === 'active';
  return [...appIds.filter((appId) => !ready(appId)), ...appIds.filter(ready)];
}

/**
 * Adds several apps after one explanation. Android's one permission covers them all, so they are added together.
 * iOS asks for Screen Time once and then opens Apple's list for each app: OwnMinute cannot see which app was ticked,
 * only which question it answered. An app left out of the list does not stop the others.
 * `pause` lets Apple's list close first; nothing can open over a closing one.
 */
export async function enableAppsAfterNativeBlock(apps: { appId: SocialAppId; name: string; feature: string }[], enable: (appId: SocialAppId, blocked: boolean) => void, pause = 700): Promise<NativeBlockState | 'cancelled'> {
  const [first, ...rest] = apps;
  if (!first) return 'cancelled';
  const together = Platform.OS === 'ios' ? [first] : apps;
  const state = await enableAfterNativeBlock(first.appId, first.name, first.feature, (blocked) => { for (const app of together) enable(app.appId, blocked); }, { confirmed: true });
  if (Platform.OS !== 'ios' || state === 'needsPermission' || state === 'unsupported') return state;
  for (const app of rest) {
    await new Promise((resolve) => setTimeout(resolve, pause));
    await enableAfterNativeBlock(app.appId, app.name, app.feature, (blocked) => enable(app.appId, blocked), { title: i18n.t('ui.nextAppTitle', { name: app.name }) });
  }
  return state;
}

/** Website blocking and other device-wide settings need only the system permission, not an app selection. */
export async function ensureNativeAuthorization(): Promise<'authorized' | 'unsupported' | 'needsPermission' | 'cancelled'> {
  const status = await refreshStatus();
  if (!status.supported) return 'unsupported';
  if (status.authorized) return 'authorized';
  const disclosure = i18n.t(Platform.OS === 'ios' ? 'wellbeing.disclosureIOS' : 'wellbeing.disclosureAndroid');
  if (!await explainPermission(i18n.t('wellbeing.disclosureTitle'), disclosure)) return 'cancelled';
  if (!await requestAuthorizationForThisPhone()) return 'needsPermission';
  return (await refreshStatus()).authorized ? 'authorized' : 'needsPermission';
}

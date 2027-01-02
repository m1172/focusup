import { changeReset } from '../protection/limits';
import { PRO_ENABLED } from '../../config/release';
import * as Notifications from 'expo-notifications';
import { useAppStore } from '../../store/appStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { useOnboardingStore } from '../../store/onboardingStore';
import { activeRoutines } from '../protection/engine';
import { reconcileProtection } from '../protection/controller';
import { BackendError } from './client';
import { captureSettingsBackup } from './settingsBackup';
import { isCloudSettings } from './settingsValidation';
import { applyCloudOnboarding } from './onboardingBackup';
import { readExtensions } from './settingsExtensions';
import { languageAfterRestore } from '../../utils/languages';
import type { Locale } from '../../types/app';

export function assertRestoreAllowed() {
  const app = useAppStore.getState();
  if (!useAppStore.persist.hasHydrated() || !useWellbeingStore.persist.hasHydrated() || !useOnboardingStore.persist.hasHydrated()) throw new BackendError(0, 'LOCAL_NOT_READY', 'Local settings are still loading.');
  if (PRO_ENABLED && (app.strictSession && app.strictSession.endsAt > Date.now() || activeRoutines(app.schedules).some((item) => item.strict))) throw new BackendError(409, 'STRICT_ACTIVE', 'Wait until Strict Mode or your strict routine ends before restoring.');
}
/** Explicit restore only. Device permissions, active sessions, native selections
 * and purchase entitlements are preserved. Native-application failure rolls back. */
export async function restoreCloudSettings(value: unknown): Promise<void> {
  if (!isCloudSettings(value)) throw new BackendError(400, 'INVALID_BACKUP', 'This backup cannot be restored.');
  assertRestoreAllowed();
  let remindersAllowed = false;
  try { remindersAllowed = (await Notifications.getPermissionsAsync()).granted; } catch { /* Do not request permission during restore. */ }
  assertRestoreAllowed();
  const before = useWellbeingStore.getState();
  const previous = captureSettingsBackup();
  // Kept apart: a backup can't name every app language.
  const previousLanguage = useAppStore.getState().selectedLanguage;
  const next = JSON.parse(JSON.stringify(value)) as typeof value;
  if (PRO_ENABLED && !remindersAllowed) {
    next.preferences.completionNotifications = false;
    next.preferences.schedules = next.preferences.schedules.map((item) => ({ ...item, notify: false }));
    next.wellbeing.sleep.notify = false;
  }
  // Onboarding answers are applied separately below, never as app settings.
  const apply = (snapshot: typeof value, selectedLanguage: Locale) => {
    const extended = readExtensions(snapshot);
    useAppStore.setState({ ...snapshot.preferences, selectedLanguage, apps: extended.apps });
    // A backup without extensions (an older build) leaves grayscale and daily limits as they are on this phone.
    useWellbeingStore.setState({ ...snapshot.wellbeing,
      reset: snapshot.extensions?.resetMinute === undefined ? before.reset : changeReset(before.reset, snapshot.extensions.resetMinute),
      postLimit: snapshot.extensions?.postLimit ?? before.postLimit,
      ...(extended.grayscale !== null ? { grayscale: extended.grayscale } : {}), ...(extended.dailyLimits !== null ? { dailyLimits: extended.dailyLimits } : {}),
      ...(extended.sessionLimits !== null ? { sessionLimits: extended.sessionLimits } : {}) });
  };
  apply(next, languageAfterRestore(previousLanguage, next.preferences.selectedLanguage));
  try { await reconcileProtection(); }
  catch {
    apply(previous, previousLanguage);
    useWellbeingStore.setState({ reset: before.reset, postLimit: before.postLimit });
    try { await reconcileProtection(); } catch { /* Keep the original local settings; report native failure. */ }
    throw new BackendError(0, 'RESTORE_FAILED', 'Restoring protection failed; your previous settings were kept.');
  }
  applyCloudOnboarding(next.onboarding);
}

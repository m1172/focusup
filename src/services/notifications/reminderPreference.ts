import { useAppStore } from '../../store/appStore';
import { requestNotificationPermission } from './notificationService';

/**
 * Turns reminders on after the person switched them on, so the system's own question is the only one. A message
 * of ours with a Cancel button in front of it is what App Review 5.1.1(iv) forbids.
 */
export async function requestWellbeingReminders(): Promise<boolean> {
  const granted = await requestNotificationPermission();
  if (granted) useAppStore.getState().setCompletionNotifications(true);
  return granted;
}

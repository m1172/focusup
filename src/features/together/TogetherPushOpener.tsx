import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { usePathname, useRootNavigationState } from 'expo-router';
import { isTogetherPush } from '../../services/notifications/supportPush';
import { refreshTogether } from '../../services/together/sync';
import { openGroup } from './openGroup';
import { useLaunchDone } from '../auth/useLaunchDone';

/** Opens the group when its notification is tapped, also from a cold start, and fetches news when one arrives. */
export function TogetherPushOpener({ enabled }: { enabled: boolean }) {
  const navigation = useRootNavigationState();
  const pathname = usePathname();
  const response = Notifications.useLastNotificationResponse();
  const launched = useLaunchDone();
  const ready = enabled && launched && Boolean(navigation?.key);
  useEffect(() => {
    if (!enabled) return;
    const received = Notifications.addNotificationReceivedListener((notification) => { if (isTogetherPush(notification)) void refreshTogether(); });
    return () => received.remove();
  }, [enabled]);
  useEffect(() => {
    if (!ready || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER || !isTogetherPush(response.notification)) return;
    // Clearing first keeps the same tap from opening the group again after a remount.
    Notifications.clearLastNotificationResponse();
    if (pathname !== '/together') openGroup();
  }, [ready, response, pathname]);
  return null;
}

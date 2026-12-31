import { useCallback, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Crypto from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import { accountApi } from '../../services/backend/accountSession';
import { setForegroundNotificationFilter } from '../../services/notifications/notificationService';
import { isTogetherPush } from '../../services/notifications/supportPush';
import { refreshTogether } from '../../services/together/sync';
import { useTogetherStore } from '../../store/togetherStore';
import { syncSupportPush } from '../support/push';
import { createChatController } from './chatController';
import { togetherRows } from './rows';

/** Removes the group's notifications from the tray once the chat that shows them is open. */
async function dismissTogetherNotifications() {
  const presented = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(presented.filter(isTogetherPush).map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier)));
}

/** The group's chat. It asks for news only while the screen is focused and the app is in front. */
export function useTogetherChat() {
  const messages = useTogetherStore((state) => state.messages);
  const myMemberId = useTogetherStore((state) => state.me?.memberId ?? '');
  const [version, setVersion] = useState(0);
  const [chat] = useState(() => createChatController({
    api: { sendTogetherMessage: (id, body) => accountApi().sendTogetherMessage(id, body), getOlderTogether: (before) => accountApi().getOlderTogether(before) },
    store: useTogetherStore, refresh: () => refreshTogether(), newId: () => Crypto.randomUUID(), onChange: () => setVersion((value) => value + 1),
  }));

  useFocusEffect(useCallback(() => {
    const front = () => { chat.setActive(true); void dismissTogetherNotifications().catch(() => undefined); };
    if (AppState.currentState === 'active') front();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') front(); else chat.setActive(false); });
    // The open chat shows a message itself, so it fetches at once instead of showing a banner.
    setForegroundNotificationFilter(isTogetherPush);
    const received = Notifications.addNotificationReceivedListener((notification) => { if (isTogetherPush(notification)) chat.pushed(); });
    void syncSupportPush();
    return () => { chat.setActive(false); subscription.remove(); received.remove(); setForegroundNotificationFilter(null); };
  }, [chat]));

  const { pending, problem } = chat.state();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` stands for the controller's unsent messages.
  const rows = useMemo(() => togetherRows(messages, pending, new Date(), myMemberId), [messages, myMemberId, version]);
  return {
    rows, problem, retry: chat.retry, loadOlder: chat.loadOlder,
    send: (body: string) => {
      // Writing is when a notification is worth asking for; the prompt appears once per device.
      void syncSupportPush(true);
      return chat.send(body);
    },
  };
}

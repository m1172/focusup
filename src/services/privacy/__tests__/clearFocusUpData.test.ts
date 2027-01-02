import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { clearInstagramAccounts } from '../../social-browser/instagramAccounts';
import { clearFocusUpData } from '../clearFocusUpData';
import { protectionBridge } from '../../protection/nativeBridge';
import { forgetAccountSession } from '../../backend/accountSession';
import { USAGE_HISTORY_KEY } from '../../device-usage/usageSnapshots';

jest.mock('../../social-browser/instagramAccounts', () => ({ clearInstagramAccounts: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../backend/accountSession', () => ({ forgetAccountSession: jest.fn().mockResolvedValue(undefined) }));
jest.mock('expo-notifications', () => ({ getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([{ identifier: 'focusup-wellbeing:access', content: { data: {} } }, { identifier: 'store-other', content: { data: { kind: 'unrelated' } } }]), cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../protection/nativeBridge', () => ({ protectionBridge: { reset: jest.fn().mockResolvedValue(undefined), clearBrowserData: jest.fn().mockResolvedValue(true) } }));
jest.mock('../../protection/controller', () => ({ resetProtectionController: jest.fn() }));
jest.mock('../../strict-mode/strictModeController', () => ({ reconcileStrictModeState: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../analytics/sessionTracker', () => ({ endSession: jest.fn().mockResolvedValue(undefined), resetSessionTracker: jest.fn() }));

it('clears FocusUp-owned storage and reminders while preserving unrelated data and store identity', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem('revenuecat-customer', 'store-owned');
  await AsyncStorage.setItem('unrelated-preferences', 'keep');
  await AsyncStorage.setItem('@focusup/local-analytics/events', '[]');
  await AsyncStorage.setItem('focusup-preferences-v1', '{}');
  await AsyncStorage.setItem(USAGE_HISTORY_KEY, '{"firstSeenAt":1,"snapshots":[],"lastWeeklyEventWeek":0}');
  const result = await clearFocusUpData();
  expect(result.browserDataCleared).toBe(true);
  expect(forgetAccountSession).toHaveBeenCalled();
  expect(clearInstagramAccounts).toHaveBeenCalled();
  expect(protectionBridge.reset).toHaveBeenCalled();
  expect(await AsyncStorage.getItem('@focusup/local-analytics/events')).toBeNull();
  expect(await AsyncStorage.getItem(USAGE_HISTORY_KEY)).toBeNull();
  expect(await AsyncStorage.getItem('@focusup/observability-consent')).toBe('denied');
  expect(await AsyncStorage.getItem('revenuecat-customer')).toBe('store-owned');
  expect(await AsyncStorage.getItem('unrelated-preferences')).toBe('keep');
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('focusup-wellbeing:access');
  expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith('store-other');
});

it('also forgets onboarding answers and the saved profile, so nothing is written back after the wipe', async () => {
  const { useOnboardingStore } = jest.requireActual<typeof import('../../../store/onboardingStore')>('../../../store/onboardingStore');
  const { useProfileStore } = jest.requireActual<typeof import('../../../store/profileStore')>('../../../store/profileStore');
  useOnboardingStore.getState().setShortFormMinutes(240);
  useOnboardingStore.getState().setReason({ kind: 'own', text: 'private words' });
  useProfileStore.getState().setProfile({ userId: '00000000-0000-0000-0000-000000000001', displayName: 'Ali', fetchedAt: Date.now() });
  const { useTogetherStore } = jest.requireActual<typeof import('../../../store/togetherStore')>('../../../store/togetherStore');
  useTogetherStore.setState({ userId: 'u1', pendingInvite: 'ABCDEFGH', outbox: [{ userId: 'u1', groupId: 'g1', type: 'leave' }] });
  await clearFocusUpData();
  expect(useTogetherStore.getState()).toEqual(useTogetherStore.getInitialState());
  expect(await AsyncStorage.getItem('focusup-together-v1')).toBeNull();
  expect(useOnboardingStore.getState().shortFormMinutes).toBe(useOnboardingStore.getInitialState().shortFormMinutes);
  expect(useOnboardingStore.getState().reason).toBeNull();
  const values = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
  expect(JSON.stringify(values)).not.toContain('private words');
  expect(useProfileStore.getState().profile).toBeNull();
  expect(await AsyncStorage.getItem('focusup-profile-v1')).toBeNull();
});

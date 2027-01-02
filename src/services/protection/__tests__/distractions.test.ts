import { changeDistractions, reconcileProtection, resetProtectionController, startGroupBreak, startPostMode } from '../controller';
import { createTemporaryAccess, GROUP_BREAK_MINUTES } from '../engine';
import { protectionBridge } from '../nativeBridge';
import { useWellbeingStore } from '../../../store/wellbeingStore';
import { useAppStore } from '../../../store/appStore';
import { useSubscriptionStore } from '../../../store/subscriptionStore';
import type { SubscriptionStatus } from '../../subscription/types';
import type { NativeProtectionPlan } from '../types';

jest.mock('react-native-purchases', () => ({ __esModule: true, default: {}, LOG_LEVEL: {}, PACKAGE_TYPE: {}, PURCHASES_ERROR_CODE: {} }));
jest.mock('react-native-purchases-ui', () => ({ __esModule: true, default: {} }));
jest.mock('../nativeBridge', () => ({ protectionBridge: { getStatus: jest.fn(), applyPlan: jest.fn() } }));
jest.mock('../../analytics/localAnalytics', () => ({ track: jest.fn().mockResolvedValue(true) }));
jest.mock('../../notifications/wellbeingNotifications', () => ({ scheduleWellbeingNotifications: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../../store/familyStore', () => ({ ...jest.requireActual('../../../store/familyStore'), isFamilyDevice: jest.fn(() => false) }));

const plan = (tier: 'free' | 'pro') => ({ tier }) as SubscriptionStatus;
const wellbeing = () => useWellbeingStore.getState();
const focusFor = (minutes: number) => ({ platforms: ['instagram' as const], startedAt: Date.now(), endsAt: Date.now() + minutes * 60_000 });

/** A phone that blocks what the last plan says, like the native code does. */
let applied: NativeProtectionPlan | null = null;
let blocks = true;
const lastPlan = () => applied!;

beforeEach(() => {
  applied = null;
  blocks = true;
  resetProtectionController();
  (protectionBridge.applyPlan as jest.Mock).mockImplementation(async (json: string) => { applied = JSON.parse(json); });
  (protectionBridge.getStatus as jest.Mock).mockImplementation(async () => {
    const closed = blocks && applied ? [...new Set([...(applied.jailed ?? []), ...(applied.focus?.platforms ?? [])])] : [];
    return { supported: true, authorized: true, supportsDistractions: true, selectedCount: 3, active: true,
      selectedPlatforms: ['instagram', 'youtube', 'tiktok'], protectedPlatforms: ['instagram', ...closed], fullyBlockedPlatforms: closed };
  });
  useAppStore.setState(useAppStore.getInitialState(), true);
  useWellbeingStore.setState(useWellbeingStore.getInitialState(), true);
  useSubscriptionStore.setState({ isPro: true, isInitialized: true, status: plan('pro') });
});

describe('App Jail and Focus Mode on the phone', () => {
  it('sends both to the phone, also for an app that is off on the Protect tab', async () => {
    useAppStore.getState().setAppEnabled('tiktok', false);
    await changeDistractions({ jailed: ['tiktok'] });
    await changeDistractions({ focus: focusFor(25) });
    expect(lastPlan().baseline).not.toContain('tiktok');
    expect(lastPlan().jailed).toEqual(['tiktok']);
    expect(lastPlan().focus?.platforms).toEqual(['instagram']);
    await changeDistractions({ focus: null });
    expect(lastPlan().focus).toBeNull();
    expect(lastPlan().jailed).toEqual(['tiktok']);
  });

  it('changes nothing when the phone does not block the app', async () => {
    blocks = false;
    await expect(changeDistractions({ jailed: ['youtube'] })).rejects.toThrow('nativeUnavailable');
    expect(wellbeing().jailed).toEqual([]);
    expect(lastPlan().jailed).toEqual([]);
  });

  it('needs Pro to start and a duration from 15 to 120 minutes', async () => {
    await expect(changeDistractions({ focus: focusFor(10) })).rejects.toThrow('unsupported');
    await expect(changeDistractions({ focus: focusFor(125) })).rejects.toThrow('unsupported');
    useSubscriptionStore.setState({ isPro: false });
    await expect(changeDistractions({ jailed: ['youtube'] })).rejects.toThrow('proRequired');
  });

  it('survives a renewal and ends only when the server says the plan is free', async () => {
    await changeDistractions({ jailed: ['youtube'] });
    // The saved plan ran out and the server has not answered yet.
    useSubscriptionStore.setState({ isPro: false, status: null });
    await reconcileProtection();
    expect(lastPlan().jailed).toEqual([]);
    expect(wellbeing().jailed).toEqual(['youtube']);
    useSubscriptionStore.setState({ isPro: true, status: plan('pro') });
    await reconcileProtection();
    expect(lastPlan().jailed).toEqual(['youtube']);
    useSubscriptionStore.setState({ isPro: false, status: plan('free') });
    await reconcileProtection();
    expect(wellbeing().jailed).toEqual([]);
  });
});

describe('together with breaks and Post mode', () => {
  it('ends a Pro break of the same app but leaves a group break running', async () => {
    useWellbeingStore.setState({ temporary: createTemporaryAccess('instagram', 15, 5) });
    await changeDistractions({ jailed: ['instagram'] });
    expect(wellbeing().temporary).toBeNull();
    await changeDistractions({ jailed: [] });
    const group = createTemporaryAccess('instagram', GROUP_BREAK_MINUTES, 5, Date.now(), 'group');
    useWellbeingStore.setState({ temporary: group });
    await changeDistractions({ jailed: ['instagram'] });
    expect(wellbeing().temporary).toEqual(group);
  });

  it('does not start a group break for a jailed app', async () => {
    await changeDistractions({ jailed: ['instagram'] });
    await expect(startGroupBreak('instagram')).rejects.toThrow('strictActive');
  });

  it('opens a jailed app for posting, and uses up a start only when the app opened', async () => {
    wellbeing().setPostLimit(1);
    await changeDistractions({ jailed: ['instagram'] });
    await expect(startPostMode('instagram', 5, async () => false)).rejects.toThrow('appNotOpened');
    expect(wellbeing().temporary).toBeNull();
    await startPostMode('instagram', 5, async () => true);
    expect(wellbeing().temporary?.kind).toBe('post');
    await expect(startPostMode('instagram', 5, async () => true)).rejects.toThrow('noPostsLeft');
  });
});

import { buildNativePlan, createTemporaryAccess, GROUP_BREAK_MINUTES, protectionReason, runningGroupBreak } from '../engine';
import { resetProtectionController, startGroupBreak, startPostMode, startTemporaryAccess } from '../controller';
import { protectionBridge } from '../nativeBridge';
import { defaultSleepPlan, useWellbeingStore } from '../../../store/wellbeingStore';
import { useAppStore } from '../../../store/appStore';
import { useSubscriptionStore } from '../../../store/subscriptionStore';
import { isFamilyDevice } from '../../../store/familyStore';

jest.mock('react-native-purchases', () => ({ __esModule: true, default: {}, LOG_LEVEL: {}, PACKAGE_TYPE: {}, PURCHASES_ERROR_CODE: {} }));
jest.mock('react-native-purchases-ui', () => ({ __esModule: true, default: {} }));
jest.mock('../nativeBridge', () => ({ protectionBridge: { getStatus: jest.fn(), applyPlan: jest.fn() } }));
jest.mock('../../analytics/localAnalytics', () => ({ track: jest.fn().mockResolvedValue(true) }));
jest.mock('../../notifications/wellbeingNotifications', () => ({ scheduleWellbeingNotifications: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../../store/familyStore', () => ({ ...jest.requireActual('../../../store/familyStore'), isFamilyDevice: jest.fn(() => false) }));

const DAY = 86_400_000;
const now = new Date(2027, 0, 11, 15, 0);
const free = { baseline: [], filterBlocked: ['instagram' as const], routines: [], sleep: defaultSleepPlan, strict: null, temporary: null, isPro: false };
const group = createTemporaryAccess('instagram', GROUP_BREAK_MINUTES, 5, now.getTime(), 'group');

describe('the one-day group break', () => {
  it('lasts a day, without Pro', () => {
    expect(group).toMatchObject({ platform: 'instagram', kind: 'group', endsAt: now.getTime() + DAY });
    expect(group.id).toMatch(/^group-/);
    expect(protectionReason('instagram', { ...free, temporary: group }, now)).toBe('temporary');
    expect(buildNativePlan({ ...free, temporary: group }, now).temporary).toEqual(group);
    expect(protectionReason('instagram', { ...free, temporary: group }, new Date(group.endsAt))).toBe('protected');
  });

  it('keeps 120 minutes for everything else', () => {
    expect(() => createTemporaryAccess('instagram', 1440, 5, now.getTime(), 'post')).toThrow(RangeError);
    expect(() => createTemporaryAccess('instagram', 1440, 5, now.getTime())).toThrow(RangeError);
    expect(() => createTemporaryAccess('instagram', 1441, 5, now.getTime(), 'group')).toThrow(RangeError);
  });

  it('gives way to Hard Mode, while a Pro break still lifts it', () => {
    const strict = { endsAt: now.getTime() + DAY, appIds: ['instagram' as const], filters: {} };
    const input = { ...free, isPro: true, strict, temporary: group };
    expect(protectionReason('instagram', input, now)).toBe('strict');
    expect(buildNativePlan(input, now).temporary).toBeNull();
    const pro = createTemporaryAccess('instagram', 15, 5, now.getTime());
    expect(protectionReason('instagram', { ...input, temporary: pro }, now)).toBe('temporary');
    // Hard Mode for another app, or already over, changes nothing.
    expect(buildNativePlan({ ...input, strict: { ...strict, appIds: ['youtube' as const] } }, now).temporary).toEqual(group);
    expect(buildNativePlan({ ...input, strict: { ...strict, endsAt: now.getTime() } }, now).temporary).toEqual(group);
  });

  it('is found only while it runs', () => {
    expect(runningGroupBreak(group, now.getTime())).toBe(group);
    expect(runningGroupBreak(group, group.endsAt)).toBeNull();
    expect(runningGroupBreak(createTemporaryAccess('instagram', 10, 5, now.getTime(), 'post'), now.getTime())).toBeNull();
    expect(runningGroupBreak(null)).toBeNull();
  });
});

describe('starting a group break', () => {
  const status = { supported: true, authorized: true, selectedCount: 1, active: true, protectedPlatforms: ['instagram', 'youtube'] };
  beforeEach(() => {
    resetProtectionController();
    (protectionBridge.getStatus as jest.Mock).mockResolvedValue(status);
    (protectionBridge.applyPlan as jest.Mock).mockResolvedValue(undefined);
    (isFamilyDevice as jest.Mock).mockReturnValue(false);
    useAppStore.setState(useAppStore.getInitialState(), true);
    useWellbeingStore.setState(useWellbeingStore.getInitialState(), true);
    useSubscriptionStore.setState({ isPro: true });
    for (const id of ['instagram', 'youtube'] as const) {
      useAppStore.getState().setAppEnabled(id, true);
      useAppStore.getState().setFilter(id, id === 'instagram' ? 'reels' : 'shorts', true);
      useAppStore.getState().setBlocking(id, 'blockNativeApp', true);
    }
  });

  it('opens the app for a day and tells the phone', async () => {
    const access = await startGroupBreak('instagram');
    expect(access.endsAt - access.startedAt).toBe(DAY);
    expect(useWellbeingStore.getState().temporary).toEqual(access);
    expect(JSON.parse((protectionBridge.applyPlan as jest.Mock).mock.lastCall![0]).temporary).toEqual(access);
    expect(useWellbeingStore.getState().posts.count).toBe(0);
    expect(useWellbeingStore.getState().breaks.count).toBe(0);
  });

  it('blocks Post mode and other breaks while it runs', async () => {
    const access = await startGroupBreak('instagram');
    for (const app of ['instagram', 'youtube'] as const) {
      await expect(startPostMode(app, 5)).rejects.toThrow('groupBreakRunning');
      await expect(startTemporaryAccess(app, 5)).rejects.toThrow('groupBreakRunning');
      await expect(startGroupBreak(app)).rejects.toThrow('groupBreakRunning');
    }
    expect(useWellbeingStore.getState().temporary).toEqual(access);
  });

  it('needs a blocked app and a phone that can block', async () => {
    await expect(startGroupBreak('tiktok')).rejects.toThrow('selectProtectedApp');
    (protectionBridge.getStatus as jest.Mock).mockResolvedValue({ ...status, protectedPlatforms: ['youtube'] });
    await expect(startGroupBreak('instagram')).rejects.toThrow('selectProtectedApp');
    (protectionBridge.getStatus as jest.Mock).mockResolvedValue({ ...status, authorized: false });
    await expect(startGroupBreak('instagram')).rejects.toThrow('nativeUnavailable');
    expect(useWellbeingStore.getState().temporary).toBeNull();
  });

  it('is refused in Hard Mode, in a strict schedule and on a supervised phone', async () => {
    useAppStore.setState({ strictSession: { endsAt: Date.now() + DAY, appIds: ['instagram'], filters: {} } });
    await expect(startGroupBreak('instagram')).rejects.toThrow('strictActive');
    useAppStore.setState({ strictSession: null, schedules: [{ id: 's', name: 's', start: '00:00', end: '23:59', weekdays: [0, 1, 2, 3, 4, 5, 6], apps: ['instagram'], enabled: true, strict: true }] });
    await expect(startGroupBreak('instagram')).rejects.toThrow('strictActive');
    useAppStore.setState({ schedules: [] });
    (isFamilyDevice as jest.Mock).mockReturnValue(true);
    await expect(startGroupBreak('instagram')).rejects.toThrow('supervised');
  });

  it('changes nothing when the phone refuses the plan', async () => {
    (protectionBridge.applyPlan as jest.Mock).mockRejectedValue(new Error('no'));
    await expect(startGroupBreak('instagram')).rejects.toThrow('nativeUnavailable');
    expect(useWellbeingStore.getState().temporary).toBeNull();
  });
});

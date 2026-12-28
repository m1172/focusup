import { limitsState, schedulesState, sleepClosedApps, sleepState } from '../routineState';
import { stepClock } from '../../../services/schedules/time';
import type { FocusSchedule } from '../../../types/app';
import type { SleepPlan } from '../../../services/protection/types';

const sleep: SleepPlan = { enabled: true, bedtime: '22:30', wakeTime: '07:00', windDownMinutes: 30, morningMinutes: 30, weekdays: [0, 1, 2, 3, 4, 5, 6], apps: ['instagram', 'youtube', 'tiktok'], allowedApps: [], notify: false };
const schedule = (id: string, enabled: boolean): FocusSchedule => ({ id, name: id, enabled, start: '09:00', end: '18:00', weekdays: [1, 2, 3, 4, 5], apps: ['instagram'] });

describe('what the Protect tab says about time rules', () => {
  it('shows the hours Sleep mode really closes the apps', () => {
    expect(sleepState(sleep)).toEqual({ on: true, key: 'simple.timeRange', params: { start: '22:00', end: '07:30' } });
    expect(sleepState({ ...sleep, windDownMinutes: 0, morningMinutes: 0 }).params).toEqual({ start: '22:30', end: '07:00' });
  });
  it('says off when Sleep mode is off or its plan is broken', () => {
    expect(sleepState({ ...sleep, enabled: false })).toEqual({ on: false, key: 'simple.off' });
    expect(sleepState({ ...sleep, bedtime: '25:00' }).on).toBe(false);
  });
  it('shows the hours of one schedule and counts several', () => {
    expect(schedulesState([])).toEqual({ on: false, key: 'simple.off' });
    expect(schedulesState([schedule('a', false)]).on).toBe(false);
    expect(schedulesState([schedule('a', true), schedule('b', false)])).toEqual({ on: true, key: 'simple.timeRange', params: { start: '09:00', end: '18:00' } });
    expect(schedulesState([schedule('a', true), schedule('b', true)])).toEqual({ on: true, key: 'simple.schedulesOn', params: { count: 2 } });
  });
  it('counts the apps that have a daily limit', () => {
    expect(limitsState({})).toEqual({ on: false, key: 'simple.limitsNone' });
    expect(limitsState({ instagram: 30, youtube: 45 })).toEqual({ on: true, key: 'simple.limitsOn', params: { count: 2 } });
  });
  it('folds the old stay-open list into one list of closed apps', () => {
    expect(sleepClosedApps({ apps: ['instagram', 'youtube', 'tiktok'], allowedApps: ['youtube'] })).toEqual(['instagram', 'tiktok']);
    expect(sleepClosedApps({ apps: ['instagram'], allowedApps: ['instagram'] })).toEqual(['instagram']);
  });
});

describe('stepping a clock time', () => {
  it('moves by 15 minutes and goes round midnight', () => {
    expect(stepClock('22:30', 1)).toBe('22:45');
    expect(stepClock('22:30', -1)).toBe('22:15');
    expect(stepClock('23:45', 1)).toBe('00:00');
    expect(stepClock('00:00', -1)).toBe('23:45');
  });
  it('snaps an odd time to the grid first', () => {
    expect(stepClock('22:37', 1)).toBe('22:45');
    expect(stepClock('22:37', -1)).toBe('22:30');
  });
  it('starts from the fallback when the time cannot be read', () => {
    expect(stepClock('9', 1)).toBe('09:15');
    expect(stepClock('', -1, 15, '22:30')).toBe('22:15');
  });
});

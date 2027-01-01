import { addSessionTime, SESSION_LIMIT_OPTIONS, SLEEP_TIMER_OPTIONS } from '../sessionLimit';
import { useWellbeingStore, validSessionLimits } from '../../../store/wellbeingStore';

describe('time limit per session', () => {
  it('counts only while OwnMinute is on screen', () => {
    expect(addSessionTime(10_000, 1_000, 2_000, true)).toBe(11_000);
    expect(addSessionTime(10_000, 1_000, 2_000, false)).toBe(10_000);
  });

  it('does not count a pause of the phone as time in the app', () => {
    // Timers stop while the phone sleeps; the first tick afterwards would otherwise add the whole night.
    expect(addSessionTime(10_000, 0, 8 * 60 * 60_000, true)).toBe(15_000);
    expect(addSessionTime(10_000, 5_000, 1_000, true)).toBe(10_000);
  });

  it('saves a limit per app and removes it', () => {
    useWellbeingStore.setState({ sessionLimits: {} });
    useWellbeingStore.getState().setSessionLimit('instagram', 10);
    useWellbeingStore.getState().setSessionLimit('youtube', 30);
    expect(useWellbeingStore.getState().sessionLimits).toEqual({ instagram: 10, youtube: 30 });
    useWellbeingStore.getState().setSessionLimit('instagram', null);
    expect(useWellbeingStore.getState().sessionLimits).toEqual({ youtube: 30 });
  });

  it('drops broken saved values and accepts every offered option', () => {
    expect(validSessionLimits({ instagram: 10, youtube: 0, tiktok: 1.5, other: 10 })).toEqual({ instagram: 10 });
    expect(validSessionLimits(null)).toEqual({});
    for (const minutes of SESSION_LIMIT_OPTIONS) expect(validSessionLimits({ tiktok: minutes })).toEqual({ tiktok: minutes });
    expect(SLEEP_TIMER_OPTIONS.every((minutes) => minutes > 0)).toBe(true);
  });
});

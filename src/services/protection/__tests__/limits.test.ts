import { blockReason, changeReset, limitWindow, savedUsage, validFocus, validReset } from '../limits';
import { buildNativePlan, postsLeft, protectionReason } from '../engine';
import type { FocusUpAnalyticsEvent } from '../../analytics/types';
import { defaultSleepPlan } from '../../../store/wellbeingStore';

const morning = (day: number, hour: number, minute = 0) => new Date(2026, 0, day, hour, minute);

describe('personal reset time', () => {
  it('keeps the existing period until the old reset and preserves the first shortened period after edits', () => {
    const changed = changeReset({ minute: 0 }, 360, morning(2, 23, 50));
    expect(limitWindow(changed, morning(2, 23, 55))).toEqual({ start: +morning(2, 0), end: +morning(3, 0) });
    expect(limitWindow(changed, morning(3, 3))).toEqual({ start: +morning(3, 0), end: +morning(3, 6) });
    const movedAgain = changeReset(changed, 480, morning(3, 3));
    expect(limitWindow(movedAgain, morning(3, 4))).toEqual({ start: +morning(3, 0), end: +morning(3, 6) });
    expect(limitWindow(movedAgain, morning(3, 7))).toEqual({ start: +morning(3, 6), end: +morning(3, 8) });
  });

  it('keeps the current period after a restart, also when a change was taken back', () => {
    const passed = changeReset({ minute: 0 }, 360, morning(2, 23, 50));
    const takenBack = changeReset(changeReset(passed, 480, morning(3, 3)), 360, morning(3, 3, 1));
    for (const reset of [passed, takenBack]) {
      const restored = validReset(JSON.parse(JSON.stringify(reset)));
      expect(limitWindow(restored, morning(3, 4))).toEqual(limitWindow(reset, morning(3, 4)));
      expect(limitWindow(restored, morning(3, 4)).start).toBe(+morning(3, 0));
    }
    expect(validReset({ minute: 1440 })).toEqual({ minute: 0 });
  });

  it('clips time spent across the reset to the current period', () => {
    const start = +morning(2, 5, 55), end = +morning(2, 6, 5);
    const event: FocusUpAnalyticsEvent = {
      type: 'SESSION_ENDED', platform: 'instagram', timestamp: end, startedAt: start, durationMs: end - start,
      meaningful: true, countSession: true, segments: [{ start, end }],
    };
    expect(savedUsage([event], 'instagram', +morning(2, 6), end)).toBe(300_000);
    expect(savedUsage([event], 'tiktok', +morning(2, 6), end)).toBe(0);
  });
});

describe('Distracting apps', () => {
  const startedAt = Date.now(), endsAt = startedAt + 25 * 60_000;
  const focus = { platforms: ['instagram' as const], startedAt, endsAt };
  const jailed = ['tiktok' as const];
  const baseline = { baseline: [], routines: [], strict: null, sleep: defaultSleepPlan, temporary: null, focus, jailed };

  it('expires only Focus Mode and ignores apps outside the supported list', () => {
    expect(blockReason('instagram', baseline, endsAt - 1)).toBe('focus');
    expect(blockReason('instagram', baseline, endsAt)).toBeNull();
    expect(blockReason('tiktok', baseline, endsAt)).toBe('jail');
    expect(validFocus({ ...focus, platforms: ['x', 'instagram', 'instagram'] }, startedAt)?.platforms).toEqual(['instagram']);
    expect(validFocus({ ...focus, endsAt: startedAt + 60_000 }, startedAt)).toBeNull();
  });

  it('keeps paid restrictions out of the free native plan', () => {
    expect(buildNativePlan({ ...baseline, isPro: false })).toMatchObject({ focus: null, jailed: [] });
    expect(buildNativePlan({ ...baseline, isPro: true })).toMatchObject({ focus, jailed });
  });

  it('allows only an active Post mode window for the selected original app', () => {
    const access = { id: 'temporary', platform: 'instagram' as const, startedAt, endsAt: startedAt + 5 * 60_000 };
    const plan = { ...baseline, isPro: true };
    const now = new Date(startedAt + 1);
    expect(protectionReason('instagram', { ...plan, temporary: { ...access, kind: 'break' } }, now)).toBe('protected');
    expect(protectionReason('instagram', { ...plan, temporary: { ...access, kind: 'post' } }, now)).toBe('temporary');
    expect(protectionReason('tiktok', { ...plan, temporary: { ...access, kind: 'post' } }, now)).toBe('protected');
    expect(protectionReason('instagram', { ...plan, temporary: { ...access, kind: 'post' } }, new Date(access.endsAt))).toBe('protected');
  });

  it('retains the starts already used when changing the Post mode allowance', () => {
    const posts = { day: '2026-01-02', count: 2 };
    expect(postsLeft(posts, morning(2, 12), 1)).toBe(0);
    expect(postsLeft(posts, morning(2, 12), 10)).toBe(8);
    expect(postsLeft(posts, morning(3, 0), 10)).toBe(10);
  });
});

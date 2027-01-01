import { signInWithTikTokApp } from '../tiktokAppSignIn';

jest.mock('../../../services/protection/controller', () => ({ startPostMode: jest.fn() }));
jest.mock('../../protection/useRealAppFeedName', () => ({ currentRealAppFeedName: jest.fn() }));

const deps = (over: Partial<Parameters<typeof signInWithTikTokApp>[1]> = {}) => ({
  alreadyOpen: jest.fn(() => false), installed: jest.fn(async () => true), unblock: jest.fn(async () => undefined), open: jest.fn(async () => undefined), ...over,
});
const failing = (code: string) => jest.fn(async () => { throw new Error(code); });

describe('signing in to TikTok with its own app', () => {
  it('opens the app for a few minutes and hands it the sign-in link', async () => {
    const steps: string[] = [];
    const use = deps({ unblock: async () => { steps.push('unblock'); }, open: async (url) => { steps.push(url); } });
    expect(await signInWithTikTokApp('link', use)).toBe('opened');
    expect(steps).toEqual(['unblock', 'link']);
  });

  it('spends no opening where the real TikTok stays usable (Android)', async () => {
    const use = deps({ alreadyOpen: jest.fn(() => true), unblock: failing('noPostsLeft') });
    expect(await signInWithTikTokApp('link', use)).toBe('opened');
    expect(use.unblock).not.toHaveBeenCalled();
    expect(use.open).toHaveBeenCalledWith('link');
  });

  it('spends no opening when TikTok is not on the phone', async () => {
    const use = deps({ installed: jest.fn(async () => false) });
    expect(await signInWithTikTokApp('link', use)).toBe('notInstalled');
    expect(use.unblock).not.toHaveBeenCalled();
    expect(use.open).not.toHaveBeenCalled();
  });

  it('keeps TikTok closed in Hard Mode, on a supervised phone and when no opening is left', async () => {
    for (const code of ['strictActive', 'supervised', 'noPostsLeft'] as const) {
      const use = deps({ unblock: failing(code) });
      expect(await signInWithTikTokApp('link', use)).toBe(code);
      expect(use.open).not.toHaveBeenCalled();
    }
  });

  it('still opens the app when OwnMinute does not block anything on this phone', async () => {
    const use = deps({ unblock: failing('nativeUnavailable') });
    expect(await signInWithTikTokApp('link', use)).toBe('opened');
  });
});

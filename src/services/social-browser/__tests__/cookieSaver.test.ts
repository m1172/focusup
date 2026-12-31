import { Platform } from 'react-native';
import { protectionBridge } from '../../protection/nativeBridge';
import { keepCookiesSaved, SAVE_COOKIES_MS } from '../cookieSaver';

jest.mock('../../protection/nativeBridge', () => ({ protectionBridge: { saveBrowserCookies: jest.fn(async () => undefined) } }));
const save = jest.mocked(protectionBridge.saveBrowserCookies);

describe('keeping website sign-ins on disk (Android)', () => {
  const os = Platform.OS;
  beforeEach(() => { jest.useFakeTimers(); Platform.OS = 'android'; });
  afterEach(() => { jest.useRealTimers(); Platform.OS = os; });

  it('saves cookies every few seconds while a page is on screen, and once more when it is hidden', () => {
    const stop = keepCookiesSaved();
    jest.advanceTimersByTime(SAVE_COOKIES_MS * 3);
    expect(save).toHaveBeenCalledTimes(3);
    stop();
    expect(save).toHaveBeenCalledTimes(4);
    jest.advanceTimersByTime(SAVE_COOKIES_MS * 3);
    expect(save).toHaveBeenCalledTimes(4);
  });

  it('does not wait longer than two seconds, because an app can be swiped away that fast', () => {
    expect(SAVE_COOKIES_MS).toBeLessThanOrEqual(2000);
  });

  it('keeps going when a save fails', () => {
    save.mockRejectedValueOnce(new Error('disk'));
    const stop = keepCookiesSaved();
    jest.advanceTimersByTime(SAVE_COOKIES_MS * 2);
    expect(save).toHaveBeenCalledTimes(2);
    stop();
  });

  it('does nothing on iOS, which saves cookies itself', () => {
    Platform.OS = 'ios';
    keepCookiesSaved()();
    jest.advanceTimersByTime(SAVE_COOKIES_MS * 3);
    expect(save).not.toHaveBeenCalled();
  });
});

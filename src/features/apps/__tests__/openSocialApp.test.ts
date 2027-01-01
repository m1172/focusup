import { router } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { protectionBridge } from '../../../services/protection/nativeBridge';
import { setRemoteFeedScreens } from '../../../services/protection/androidFeeds';
import type { NativeProtectionStatus } from '../../../services/protection/types';
import { useAppStore } from '../../../store/appStore';
import { openPlace, openSocialApp } from '../openSocialApp';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), navigate: jest.fn() } }));

const working: NativeProtectionStatus = { supported: true, authorized: true, selectedCount: 1, active: true, protectedPlatforms: ['youtube', 'instagram'] };

describe('openPlace', () => {
  const base = { appId: 'youtube' as const, feed: 'Shorts', installed: true, status: working };
  it('opens the real app only while OwnMinute closes its feed there', () => {
    expect(openPlace(base)).toBe('realApp');
    expect(openPlace({ ...base, status: { ...working, protectedPlatforms: ['instagram'] } })).toBe('setUp');
    expect(openPlace({ ...base, status: { ...working, authorized: false, protectedPlatforms: [] } })).toBe('setUp');
  });

  it('keeps the version inside OwnMinute when the real app is blocked whole, missing, or cannot be protected', () => {
    expect(openPlace({ ...base, feed: null })).toBe('browser');
    expect(openPlace({ ...base, installed: false })).toBe('browser');
    expect(openPlace({ ...base, status: { ...working, supported: false } })).toBe('browser');
  });
});

describe('openSocialApp', () => {
  const os = Platform.OS;
  const inside = (appId: string) => ({ pathname: '/browser/[appId]', params: { appId } });
  let opened: string[];
  beforeEach(() => {
    jest.clearAllMocks();
    opened = [];
    Platform.OS = 'android';
    useAppStore.setState({ cleanAppOpened: false });
    jest.spyOn(protectionBridge, 'getStatus').mockResolvedValue(working);
    jest.spyOn(protectionBridge, 'selectApps').mockResolvedValue(1);
    jest.spyOn(Linking, 'openURL').mockImplementation(async (url: string) => { opened.push(url); });
  });
  afterEach(() => { Platform.OS = os; setRemoteFeedScreens(null); jest.restoreAllMocks(); });

  it('opens the real YouTube on Android', async () => {
    await openSocialApp('youtube');
    expect(opened).toEqual(['youtube://']);
    expect(router.push).not.toHaveBeenCalled();
    expect(useAppStore.getState().cleanAppOpened).toBe(true);
  });

  it('leads to the app’s settings while its feed is not closed yet, and never to the open feed', async () => {
    jest.spyOn(protectionBridge, 'getStatus').mockResolvedValue({ ...working, authorized: false, protectedPlatforms: [] });
    await openSocialApp('instagram');
    expect(opened).toEqual([]);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/app-settings/[appId]', params: { appId: 'instagram' } });
  });

  it('opens inside OwnMinute when the real app will not open, never a web browser', async () => {
    jest.spyOn(Linking, 'openURL').mockImplementation(async (url: string) => { opened.push(url); throw new Error('No activity found'); });
    await openSocialApp('youtube');
    expect(opened.some((url) => url.startsWith('https:'))).toBe(false);
    expect(router.push).toHaveBeenCalledWith(inside('youtube'));
  });

  it('opens inside OwnMinute on iPhone, for TikTok, and when the feed list is switched off', async () => {
    await openSocialApp('tiktok');
    setRemoteFeedScreens({ youtube: [] });
    await openSocialApp('youtube');
    Platform.OS = 'ios';
    await openSocialApp('instagram');
    expect((router.push as jest.Mock).mock.calls.map(([to]) => to)).toEqual([inside('tiktok'), inside('youtube'), inside('instagram')]);
    expect(opened).toEqual([]);
  });
});

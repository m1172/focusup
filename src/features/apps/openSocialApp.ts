import { router } from 'expo-router';
import { currentRealAppFeedName } from '../protection/useRealAppFeedName';
import { protectionBridge } from '../../services/protection/nativeBridge';
import { openRealApp } from '../../services/protection/realApp';
import type { NativeProtectionStatus } from '../../services/protection/types';
import { useAppStore } from '../../store/appStore';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import type { SocialAppId } from '../../types/app';

export type OpenPlace = 'realApp' | 'setUp' | 'browser';

/**
 * Where a tap on Instagram, YouTube or TikTok leads. On Android the real app opens, but only while OwnMinute closes its
 * Reels, Shorts or For You there; until then the person is led to switch that on. `feed` is null where the whole real app is
 * blocked instead (iPhone, apps a parent blocks, TikTok in builds that can't close its For You tab): there the version inside OwnMinute opens.
 */
export function openPlace({ appId, feed, installed, status }: { appId: SocialAppId; feed: string | null; installed: boolean; status: NativeProtectionStatus }): OpenPlace {
  if (!feed || !installed || !status.supported) return 'browser';
  return status.authorized && status.protectedPlatforms?.includes(appId) ? 'realApp' : 'setUp';
}

export const openInsideOwnMinute = (appId: SocialAppId) => router.push({ pathname: '/browser/[appId]', params: { appId } });

export async function openSocialApp(appId: SocialAppId): Promise<OpenPlace> {
  const feed = currentRealAppFeedName(appId);
  if (!feed) { openInsideOwnMinute(appId); return 'browser'; }
  const [status, found] = await Promise.all([protectionBridge.getStatus(), protectionBridge.selectApps(appId).catch(() => 0)]);
  useProtectionStatusStore.getState().setStatus(status);
  const place = openPlace({ appId, feed, installed: found > 0, status });
  if (place === 'setUp') { router.push({ pathname: '/app-settings/[appId]', params: { appId } }); return place; }
  if (place === 'realApp' && await openRealApp(appId, { appOnly: true })) { useAppStore.getState().markCleanAppOpened(); return place; }
  openInsideOwnMinute(appId);
  return 'browser';
}

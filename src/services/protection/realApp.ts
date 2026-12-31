import { Linking, Platform } from 'react-native';
import type { SocialAppId } from '../../types/app';

/** The real app's own link first; the website if that fails (it can open in a browser, so it comes last). Some Android builds of YouTube only know `vnd.youtube`. */
const REAL_APP_URLS: Partial<Record<SocialAppId, string[]>> = {
  instagram: ['instagram://app', 'https://www.instagram.com/'],
  youtube: ['youtube://', 'vnd.youtube://www.youtube.com/', 'https://www.youtube.com/'],
  tiktok: ['snssdk1233://', 'https://www.tiktok.com/'],
};

/** Opens the original app. Resolves to false when nothing could be opened. `appOnly` never falls back to a web browser, where nothing is hidden. */
export async function openRealApp(platform: SocialAppId, { appOnly = false } = {}): Promise<boolean> {
  // Instagram 460 on Android does not answer instagram://app any more (seen December 2026).
  const first = platform === 'instagram' && Platform.OS === 'android' ? ['instagram://mainfeed'] : [];
  for (const url of [...first, ...REAL_APP_URLS[platform] ?? []]) {
    if (appOnly && url.startsWith('https:')) continue;
    try { await Linking.openURL(url); return true; } catch { /* try the next one */ }
  }
  return false;
}

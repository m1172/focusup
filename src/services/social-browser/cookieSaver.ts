import { Platform } from 'react-native';
import { protectionBridge } from '../protection/nativeBridge';

export const SAVE_COOKIES_MS = 2000;

/**
 * Android keeps new cookies in memory for a while, and the web view library saves them only when a page finishes
 * loading. A site that signs in without a new page lost that sign-in when the app was swiped away. While a page is on
 * screen, its cookies are saved every two seconds; the native module also saves them when the app leaves the screen.
 */
export function keepCookiesSaved(): () => void {
  if (Platform.OS !== 'android') return () => undefined;
  const save = () => { void protectionBridge.saveBrowserCookies().catch(() => undefined); };
  const timer = setInterval(save, SAVE_COOKIES_MS);
  return () => { clearInterval(timer); save(); };
}

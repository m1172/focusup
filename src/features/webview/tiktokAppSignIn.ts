import { Linking } from 'react-native';
import { startPostMode } from '../../services/protection/controller';
import { currentRealAppFeedName } from '../protection/useRealAppFeedName';

/** Long enough to tap Confirm in TikTok; also the shortest time an iPhone can unblock an app for. */
export const TIKTOK_SIGN_IN_MINUTES = 5;
export type TikTokSignInResult = 'opened' | 'notInstalled' | 'noPostsLeft' | 'strictActive' | 'supervised' | 'failed';

/** Android, where only For You is closed in the real app: it opens without spending one of the day's openings. */
export const tiktokStaysOpen = () => currentRealAppFeedName('tiktok') !== null;

const defaults = {
  alreadyOpen: tiktokStaysOpen,
  // An iPhone build without the scheme in its Info.plist can't ask, so it tries to open the app.
  installed: () => Linking.canOpenURL('snssdk1233://').catch(() => true),
  unblock: () => startPostMode('tiktok', TIKTOK_SIGN_IN_MINUTES),
  open: async (url: string) => { await Linking.openURL(url); },
};

/**
 * TikTok's own "Use TikTok app" sign-in: the app, where the person is already signed in, asks them to confirm, and the
 * page inside OwnMinute then signs itself in. Nobody types a name or a password, and OwnMinute sees neither.
 * Where the real app is blocked, it opens the same way as in Post mode: for a few minutes, with the same daily count and
 * the same limits (never in Hard Mode, a strict routine or on a supervised phone).
 * `url` must have passed isTikTokAppSignIn().
 */
export async function signInWithTikTokApp(url: string, use = defaults): Promise<TikTokSignInResult> {
  if (!await use.installed()) return 'notInstalled';
  try { if (!use.alreadyOpen()) await use.unblock(); }
  catch (error) {
    const code = (error as Error).message;
    if (code === 'noPostsLeft' || code === 'strictActive' || code === 'supervised') return code;
    // nativeUnavailable: OwnMinute blocks nothing on this phone, so there is nothing to open first.
    if (code !== 'nativeUnavailable') return 'failed';
  }
  try { await use.open(url); return 'opened'; } catch { return 'failed'; }
}

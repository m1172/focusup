import type { SocialAppId } from '../../types/app';

/** Apps whose real Android app can keep working with only its short-video screen blocked. */
export const FEED_ONLY_APPS = ['instagram', 'youtube'] as const;
export type FeedOnlyApp = (typeof FEED_ONLY_APPS)[number];
export type AndroidFeedScreens = Partial<Record<FeedOnlyApp, string[]>>;
/**
 * The Reels or Shorts button in the real app's bottom bar, which OwnMinute covers with a plain patch.
 * `id` is the button's own view ID. When the button has no ID, `id` is the bar's ID and `child` is the button's
 * place among the bar's tappable items, counted from 0. `light` and `dark` are the bar's colours (#RRGGBB).
 */
export type AndroidFeedButton = { id: string; child?: number; light?: string; dark?: string };
export type AndroidFeedButtons = Partial<Record<FeedOnlyApp, AndroidFeedButton[]>>;

export const FEED_APP_PACKAGES: Record<FeedOnlyApp, string> = {
  instagram: 'com.instagram.android',
  youtube: 'com.google.android.youtube',
};

/**
 * Android: instead of blocking the whole real app, OwnMinute can leave only its short-video screen
 * (Instagram Reels, YouTube Shorts) and keep the rest of the app working, like posting and messages.
 * The Accessibility service looks for these view IDs on screen; when one is visible it goes back.
 * TikTok has no such screen: see setTabFeedSupport below.
 *
 * YouTube: read from the Shorts player on an emulator, then seen working in YouTube 21.32.4 and 21.51.370 (December 2026):
 * Shorts goes back, Home, search and a normal video stay open. `reel_time_bar` is left out on purpose: it is
 * also there on Home and on normal videos.
 * Instagram: not seen closing a Reels screen on a device yet; its button cover below was (460.0.0.45.74, December 2026).
 * The list on the website (remote-config/androidFeedScreens.ts) replaces either one without a new build.
 */
export const ANDROID_FEED_SCREENS: Partial<Record<SocialAppId, string[]>> = {
  instagram: ['com.instagram.android:id/clips_viewer_view_pager', 'com.instagram.android:id/clips_viewer_container', 'com.instagram.android:id/clips_video_container'],
  youtube: ['com.google.android.youtube:id/reel_recycler', 'com.google.android.youtube:id/reel_player_page_container', 'com.google.android.youtube:id/reel_watch_player'],
};

/**
 * Android can't take a button out of another app, so the service draws a patch in the bar's colour over it.
 * The patch takes no touches: a tap on that spot still opens the feed, which is then closed as before.
 *
 * YouTube: the Shorts button has no ID; it is the second tappable item of `pivot_bar` (YouTube 21.32.4 and 21.51.370, December 2026).
 * Instagram: `clips_tab`, seen working in Instagram 460.0.0.45.74 (December 2026). A wrong ID covers nothing.
 */
export const ANDROID_FEED_BUTTONS: AndroidFeedButtons = {
  instagram: [{ id: 'com.instagram.android:id/clips_tab', light: '#FFFFFF', dark: '#000000' }],
  youtube: [{ id: 'com.google.android.youtube:id/pivot_bar', child: 1, light: '#FFFFFF', dark: '#0F0F0F' }],
};

let remote: AndroidFeedScreens | null = null;
let remoteButtons: AndroidFeedButtons | null = null;

/** Replaces the built-in IDs with the checked remote ones (null goes back to the built-in list). */
export function setRemoteFeedScreens(screens: AndroidFeedScreens | null) { remote = screens; }

/** The IDs in use: the remote list for an app when there is one, the built-in list otherwise. */
export function androidFeedScreens(): Partial<Record<SocialAppId, string[]>> {
  const result: Partial<Record<SocialAppId, string[]>> = {};
  for (const app of FEED_ONLY_APPS) {
    const ids = remote?.[app] ?? ANDROID_FEED_SCREENS[app] ?? [];
    // An empty remote list switches feed-only off for that app: its real app is blocked whole again.
    if (ids.length) result[app] = ids;
  }
  return result;
}

/** Replaces the built-in buttons with the checked remote ones (null goes back to the built-in list). */
export function setRemoteFeedButtons(buttons: AndroidFeedButtons | null) { remoteButtons = buttons; }

/** The buttons to cover, only for apps whose feed screen is closed. An empty remote list switches the cover off for that app. */
export function androidFeedButtons(): AndroidFeedButtons {
  const screens = androidFeedScreens();
  const result: AndroidFeedButtons = {};
  for (const app of FEED_ONLY_APPS) {
    const buttons = remoteButtons?.[app] ?? ANDROID_FEED_BUTTONS[app] ?? [];
    if (screens[app]?.length && buttons.length) result[app] = buttons;
  }
  return result;
}

const FEED_NAMES: Partial<Record<SocialAppId, string>> = { instagram: 'Reels', youtube: 'Shorts', tiktok: 'For You' };

/**
 * TikTok's For You feed is a tab, not a screen of its own: the service opens the Inbox tab whenever it is selected
 * (FeedTab.kt). Builds without that code answer "no", and there TikTok stays blocked whole.
 */
let closesTabs = false;
export function setTabFeedSupport(supported: boolean) { closesTabs = supported; }
const keepsRealApp = (app: SocialAppId) => (app === 'tiktok' ? closesTabs : Boolean(androidFeedScreens()[app]?.length));

/** The feed that is closed inside the real app ("Reels"), or null when the whole app is blocked instead. */
export function realAppFeedName(app: SocialAppId, android: boolean): string | null {
  return android && keepsRealApp(app) ? FEED_NAMES[app] ?? null : null;
}

/**
 * Apps whose real app keeps working on Android, with only the short-video screen blocked.
 * `wholeApps` are the apps a parent blocks all day (OwnMinute Family): those stay closed completely.
 */
export function feedOnlyApps(baseline: SocialAppId[], android: boolean, wholeApps: SocialAppId[] = []): SocialAppId[] {
  if (!android) return [];
  return baseline.filter((app) => keepsRealApp(app) && !wholeApps.includes(app));
}

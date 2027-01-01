import type { TikTokBlockedPage } from '../../../types/social';

export const TIKTOK_HOSTS = ['tiktok.com'];

/** The For You feed: the site root, /foryou and the live feed. A single shared video (/@name/video/<id>) stays allowed. */
export const tiktokForYouPathPattern = /^\/(?:foryou(?:\/.*)?|live(?:\/.*)?|[a-z]{2}(?:-[a-z]{2})?\/?)?$/i;
export const tiktokFollowingPathPattern = /^\/following(?:\/|$)/i;
export const tiktokFriendsPathPattern = /^\/friends(?:\/|$)/i;
export const tiktokSearchPathPattern = /^\/search(?:\/|$)/i;
export const tiktokExplorePathPattern = /^\/(?:explore|discover)(?:\/|$)/i;

export function isTikTokHost(hostname: string): boolean {
  return TIKTOK_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
}

/** Which TikTok feed (or the search page) a URL opens, if it is one Clean Mode can block. */
export function tiktokFeedFeature(url: string): TikTokBlockedPage | null {
  try {
    const parsed = new URL(url, 'https://www.tiktok.com');
    if (!isTikTokHost(parsed.hostname)) return null;
    if (tiktokForYouPathPattern.test(parsed.pathname)) return 'forYou';
    if (tiktokFollowingPathPattern.test(parsed.pathname)) return 'following';
    if (tiktokFriendsPathPattern.test(parsed.pathname)) return 'friends';
    if (tiktokSearchPathPattern.test(parsed.pathname)) return 'search';
    if (tiktokExplorePathPattern.test(parsed.pathname)) return 'explore';
    return null;
  } catch { return null; }
}

export function isTikTokVideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url, 'https://www.tiktok.com');
    return isTikTokHost(parsed.hostname) && /^\/@[^/]+\/video\/\d+/.test(parsed.pathname);
  } catch { return false; }
}

/** TikTok's hosts that only pass people on to its own app. */
const APP_LINK_HOSTS = ['tiktokv.com', 'tiktokv.eu', 'tiktokv.us'];

/** The app address (snssdk1233://…) inside a web link that opens TikTok's own app, '' if it has none, or null for other links. */
function tiktokAppLinkTarget(parsed: URL): string | null {
  if (!/^https?:$/.test(parsed.protocol)) return null;
  // iPhone links go through tiktokv.com; Android ones through tiktok.com/download-link, a blank page in a web view.
  if (APP_LINK_HOSTS.some((host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`))) return parsed.searchParams.get('redirect_url') ?? '';
  if (isTikTokHost(parsed.hostname) && /^\/download-link(?:\/|$)/i.test(parsed.pathname)) return parsed.searchParams.get('scheme_url') ?? '';
  return null;
}

export function isTikTokAppLink(url: string): boolean {
  try { return tiktokAppLinkTarget(new URL(url)) !== null; } catch { return false; }
}

/**
 * The "Use TikTok app" link of TikTok's sign-in page: it asks the app to confirm the sign-in, with a one-time token.
 * Checked piece by piece, because it is the only app link OwnMinute follows.
 */
export function isTikTokAppSignIn(url: string): boolean {
  try {
    const link = new URL(url);
    if (link.username || link.password || link.port) return false;
    let page: string | null = null;
    // iPhone gets a web link that TikTok's app answers; Android gets the app's own address.
    if (link.protocol === 'https:' && /^\/redirect\/?$/.test(link.pathname) && APP_LINK_HOSTS.some((host) => link.hostname.endsWith(`.${host}`))) page = link.searchParams.get('redirect_url');
    else if (/^tiktok:\/\/webview\/?\?/i.test(url)) page = link.searchParams.get('url');
    const target = new URL(page ?? '');
    return target.protocol === 'https:' && !target.username && !target.password && !target.port
      && APP_LINK_HOSTS.some((host) => target.hostname === `inapp.${host}`)
      && target.pathname === '/unified-wallet/login-confirm' && Boolean(target.searchParams.get('token'));
  } catch { return false; }
}

/** The web page of the video a "watch in the app" link points to, so a tapped video opens inside OwnMinute; otherwise null. */
export function tiktokAppLinkVideoUrl(url: string): string | null {
  try {
    const link = tiktokAppLinkTarget(new URL(url)) ?? url;
    const id = /^(?:snssdk\d+|intent):\/\/aweme\/detail\/(\d+)(?:[/?#]|$)/i.exec(link)?.[1];
    // TikTok finds the video by its ID and fills in the creator's name itself.
    return id ? `https://www.tiktok.com/@_/video/${id}` : null;
  } catch { return null; }
}

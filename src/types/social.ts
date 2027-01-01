import type { SocialAppId } from './app';

export type InstagramBlockerConfig = {
  reels: boolean;
  explore: boolean;
  suggestedPosts: boolean;
  recommendations: boolean;
  sponsoredPosts: boolean;
  homeFeed: boolean;
  /** Hide the Stories tray and block Story pages. Experimental. */
  stories: boolean;
  /** Messages-only mode: opens the inbox and blocks Home, Explore, Reels and Stories. Shared posts still open. */
  messagesOnly: boolean;
  /** Pro: hide the post grid on the Search and Explore pages; people can still be searched. */
  searchPosts: boolean;
  /** Pro: hide comment links and close the comments page. */
  comments: boolean;
  /** Pro: hide Home posts that are one video. */
  videoPosts: boolean;
  /** Pro: Home opens Instagram's own Favorites feed. */
  favoritesFeed: boolean;
  /** Pro: hide the Saved tab and close the saved posts page. */
  savedPosts: boolean;
  /** Pro: hide Home posts Instagram labels as reposted. */
  reposts: boolean;
  /** Pro: hide Home posts Instagram labels as made with AI. */
  aiPosts: boolean;
};

/** Instagram pages OwnMinute can refuse to open. */
export type InstagramBlockedPage = 'reels' | 'stories' | 'explore' | 'homeFeed' | 'comments' | 'savedPosts';

export type InstagramFilterFeature = keyof InstagramBlockerConfig;
export type SocialBrowserRoute = 'feed' | 'search' | 'watch' | 'subscriptions' | 'channel' | 'playlist' | 'reels' | 'shorts' | 'profile' | 'inbox' | 'other';

export type YouTubeBlockerConfig = {
  shorts: boolean;
  homeRecommendations: boolean;
  recommendations: boolean;
  comments: boolean;
  sponsoredContent: boolean;
  /** Close Explore, Trending and the other discovery pages. */
  explore: boolean;
  /** Pro: YouTube opens on search; Home, Subscriptions and recommendations stay closed. */
  searchOnly: boolean;
  /** Pro: videos in lists don't start playing by themselves. */
  feedAutoplay: boolean;
};

/** YouTube pages OwnMinute can refuse to open. */
export type YouTubeBlockedPage = 'shorts' | 'explore' | 'searchOnly';

export type YouTubeFilterFeature = keyof YouTubeBlockerConfig;

export type TikTokBlockerConfig = {
  forYou: boolean;
  following: boolean;
  friends: boolean;
  explore: boolean;
  /** Pro: only the inbox, its messages, and videos opened from them. */
  messagesOnly: boolean;
  /** Pro: hide and close TikTok's search. */
  search: boolean;
  /** Pro: hide comments under videos. */
  comments: boolean;
};

/** TikTok pages OwnMinute can refuse to open. */
export type TikTokBlockedPage = 'forYou' | 'following' | 'friends' | 'explore' | 'search';

export type TikTokFilterFeature = keyof TikTokBlockerConfig;

/** Websites FocusUp opens in its clean in-app browser. */
export type CleanPlatform = 'instagram' | 'youtube' | 'tiktok';
export const CLEAN_PLATFORMS: readonly CleanPlatform[] = ['instagram', 'youtube', 'tiktok'];
export function isCleanPlatform(value: unknown): value is CleanPlatform {
  return value === 'instagram' || value === 'youtube' || value === 'tiktok';
}

export type InstagramWebViewEvent =
  | { type: 'READY'; platform: 'instagram'; observerActive: boolean }
  | { type: 'CONTENT_DETECTED'; platform: 'instagram'; feature: 'sponsoredPosts' | 'suggestedPosts'; count: number }
  | { type: 'FILTER_APPLIED'; platform: 'instagram'; feature: InstagramFilterFeature; count: number }
  | { type: 'URL_CHANGED'; platform: 'instagram'; route: SocialBrowserRoute }
  | { type: 'BLOCKED_NAVIGATION'; platform: 'instagram'; feature: InstagramBlockedPage }
  /** Feed posts that were at least half on screen, counted once each, for the session strip. */
  | { type: 'POSTS_SEEN'; platform: 'instagram'; count: number }
  /** The signed-in account, read from the profile tab. Kept on the phone for the account switcher only. */
  | { type: 'ACCOUNT'; platform: 'instagram'; username: string; avatar: string }
  /** Whether Instagram shows its own bottom tab bar on this page. */
  | { type: 'NAV_BAR'; platform: 'instagram'; visible: boolean }
  /** The username menu was tapped: OwnMinute shows its own account switcher instead of Instagram's. */
  | { type: 'OPEN_ACCOUNTS'; platform: 'instagram' }
  | { type: 'ERROR'; platform: 'instagram'; scope: string };

export type YouTubeWebViewEvent =
  | { type: 'READY'; platform: 'youtube'; observerActive: boolean }
  | { type: 'FILTER_APPLIED'; platform: 'youtube'; feature: YouTubeFilterFeature; count: number }
  | { type: 'URL_CHANGED'; platform: 'youtube'; route: SocialBrowserRoute }
  | { type: 'BLOCKED_NAVIGATION'; platform: 'youtube'; feature: YouTubeBlockedPage }
  | { type: 'ERROR'; platform: 'youtube'; scope: string };

export type TikTokWebViewEvent =
  | { type: 'READY'; platform: 'tiktok'; observerActive: boolean }
  | { type: 'FILTER_APPLIED'; platform: 'tiktok'; feature: TikTokFilterFeature; count: number }
  | { type: 'URL_CHANGED'; platform: 'tiktok'; route: SocialBrowserRoute }
  | { type: 'BLOCKED_NAVIGATION'; platform: 'tiktok'; feature: TikTokBlockedPage }
  | { type: 'ERROR'; platform: 'tiktok'; scope: string };

export type SocialWebViewEvent = InstagramWebViewEvent | YouTubeWebViewEvent | TikTokWebViewEvent
  | { type: 'PAGE_APPEARANCE'; platform: CleanPlatform; backgroundColor: string; isStory: boolean };

export type WebViewDiagnostics = {
  currentUrl: string;
  cleanMode: boolean;
  injectedScriptActive: boolean;
  observerActive: boolean;
  lastInjectionAt: string;
  lastFilterPassAt?: string;
  blockerConfig: SocialWebViewConfig;
  filterCounts?: Partial<Record<InstagramFilterFeature | YouTubeFilterFeature | TikTokFilterFeature, number>>;
};

export type SocialWebViewConfig = Record<string, boolean>;
export type DiagnosticsByPlatform = Partial<Record<SocialAppId, WebViewDiagnostics>>;

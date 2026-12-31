/** TikTok's mobile site labels its controls with data-e2e attributes; keep every DOM assumption here. */
export const tiktokSelectors = {
  forYouNavigation: ['[data-e2e="home-icon"]', 'a[href="/"]', 'a[href="/foryou"]'],
  followingNavigation: ['a[href="/following"]', '[data-e2e="following-icon"]'],
  friendsNavigation: ['a[href="/friends"]', '[data-e2e="friends-icon"]'],
  searchNavigation: ['a[href="/search"]', 'a[href^="/search?"]', '[data-e2e="search-icon"]', '[data-e2e="nav-search"]'],
  comments: ['[data-e2e="play-side-comment"]', '[data-e2e="comment-icon"]', '[data-e2e="browse-comment-icon"]', '[data-e2e="comment-list"]', '[data-e2e="browse-comment"]'],
  exploreNavigation: ['[data-e2e="discover-icon"]', 'a[href="/discover"]', 'a[href="/explore"]'],
  /** Videos queued after the one that was opened, so a shared link cannot turn into a feed. */
  nextVideos: ['[data-e2e^="video-slide-"]:not([data-e2e="video-slide-active"])', '[data-e2e="recommend-list-tab-container"]', '[data-e2e="recommend-list"]'],
  /** "Open TikTok" buttons and prompts that would leave FocusUp. */
  appPromo: ['[data-e2e="open-titok-icon"]', '[data-e2e="open-tiktok-icon"]', '[data-e2e="bottom-cta-container"]', '[data-e2e="top-banner-open"]', '[data-e2e="bottom-banner"]', '[class*="DivFloatButtonWrapper"]'],
  /** "Not now" buttons on full-screen app prompts; pressing them also removes the dimmed backdrop. */
  promoDismiss: ['[data-e2e="alt-middle-cta-cancel-btn"]', '[data-e2e="bottom-cta-cancel-btn"]', '[data-e2e="launch-popup-close"]'],
} as const;

export type TikTokSelectorGroup = keyof typeof tiktokSelectors;

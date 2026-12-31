/** Keep Instagram-specific DOM assumptions in this registry. Prefer destinations and semantics over generated classes. */
export const instagramSelectors = {
  reels: ['a[href*="/reels"]', 'nav [aria-label*="Reel" i]', '[role="navigation"] [aria-label*="Reel" i]', 'footer [aria-label*="Reel" i]'],
  explore: ['a[href^="/explore/"]', 'a[href*="/explore/"]', 'a[aria-label*="Explore" i]'],
  suggestedPosts: ['article', '[role="article"]'],
  recommendations: ['section', '[role="region"]', '[role="group"]'],
  sponsoredPosts: ['article', '[role="article"]'],
  homeFeed: ['article', '[role="article"]'],
  stories: ['a[href*="/stories/"]', '[role="menu"] [role="button"][aria-label]', 'button[aria-label*="story" i]', '[role="button"][aria-label*="story" i]', '[aria-label*="истори" i]', '[aria-label*="hikoya" i]'],
  // Post and reel tiles; only hidden on the Search and Explore pages.
  searchPosts: ['a[href*="/p/"]', 'a[href*="/reel/"]'],
  comments: ['a[href*="/comments/"]', 'svg[aria-label="Comment" i]', 'svg[aria-label="Комментировать" i]', 'svg[aria-label="Комментарий" i]', 'svg[aria-label="Izoh" i]', 'svg[aria-label="Izoh qoldirish" i]'],
  savedPosts: ['a[href$="/saved/"]', 'a[href$="/saved"]'],
  videoPosts: ['article', '[role="article"]'],
  reposts: ['article', '[role="article"]'],
  aiPosts: ['article', '[role="article"]'],
} as const;

export type InstagramSelectorFeature = keyof typeof instagramSelectors;

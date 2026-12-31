import type { YouTubeBlockerConfig } from '../../../types/social';

export const YOUTUBE_BASE_URL = 'https://m.youtube.com/';

export const defaultYouTubeBlockerConfig: YouTubeBlockerConfig = {
  shorts: true,
  homeRecommendations: true,
  recommendations: true,
  comments: false,
  sponsoredContent: false,
  explore: false,
  searchOnly: false,
  feedAutoplay: false,
};

/** Sponsored modules have no sufficiently reliable semantic signal yet. */
export const sponsoredContentBlockerStatus = 'unavailable' as const;

export function normalizeYouTubeBlockerConfig(input: Partial<Record<string, boolean>>): YouTubeBlockerConfig {
  const searchOnly = input.searchOnly === true;
  const config: YouTubeBlockerConfig = {
    shorts: input.shorts ?? defaultYouTubeBlockerConfig.shorts,
    homeRecommendations: input.homeRecommendations ?? defaultYouTubeBlockerConfig.homeRecommendations,
    recommendations: input.recommendations ?? defaultYouTubeBlockerConfig.recommendations,
    comments: input.comments ?? defaultYouTubeBlockerConfig.comments,
    sponsoredContent: input.sponsoredContent ?? defaultYouTubeBlockerConfig.sponsoredContent,
    explore: input.explore ?? defaultYouTubeBlockerConfig.explore,
    searchOnly,
    feedAutoplay: input.feedAutoplay === true,
  };
  // Search-only mode leaves no feed to scroll; the search bar, opened videos and channels stay.
  if (searchOnly) Object.assign(config, { shorts: true, homeRecommendations: true, recommendations: true, explore: true });
  return config;
}

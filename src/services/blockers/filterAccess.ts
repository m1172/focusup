import type { CleanPlatform } from '../../types/social';
import type { SocialAppId } from '../../types/app';
import { FEATURE_ACCESS, type SubscriptionFeature } from '../subscription/subscriptionService';

/** Which feature each filter belongs to; `FEATURE_ACCESS` says whether that feature is free or Pro. Pro filters are listed in the order they are shown. */
export const FILTER_FEATURES: Record<CleanPlatform, Record<string, SubscriptionFeature>> = {
  instagram: {
    reels: 'instagramReels', explore: 'instagramExplore', recommendations: 'instagramRecommendations', suggestedPosts: 'instagramSuggestedPosts',
    homeFeed: 'instagramHomeFeed', sponsoredPosts: 'instagramSponsored', stories: 'instagramStories', messagesOnly: 'focusedMessages',
    searchPosts: 'instagramSearchPosts', comments: 'instagramComments', videoPosts: 'instagramVideoPosts', favoritesFeed: 'instagramFavorites',
    savedPosts: 'instagramSaved', reposts: 'instagramReposts', aiPosts: 'instagramAiPosts',
  },
  youtube: {
    shorts: 'youtubeShorts', homeRecommendations: 'youtubeHomeRecommendations', recommendations: 'youtubeRelatedRecommendations', explore: 'youtubeExplore',
    comments: 'youtubeComments', searchOnly: 'youtubeSearchOnly', feedAutoplay: 'youtubeFeedAutoplay',
  },
  tiktok: {
    forYou: 'tiktokForYou', following: 'tiktokFollowing', friends: 'tiktokFriends', explore: 'tiktokExplore',
    messagesOnly: 'tiktokInboxOnly', search: 'tiktokSearch', comments: 'tiktokComments',
  },
};

export function filterFeature(appId: SocialAppId, key: string): SubscriptionFeature | undefined {
  return appId === 'instagram' || appId === 'youtube' || appId === 'tiktok' ? FILTER_FEATURES[appId][key] : undefined;
}

/** The app's filters that need Pro, in display order. */
export function proFiltersFor(appId: CleanPlatform): string[] {
  return Object.keys(FILTER_FEATURES[appId]).filter((key) => FEATURE_ACCESS[FILTER_FEATURES[appId][key]!] === 'pro');
}

/** Modes that replace what a page shows. A routine that simply "turns the filters on" leaves these alone. */
export const PAGE_MODES: readonly string[] = ['homeFeed', 'messagesOnly', 'favoritesFeed', 'searchOnly'];

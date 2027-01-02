import { PRO_ENABLED, WEBSITE_BLOCKING } from '../../config/release';
import type { PurchasesPackage } from 'react-native-purchases';

/** Free features work for everyone. Unavailable controls stay hidden when billing launches. */
export const FEATURE_ACCESS = {
  instagramCleanBrowsing: 'pro',
  instagramReels: 'free',
  instagramExplore: 'free',
  instagramSuggestedPosts: 'free',
  instagramRecommendations: 'free',
  instagramHomeFeed: 'free',
  youtubeShorts: 'free',
  youtubeHomeRecommendations: 'free',
  youtubeRelatedRecommendations: 'free',
  youtubeComments: 'pro',
  tiktokForYou: 'free',
  instagramStories: 'free',
  // Hiding posts marked Sponsored. Experimental; separate from the Pro focused search.
  instagramSponsored: 'free',
  focusedMessages: 'free',
  youtubeExplore: 'free',
  shortVideoControl: 'unavailable',
  blockNativeShortVideoApp: 'free',
  blockWebsiteVersion: 'pro',
  adultContentFilter: 'unavailable',
  uninstallProtection: 'unavailable',
  grayscale: 'free',
  dailyLimits: 'free',
  distractingApps: 'pro',
  tiktokFollowing: 'free',
  tiktokExplore: 'free',
  // TikTok's Friends feed was always hidden together with Following, so it stays free.
  tiktokFriends: 'free',
  // Extra filters per app (1.1.0). Everything above that was free stays free.
  instagramSearchPosts: 'pro',
  instagramComments: 'pro',
  instagramVideoPosts: 'pro',
  instagramFavorites: 'pro',
  instagramSaved: 'pro',
  instagramReposts: 'pro',
  instagramAiPosts: 'pro',
  youtubeSearchOnly: 'pro',
  youtubeFeedAutoplay: 'pro',
  tiktokInboxOnly: 'pro',
  tiktokSearch: 'pro',
  tiktokComments: 'pro',
  /** Close the clean browser after a set time in one sitting. The daily limit stays free. */
  sessionLimit: 'pro',
  /** YouTube stops by itself after a chosen time. */
  sleepTimer: 'pro',
  strictMode: 'pro',
  schedules: 'free',
  advancedStatistics: 'pro',
  advancedInsights: 'pro',
  nativeProtection: 'pro',
  temporaryAccess: 'pro',
  sleepMode: 'free',
} as const;

export type SubscriptionFeature = keyof typeof FEATURE_ACCESS;

/** Visibility differs from entitlement access: a future Pro release can show locked controls. */
export function isFeatureAvailable(feature: SubscriptionFeature, proEnabled = PRO_ENABLED): boolean {
  if (feature === 'blockWebsiteVersion' && !WEBSITE_BLOCKING) return false;
  return FEATURE_ACCESS[feature] === 'free' || (FEATURE_ACCESS[feature] === 'pro' && proEnabled);
}

export function canUseFeature(isPro: boolean, feature: SubscriptionFeature, proEnabled = PRO_ENABLED): boolean {
  if (feature === 'blockWebsiteVersion' && !WEBSITE_BLOCKING) return false;
  return FEATURE_ACCESS[feature] === 'free' || (FEATURE_ACCESS[feature] === 'pro' && proEnabled && isPro);
}

/** How much less the annual plan costs than the first 12 months paid monthly. `firstMonth` is the first month's own price, if lower. */
export function calculateAnnualSavings(monthly: PurchasesPackage | null | undefined, annual: PurchasesPackage | null | undefined, firstMonth?: number): number | null {
  if (!monthly || !annual) return null;
  const monthProduct = monthly.product;
  const annualProduct = annual.product;
  const currency = 'currencyCode' in monthProduct ? monthProduct.currencyCode : undefined;
  const annualCurrency = 'currencyCode' in annualProduct ? annualProduct.currencyCode : undefined;
  const monthPrice = 'price' in monthProduct ? monthProduct.price : undefined;
  const annualPrice = 'price' in annualProduct ? annualProduct.price : undefined;
  if (!currency || currency !== annualCurrency || typeof monthPrice !== 'number' || typeof annualPrice !== 'number' || monthPrice <= 0 || annualPrice <= 0) return null;
  const monthlyAnnualized = monthPrice * 11 + (firstMonth ?? monthPrice);
  if (monthlyAnnualized <= annualPrice) return null;
  return Math.round(((monthlyAnnualized - annualPrice) / monthlyAnnualized) * 100);
}

export type ProFeature = SubscriptionFeature;

export function canAccessFeature(isPro: boolean, feature: ProFeature): boolean {
  return canUseFeature(isPro, feature);
}

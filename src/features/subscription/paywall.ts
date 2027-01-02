import type { IconName } from '../../components/Icon';
import { FEATURE_ACCESS, type SubscriptionFeature } from '../../services/subscription/subscriptionService';
import type { PaidTier } from '../../services/subscription/types';

export type PaywallBenefit = {
  /** Text key: `paywall.benefits.<id>.title` and `.body`. */
  id: string;
  icon: IconName;
  /** The Pro feature behind this line. A line whose feature is not Pro is never shown. */
  feature?: SubscriptionFeature;
};

/** What each plan gives. Only things the app really does; see docs/product-capabilities.md. */
const BENEFITS: Record<PaidTier, PaywallBenefit[]> = {
  pro: [
    { id: 'filters', icon: 'sliders', feature: 'instagramSearchPosts' },
    { id: 'distractingApps', icon: 'clock', feature: 'distractingApps' },
    { id: 'session', icon: 'clock', feature: 'sessionLimit' },
    { id: 'hardMode', icon: 'lock', feature: 'strictMode' },
    { id: 'breaks', icon: 'lockOpen', feature: 'temporaryAccess' },
    { id: 'apps', icon: 'apps', feature: 'nativeProtection' },
    { id: 'statistics', icon: 'stats', feature: 'advancedStatistics' },
  ],
  family: [
    { id: 'parentPro', icon: 'sparkle' },
    { id: 'children', icon: 'users' },
    { id: 'rules', icon: 'calendar' },
    { id: 'time', icon: 'clock' },
    { id: 'locked', icon: 'lockDot' },
  ],
};

/** The lines to show for a plan. A feature that has become free drops out, so the list never sells a free feature. */
export function paywallBenefits(tier: PaidTier, access: Record<string, string> = FEATURE_ACCESS): PaywallBenefit[] {
  return BENEFITS[tier].filter((benefit) => !benefit.feature || access[benefit.feature] === 'pro');
}

/** The plans the page offers. While Family is hidden (`FAMILY_ENABLED`), Pro is sold alone. */
export function paywallTiers(familyOn: boolean): PaidTier[] {
  return familyOn ? ['pro', 'family'] : ['pro'];
}

/**
 * Whether this plan may be sold to this account. While Family is hidden, someone who still has a Family plan is not
 * sold Pro: Family already includes it, so the purchase would only be a downgrade.
 */
export function canSellTier(tier: PaidTier, current: 'free' | PaidTier | undefined, familyOn: boolean): boolean {
  return paywallTiers(familyOn).includes(tier) && (familyOn || current !== 'family');
}

/** The plan the page opens on. Family includes Pro, so a Family subscriber is never opened on a Pro offer. */
export function startingTier(asked: string | undefined, current: 'free' | PaidTier | undefined): PaidTier {
  return asked === 'family' || current === 'family' ? 'family' : 'pro';
}

export type PaywallHeadline = 'pro' | 'filters' | 'distractingApps' | 'hardMode' | 'breaks' | 'statistics' | 'apps' | 'comments' | 'family';

const HEADLINE_BY_SOURCE = new Map<string, PaywallHeadline>([
  ['instagram_filters', 'filters'],
  ['youtube_filters', 'filters'],
  ['tiktok_filters', 'filters'],
  ['distracting_apps', 'distractingApps'],
  ['strict_mode', 'hardMode'],
  ['breaks', 'breaks'],
  ['advanced_statistics', 'statistics'],
  ['extra_apps', 'apps'],
  ['youtube_comments', 'comments'],
]);

/** The headline follows the plan and where the person came from (`source` is a route param, so any string). */
export function paywallHeadline(tier: PaidTier, source?: string): PaywallHeadline {
  if (tier === 'family') return 'family';
  return (source && HEADLINE_BY_SOURCE.get(source)) || 'pro';
}

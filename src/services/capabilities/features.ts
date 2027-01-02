/**
 * What the "OwnMinute features" page lists. Statuses describe the code as it is: 'experimental' means a website
 * filter that can miss things when the site changes; 'notAvailable' is never shown as working.
 * Update this list whenever a feature ships or is switched off.
 */
export type FeatureStatus = 'available' | 'experimental' | 'notAvailable';
export type FeatureGroup = 'instagram' | 'youtube' | 'tiktok' | 'general' | 'pro' | 'family';
export type FeatureItem = { key: string; status: FeatureStatus; alwaysOn?: boolean };

/** Paid plans appear only once they can be bought (PRO_ENABLED; Family also needs FAMILY_ENABLED), under their own headings. */
export function appFeatures(options: { widget: boolean; instagramAccounts?: boolean; android?: boolean; pro?: boolean; family?: boolean; together?: boolean }): { group: FeatureGroup; items: FeatureItem[] }[] {
  const paid: { group: FeatureGroup; items: FeatureItem[] }[] = [];
  if (options.pro) paid.push({ group: 'pro', items: [
    // Website filters: they can miss things when a site changes its page.
    { key: 'proInstagram', status: 'experimental' },
    { key: 'proYoutube', status: 'experimental' },
    { key: 'proTiktok', status: 'experimental' },
    { key: 'sessionLimit', status: 'available' },
    { key: 'sleepTimer', status: 'available' },
    { key: 'distractingApps', status: 'experimental' },
    { key: 'hardMode', status: 'available' },
    { key: 'breaks', status: 'available' },
    { key: 'extraApps', status: 'available' },
    { key: 'advancedStats', status: 'available' },
  ] });
  if (options.family) paid.push({ group: 'family', items: [
    { key: 'familyRules', status: 'available' },
    { key: 'familyUsage', status: 'available' },
  ] });
  return [
    { group: 'instagram', items: [
      { key: 'reels', status: 'available', alwaysOn: true },
      { key: 'explore', status: 'available' },
      { key: 'suggested', status: 'available' },
      { key: 'homeFeed', status: 'experimental' },
      { key: 'stories', status: 'experimental' },
      { key: 'messagesOnly', status: 'experimental' },
      { key: 'ads', status: 'experimental' },
      { key: 'accounts', status: options.instagramAccounts === false ? 'notAvailable' : 'available' },
    ] },
    { group: 'youtube', items: [
      { key: 'shorts', status: 'available', alwaysOn: true },
      { key: 'homeRecommendations', status: 'available' },
      { key: 'related', status: 'available' },
      { key: 'youtubeExplore', status: 'experimental' },
      { key: 'youtubeAds', status: 'notAvailable' },
    ] },
    { group: 'tiktok', items: [
      { key: 'forYou', status: 'available', alwaysOn: true },
      { key: 'following', status: 'available' },
      { key: 'friends', status: 'available' },
      { key: 'tiktokExplore', status: 'available' },
    ] },
    { group: 'general', items: [
      { key: 'blockApps', status: 'available' },
      // Android only. Experimental: it depends on screen IDs that Instagram and YouTube can change.
      ...(options.android ? [{ key: 'realAppFeeds', status: 'experimental' as const }] : []),
      { key: 'schedules', status: 'available' },
      { key: 'sleep', status: 'available' },
      { key: 'dailyLimits', status: 'available' },
      { key: 'postMode', status: 'available' },
      { key: 'myReason', status: 'available' },
      ...(options.together ? [{ key: 'together', status: 'available' as const }] : []),
      { key: 'grayscale', status: 'available' },
      { key: 'layout', status: 'available' },
      { key: 'darkMode', status: 'available' },
      { key: 'darkSites', status: 'experimental' },
      { key: 'widget', status: options.widget ? 'available' : 'notAvailable' },
      { key: 'snapchat', status: 'notAvailable' },
      { key: 'systemGrayscale', status: 'notAvailable' },
    ] },
    ...paid,
  ];
}

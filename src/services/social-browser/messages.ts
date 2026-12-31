import type { SocialAppId } from '../../types/app';
import { isCleanPlatform, type InstagramBlockedPage, type InstagramFilterFeature, type SocialBrowserRoute, type SocialWebViewEvent, type TikTokBlockedPage, type TikTokFilterFeature, type YouTubeBlockedPage, type YouTubeFilterFeature } from '../../types/social';

const routes = new Set<SocialBrowserRoute>(['feed', 'search', 'watch', 'subscriptions', 'channel', 'playlist', 'reels', 'shorts', 'profile', 'inbox', 'other']);
const instagramFeatures = new Set(['reels', 'explore', 'suggestedPosts', 'recommendations', 'sponsoredPosts', 'homeFeed', 'stories', 'searchPosts', 'comments', 'savedPosts', 'videoPosts', 'reposts', 'aiPosts']);
const instagramBlockedPages = new Set(['reels', 'stories', 'explore', 'homeFeed', 'comments', 'savedPosts']);
const youtubeFeatures = new Set(['shorts', 'homeRecommendations', 'recommendations', 'comments', 'sponsoredContent', 'explore', 'searchOnly', 'feedAutoplay']);
const youtubeBlockedPages = new Set(['shorts', 'explore', 'searchOnly']);
const tiktokFeatures = new Set(['forYou', 'following', 'friends', 'explore', 'search', 'comments']);
const tiktokBlockedPages = new Set(['forYou', 'following', 'friends', 'explore', 'search']);

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

/** Instagram profile pictures come from Instagram's own image servers. */
export function isInstagramAvatarUrl(value: string): boolean {
  if (value.length > 2000) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /(?:^|\.)(?:cdninstagram\.com|fbcdn\.net)$/.test(url.hostname);
  } catch { return false; }
}
export const INSTAGRAM_USERNAME = /^[a-z0-9._]{1,30}$/i;

function parseInstagramOnlyEvent(value: Record<string, unknown>): SocialWebViewEvent | null {
  if (value.type === 'POSTS_SEEN' && hasOnlyKeys(value, ['type', 'platform', 'count']) && Number.isSafeInteger(value.count) && (value.count as number) > 0 && (value.count as number) <= 100) {
    return { type: 'POSTS_SEEN', platform: 'instagram', count: value.count as number };
  }
  if (value.type === 'ACCOUNT' && hasOnlyKeys(value, ['type', 'platform', 'username', 'avatar']) && typeof value.username === 'string' && INSTAGRAM_USERNAME.test(value.username)
    && typeof value.avatar === 'string' && (value.avatar === '' || isInstagramAvatarUrl(value.avatar))) {
    return { type: 'ACCOUNT', platform: 'instagram', username: value.username, avatar: value.avatar };
  }
  if (value.type === 'NAV_BAR' && hasOnlyKeys(value, ['type', 'platform', 'visible']) && typeof value.visible === 'boolean') {
    return { type: 'NAV_BAR', platform: 'instagram', visible: value.visible };
  }
  if (value.type === 'OPEN_ACCOUNTS' && hasOnlyKeys(value, ['type', 'platform'])) return { type: 'OPEN_ACCOUNTS', platform: 'instagram' };
  return null;
}

export function parseSocialWebViewEvent(raw: string, expectedPlatform: SocialAppId): SocialWebViewEvent | null {
  if (!isCleanPlatform(expectedPlatform) || raw.length > 16384 || new TextEncoder().encode(raw).length > 16384) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!record(value) || value.platform !== expectedPlatform || typeof value.type !== 'string') return null;

    if (value.type === 'PAGE_APPEARANCE' && hasOnlyKeys(value, ['type', 'platform', 'backgroundColor', 'isStory']) && typeof value.backgroundColor === 'string' && /^#[0-9a-f]{6}$/i.test(value.backgroundColor) && typeof value.isStory === 'boolean' && (expectedPlatform === 'instagram' || !value.isStory)) {
      return { type: 'PAGE_APPEARANCE', platform: expectedPlatform, backgroundColor: value.backgroundColor, isStory: value.isStory };
    }

    if (value.type === 'READY' && hasOnlyKeys(value, ['type', 'platform', 'observerActive']) && typeof value.observerActive === 'boolean') {
      return { type: 'READY', platform: expectedPlatform, observerActive: value.observerActive };
    }
    if (value.type === 'URL_CHANGED' && hasOnlyKeys(value, ['type', 'platform', 'route']) && typeof value.route === 'string' && routes.has(value.route as SocialBrowserRoute)) {
      return { type: 'URL_CHANGED', platform: expectedPlatform, route: value.route as SocialBrowserRoute };
    }
    if (value.type === 'CONTENT_DETECTED' && expectedPlatform === 'instagram' && hasOnlyKeys(value, ['type', 'platform', 'feature', 'count'])
      && (value.feature === 'sponsoredPosts' || value.feature === 'suggestedPosts') && Number.isSafeInteger(value.count) && (value.count as number) > 0 && (value.count as number) <= 1000) {
      return { type: 'CONTENT_DETECTED', platform: 'instagram', feature: value.feature, count: value.count as number };
    }
    if (expectedPlatform === 'instagram') {
      const instagram = parseInstagramOnlyEvent(value);
      if (instagram) return instagram;
    }
    if (value.type === 'FILTER_APPLIED' && hasOnlyKeys(value, ['type', 'platform', 'feature', 'count']) && typeof value.feature === 'string' && Number.isSafeInteger(value.count) && (value.count as number) >= 0) {
      const allowedFeatures = expectedPlatform === 'instagram' ? instagramFeatures : expectedPlatform === 'tiktok' ? tiktokFeatures : youtubeFeatures;
      if (!allowedFeatures.has(value.feature)) return null;
      if (expectedPlatform === 'tiktok') return { type: 'FILTER_APPLIED', platform: 'tiktok', feature: value.feature as TikTokFilterFeature, count: value.count as number };
      if (expectedPlatform === 'instagram') return { type: 'FILTER_APPLIED', platform: expectedPlatform, feature: value.feature as InstagramFilterFeature, count: value.count as number };
      return { type: 'FILTER_APPLIED', platform: expectedPlatform, feature: value.feature as YouTubeFilterFeature, count: value.count as number };
    }
    if (value.type === 'BLOCKED_NAVIGATION' && hasOnlyKeys(value, ['type', 'platform', 'feature'])) {
      if (expectedPlatform === 'instagram' && typeof value.feature === 'string' && instagramBlockedPages.has(value.feature)) return { type: 'BLOCKED_NAVIGATION', platform: 'instagram', feature: value.feature as InstagramBlockedPage };
      if (expectedPlatform === 'youtube' && typeof value.feature === 'string' && youtubeBlockedPages.has(value.feature)) return { type: 'BLOCKED_NAVIGATION', platform: 'youtube', feature: value.feature as YouTubeBlockedPage };
      if (expectedPlatform === 'tiktok' && typeof value.feature === 'string' && tiktokBlockedPages.has(value.feature)) return { type: 'BLOCKED_NAVIGATION', platform: 'tiktok', feature: value.feature as TikTokBlockedPage };
      return null;
    }
    if (value.type === 'ERROR' && hasOnlyKeys(value, ['type', 'platform', 'scope']) && typeof value.scope === 'string' && /^(?:filter|script):[a-zA-Z]+$/.test(value.scope)) {
      return { type: 'ERROR', platform: expectedPlatform, scope: value.scope };
    }
  } catch {
    return null;
  }
  return null;
}

/** Source checks are supplementary: website messages never establish credential ownership. */
export function isSocialMessageSource(source: string, platform: SocialAppId): boolean {
  if (!isCleanPlatform(platform)) return false;
  try {
    const url = new URL(source);
    const host = `${platform}.com`;
    return url.protocol === 'https:' && !url.username && !url.password && (url.hostname === host || url.hostname.endsWith('.' + host));
  } catch { return false; }
}

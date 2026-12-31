import { Platform } from 'react-native';
import { familyBlockedApps } from '../../services/family/resolver';
import { realAppFeedName } from '../../services/protection/androidFeeds';
import { currentSupervisionRules, useFamilyStore } from '../../store/familyStore';
import type { SocialAppId } from '../../types/app';

/** The same answer as the hook below, read once. */
export function currentRealAppFeedName(app: SocialAppId): string | null {
  if (familyBlockedApps(currentSupervisionRules()).includes(app)) return null;
  return realAppFeedName(app, Platform.OS === 'android');
}

/** The feed that is closed inside the real app ("Reels"), or null when the whole app is blocked: on iPhone, for apps a parent blocks, and for TikTok in builds that can't close its For You tab. */
export function useRealAppFeedName(app: SocialAppId | null | undefined): string | null {
  // Re-reads the parent's rules whenever they change.
  useFamilyStore((state) => state.supervision);
  return app ? currentRealAppFeedName(app) : null;
}

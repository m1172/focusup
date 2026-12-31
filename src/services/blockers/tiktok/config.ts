import type { TikTokBlockerConfig } from '../../../types/social';

/** TikTok's mobile site; its home page is the endless For You feed, which Clean Mode replaces with the inbox. */
export const TIKTOK_BASE_URL = 'https://www.tiktok.com/inbox';

export const defaultTikTokBlockerConfig: TikTokBlockerConfig = {
  forYou: true,
  following: true,
  friends: true,
  explore: false,
  messagesOnly: false,
  search: false,
  comments: false,
};

export function normalizeTikTokBlockerConfig(input: Partial<Record<string, boolean>>): TikTokBlockerConfig {
  const following = input.following ?? defaultTikTokBlockerConfig.following;
  const messagesOnly = input.messagesOnly === true;
  const config: TikTokBlockerConfig = {
    forYou: input.forYou ?? defaultTikTokBlockerConfig.forYou,
    following,
    // Friends had no switch of its own at first; it was hidden together with Following.
    friends: input.friends ?? following,
    explore: input.explore ?? defaultTikTokBlockerConfig.explore,
    messagesOnly,
    search: input.search === true,
    comments: input.comments === true,
  };
  // Inbox-only mode closes every feed; messages, profiles and single videos stay.
  if (messagesOnly) Object.assign(config, { forYou: true, following: true, friends: true, explore: true, search: true });
  return config;
}

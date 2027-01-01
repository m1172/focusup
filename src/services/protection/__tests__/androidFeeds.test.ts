import { ANDROID_FEED_BUTTONS, ANDROID_FEED_SCREENS, androidFeedButtons, androidFeedScreens, feedOnlyApps, realAppFeedName, setRemoteFeedButtons, setRemoteFeedScreens, setTabFeedSupport } from '../androidFeeds';

describe('Android feeds-only blocking', () => {
  afterEach(() => { setRemoteFeedScreens(null); setRemoteFeedButtons(null); setTabFeedSupport(false); });

  it('keeps Instagram and YouTube usable with only Reels and Shorts blocked, and TikTok fully blocked', () => {
    expect(feedOnlyApps(['instagram', 'youtube', 'tiktok'], true)).toEqual(['instagram', 'youtube']);
    expect(ANDROID_FEED_SCREENS.tiktok).toBeUndefined();
  });
  it('keeps TikTok usable without For You where the phone can close its Home tab', () => {
    setTabFeedSupport(true);
    expect(feedOnlyApps(['instagram', 'tiktok'], true)).toEqual(['instagram', 'tiktok']);
    expect(feedOnlyApps(['instagram', 'tiktok'], true, ['tiktok'])).toEqual(['instagram']);
    expect(feedOnlyApps(['tiktok'], false)).toEqual([]);
    expect(realAppFeedName('tiktok', true)).toBe('For You');
    expect(realAppFeedName('tiktok', false)).toBeNull();
    expect(androidFeedScreens().tiktok).toBeUndefined();
  });
  it('blocks TikTok whole in builds that cannot close its Home tab', () => {
    expect(feedOnlyApps(['tiktok'], true)).toEqual([]);
    expect(realAppFeedName('tiktok', true)).toBeNull();
  });
  it('does nothing on iPhone, where the whole app is blocked and opens OwnMinute', () => {
    expect(feedOnlyApps(['instagram', 'youtube'], false)).toEqual([]);
  });
  it('closes the whole app when a parent blocks it, and keeps the others on feeds only', () => {
    expect(feedOnlyApps(['instagram', 'youtube', 'tiktok'], true, ['youtube', 'tiktok'])).toEqual(['instagram']);
  });
  it('only lists IDs that belong to the app they check', () => {
    expect(ANDROID_FEED_SCREENS.instagram!.every((id) => id.startsWith('com.instagram.android:id/'))).toBe(true);
    expect(ANDROID_FEED_SCREENS.youtube!.every((id) => id.startsWith('com.google.android.youtube:id/'))).toBe(true);
  });
  it('never uses the YouTube ID that is also on normal videos', () => {
    expect(ANDROID_FEED_SCREENS.youtube).not.toContain('com.google.android.youtube:id/reel_time_bar');
  });
  it('uses the remote list for an app and the built-in list for the rest', () => {
    setRemoteFeedScreens({ youtube: ['com.google.android.youtube:id/new_shorts_pager'] });
    expect(androidFeedScreens()).toEqual({ instagram: ANDROID_FEED_SCREENS.instagram, youtube: ['com.google.android.youtube:id/new_shorts_pager'] });
  });
  it('names the feed that is closed in the real app, so the text never says the whole app is blocked', () => {
    expect(realAppFeedName('instagram', true)).toBe('Reels');
    expect(realAppFeedName('youtube', true)).toBe('Shorts');
    expect(realAppFeedName('tiktok', true)).toBeNull();
    expect(realAppFeedName('instagram', false)).toBeNull();
    setRemoteFeedScreens({ instagram: [] });
    expect(realAppFeedName('instagram', true)).toBeNull();
  });
  it('blocks the whole app again when the remote list for it is empty', () => {
    setRemoteFeedScreens({ instagram: [] });
    expect(androidFeedScreens().instagram).toBeUndefined();
    expect(feedOnlyApps(['instagram', 'youtube', 'tiktok'], true)).toEqual(['youtube']);
  });
  it('covers the Reels and Shorts buttons, each found by an ID of its own app', () => {
    expect(androidFeedButtons()).toEqual(ANDROID_FEED_BUTTONS);
    expect(ANDROID_FEED_BUTTONS.instagram!.every((button) => button.id.startsWith('com.instagram.android:id/'))).toBe(true);
    expect(ANDROID_FEED_BUTTONS.youtube!.every((button) => button.id.startsWith('com.google.android.youtube:id/'))).toBe(true);
  });
  it('uses the remote buttons for an app, and an empty remote list switches its cover off', () => {
    setRemoteFeedButtons({ youtube: [{ id: 'com.google.android.youtube:id/new_bar', child: 2 }], instagram: [] });
    expect(androidFeedButtons()).toEqual({ youtube: [{ id: 'com.google.android.youtube:id/new_bar', child: 2 }] });
  });
  it('covers nothing in an app whose feed screen is not closed', () => {
    setRemoteFeedScreens({ instagram: [] });
    expect(androidFeedButtons()).toEqual({ youtube: ANDROID_FEED_BUTTONS.youtube });
  });
});

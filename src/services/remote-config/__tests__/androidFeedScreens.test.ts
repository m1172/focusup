import { readFileSync } from 'fs';
import { join } from 'path';
import { ANDROID_FEED_BUTTONS } from '../../protection/androidFeeds';
import { androidFeedScreensUrl, validateAndroidFeedFile } from '../androidFeedScreens';

const yt = 'com.google.android.youtube:id/';
const ig = 'com.instagram.android:id/';
const screens = (value: unknown) => validateAndroidFeedFile(value)?.screens ?? null;
const buttons = (value: unknown) => validateAndroidFeedFile({ schemaVersion: 1, screens: {}, buttons: value });

describe('remote Android feed screens', () => {
  it('accepts IDs that belong to the app they are for', () => {
    expect(screens({ schemaVersion: 1, screens: { youtube: [yt + 'reel_recycler', yt + 'reel_recycler'], instagram: [] } }))
      .toEqual({ youtube: [yt + 'reel_recycler'], instagram: [] });
    expect(validateAndroidFeedFile({ schemaVersion: 1, screens: {} })).toEqual({ screens: {}, buttons: null });
  });
  it('rejects IDs from another app, odd characters, long lists and unknown keys', () => {
    expect(screens({ schemaVersion: 1, screens: { youtube: [ig + 'clips_viewer_view_pager'] } })).toBeNull();
    expect(screens({ schemaVersion: 1, screens: { youtube: ['android:id/content'] } })).toBeNull();
    expect(screens({ schemaVersion: 1, screens: { youtube: [yt + 'reel recycler'] } })).toBeNull();
    expect(screens({ schemaVersion: 1, screens: { youtube: [yt] } })).toBeNull();
    expect(screens({ schemaVersion: 1, screens: { youtube: [yt + 'a'.repeat(200)] } })).toBeNull();
    expect(screens({ schemaVersion: 1, screens: { youtube: Array.from({ length: 9 }, (_, index) => yt + 'id_' + index) } })).toBeNull();
    expect(screens({ schemaVersion: 1, screens: { tiktok: ['com.zhiliaoapp.musically:id/feed'] } })).toBeNull();
    expect(screens({ schemaVersion: 1, screens: { youtube: 'reel_recycler' } })).toBeNull();
    expect(screens({ schemaVersion: 1, screens: {}, script: 'x' })).toBeNull();
    expect(screens({ schemaVersion: 2, screens: {} })).toBeNull();
    expect(screens(null)).toBeNull();
  });
  it('accepts buttons to cover: an ID of the same app, a place in the bar and plain colours', () => {
    const youtube = [{ id: yt + 'pivot_bar', child: 1, light: '#FFFFFF', dark: '#0f0f0f' }];
    expect(buttons({ youtube, instagram: [{ id: ig + 'clips_tab' }] })).toEqual({ screens: {}, buttons: { youtube, instagram: [{ id: ig + 'clips_tab' }] } });
    // An empty list is kept: it switches the cover off for that app.
    expect(buttons({ youtube: [] })).toEqual({ screens: {}, buttons: { youtube: [] } });
    expect(buttons({})).toEqual({ screens: {}, buttons: {} });
  });
  it('rejects the whole file when a button is not plain data about the same app', () => {
    expect(buttons({ youtube: [{ id: ig + 'clips_tab' }] })).toBeNull();
    expect(buttons({ youtube: [{ id: 'android:id/content' }] })).toBeNull();
    expect(buttons({ youtube: [{ id: yt + 'pivot_bar', child: -1 }] })).toBeNull();
    expect(buttons({ youtube: [{ id: yt + 'pivot_bar', child: 1.5 }] })).toBeNull();
    expect(buttons({ youtube: [{ id: yt + 'pivot_bar', child: 12 }] })).toBeNull();
    expect(buttons({ youtube: [{ id: yt + 'pivot_bar', child: '1' }] })).toBeNull();
    expect(buttons({ youtube: [{ id: yt + 'pivot_bar', light: 'white' }] })).toBeNull();
    expect(buttons({ youtube: [{ id: yt + 'pivot_bar', dark: '#FFF' }] })).toBeNull();
    expect(buttons({ youtube: [{ id: yt + 'pivot_bar', text: 'Shorts' }] })).toBeNull();
    expect(buttons({ youtube: [yt + 'pivot_bar'] })).toBeNull();
    expect(buttons({ youtube: Array.from({ length: 5 }, () => ({ id: yt + 'pivot_bar' })) })).toBeNull();
    expect(buttons({ tiktok: [{ id: 'com.zhiliaoapp.musically:id/tab' }] })).toBeNull();
    expect(buttons([])).toBeNull();
  });
  it('reads the file next to the blocker rules, over https only', () => {
    expect(androidFeedScreensUrl('https://ownminute.app/blocker-config.json')).toBe('https://ownminute.app/android-feed-screens.json');
    expect(androidFeedScreensUrl('http://ownminute.app/blocker-config.json')).toBeNull();
    expect(androidFeedScreensUrl('')).toBeNull();
    expect(androidFeedScreensUrl(undefined)).toBeNull();
  });
  it('ships a website file that passes the check, with the built-in buttons passing too', () => {
    const file = JSON.parse(readFileSync(join(__dirname, '../../../../website/public/android-feed-screens.json'), 'utf8')) as unknown;
    expect(validateAndroidFeedFile(file)).not.toBeNull();
    expect(buttons(ANDROID_FEED_BUTTONS)).toEqual({ screens: {}, buttons: ANDROID_FEED_BUTTONS });
  });
});

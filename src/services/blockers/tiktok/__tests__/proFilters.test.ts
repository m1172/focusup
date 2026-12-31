import { JSDOM } from 'jsdom';
import type { TikTokBlockerConfig } from '../../../../types/social';
import { normalizeTikTokBlockerConfig } from '../config';
import { tiktokFeedFeature } from '../detectors';
import { generateTikTokBlockingScript } from '../generateScript';
import { isBlockedTikTokNavigation, tiktokBlockedPage } from '../navigation';

const hidden = 'data-focusup-tiktok-hidden';
function load(url: string, body: string, config: Partial<TikTokBlockerConfig>) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>${body}</body></html>`, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.eval(generateTikTokBlockingScript({ forYou: true, following: false, explore: false, ...config }));
  return dom.window.document;
}

describe('TikTok Friends feed', () => {
  it('has its own switch', () => {
    expect(tiktokFeedFeature('https://www.tiktok.com/following')).toBe('following');
    expect(tiktokFeedFeature('https://www.tiktok.com/friends')).toBe('friends');
    expect(isBlockedTikTokNavigation('https://www.tiktok.com/friends', normalizeTikTokBlockerConfig({ following: true, friends: false }))).toBe(false);
    expect(isBlockedTikTokNavigation('https://www.tiktok.com/friends', normalizeTikTokBlockerConfig({ following: false, friends: true }))).toBe(true);
  });

  it('follows the Following switch until someone sets it, as before the two were split', () => {
    expect(normalizeTikTokBlockerConfig({ following: true }).friends).toBe(true);
    expect(normalizeTikTokBlockerConfig({ following: false }).friends).toBe(false);
    expect(normalizeTikTokBlockerConfig({}).friends).toBe(true);
  });
});

describe('TikTok Pro filters', () => {
  it('closes search', () => {
    const config = normalizeTikTokBlockerConfig({ search: true });
    for (const url of ['https://www.tiktok.com/search', 'https://www.tiktok.com/search?q=cats', 'https://www.tiktok.com/search/video?q=cats']) expect(tiktokBlockedPage(url, config)).toBe('search');
    expect(tiktokBlockedPage('https://www.tiktok.com/search?q=cats', normalizeTikTokBlockerConfig({}))).toBeNull();
    expect(load('https://www.tiktok.com/inbox', '<a href="/search" id="search">s</a>', { search: true }).getElementById('search')?.getAttribute(hidden)).toBe('search');
  });

  it('inbox-only closes every feed and search, and keeps messages, profiles and single videos', () => {
    const config = normalizeTikTokBlockerConfig({ messagesOnly: true, following: false, explore: false });
    expect(config).toMatchObject({ forYou: true, following: true, friends: true, explore: true, search: true });
    for (const url of ['/', '/foryou', '/following', '/friends', '/explore', '/discover', '/search?q=a', '/live']) expect(isBlockedTikTokNavigation(`https://www.tiktok.com${url}`, config)).toBe(true);
    for (const url of ['/inbox', '/messages', '/login', '/@creator', '/@creator/video/7300000000000000000', '/setting']) expect(isBlockedTikTokNavigation(`https://www.tiktok.com${url}`, config)).toBe(false);
  });

  it('hides the comment button beside a video and an open comment list', () => {
    // data-e2e names seen on the mobile video page on 29 December 2026.
    const body = '<div data-e2e="video-sidebar"><div data-e2e="play-side-like" id="like">35.5K</div><div data-e2e="play-side-comment" id="button">5613</div></div><div data-e2e="comment-list" id="list"></div>';
    const page = load('https://www.tiktok.com/@creator/video/7300000000000000000', body, { comments: true });
    for (const id of ['button', 'list']) expect(page.getElementById(id)?.getAttribute(hidden)).toBe('comments');
    expect(page.getElementById('like')?.hasAttribute(hidden)).toBe(false);
    expect(load('https://www.tiktok.com/@creator/video/7300000000000000000', body, {}).getElementById('button')?.hasAttribute(hidden)).toBe(false);
  });
});

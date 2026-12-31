import { JSDOM } from 'jsdom';
import type { InstagramBlockerConfig } from '../../../../types/social';
import { normalizeInstagramBlockerConfig } from '../config';
import { generateInstagramBlockingScript } from '../generateScript';
import { instagramBlockedPage, instagramStartUrl } from '../url';

const hidden = 'data-focusup-hidden';
const off = { reels: true, explore: false, suggestedPosts: false, recommendations: false };
function load(url: string, body: string, config: Partial<InstagramBlockerConfig>) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>${body}</body></html>`, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.eval(generateInstagramBlockingScript({ ...off, ...config }));
  return dom;
}
const feature = (dom: JSDOM, id: string) => dom.window.document.getElementById(id)?.getAttribute(hidden) ?? null;
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 60));

const post = (id: string, inner: string, header = '') => `<article id="${id}"><header><a href="/someone/">someone</a>${header}</header>${inner}<a href="/p/${id}/">1h</a></article>`;

describe('Instagram page rules for Pro filters', () => {
  it('closes the comments page of a post, and nothing else about the post', () => {
    const config = normalizeInstagramBlockerConfig({ comments: true });
    for (const path of ['/p/ABC/comments/', '/reel/ABC/comments/', '/someone/p/ABC/comments/', '/someone/reel/ABC/comments']) expect(instagramBlockedPage(path, config)).toBe('comments');
    for (const path of ['/p/ABC/', '/comments/', '/direct/inbox/', '/someone/']) expect(instagramBlockedPage(path, config)).toBeNull();
    expect(instagramBlockedPage('/p/ABC/comments/', normalizeInstagramBlockerConfig({}))).toBeNull();
  });

  it('closes saved posts', () => {
    const config = normalizeInstagramBlockerConfig({ savedPosts: true });
    for (const path of ['/someone/saved/', '/someone/saved', '/someone/saved/all-posts/', '/someone/saved/recipes/123/']) expect(instagramBlockedPage(path, config)).toBe('savedPosts');
    for (const path of ['/saved/', '/someone/', '/someone/tagged/', '/p/saved/']) expect(instagramBlockedPage(path, config)).toBeNull();
    expect(instagramBlockedPage('/someone/saved/', normalizeInstagramBlockerConfig({}))).toBeNull();
  });

  it('starts on the Favorites feed, but messages only wins', () => {
    expect(instagramStartUrl(normalizeInstagramBlockerConfig({ favoritesFeed: true }))).toBe('https://www.instagram.com/?variant=favorites');
    expect(instagramStartUrl(normalizeInstagramBlockerConfig({ favoritesFeed: true, messagesOnly: true }))).toBe('https://www.instagram.com/direct/inbox/');
    expect(instagramStartUrl(normalizeInstagramBlockerConfig({}))).toBe('https://www.instagram.com/');
  });
});

describe('Instagram Pro filters on the page', () => {
  const grid = '<main><a id="post" href="/p/1/"><img></a><a id="reel" href="/reel/2/"><img></a><a id="reel2" href="/someone/reel/3/"><img></a><a id="person" href="/someone/">someone</a></main>';
  it('hides the post grid on Search and keeps people', () => {
    for (const url of ['https://www.instagram.com/explore/', 'https://www.instagram.com/explore/search/keyword/?q=a']) {
      const dom = load(url, grid, { searchPosts: true });
      for (const id of ['post', 'reel', 'reel2']) expect(feature(dom, id)).toBe('searchPosts');
      expect(feature(dom, 'person')).toBeNull();
    }
    // The same links on a profile are that person's posts.
    expect(feature(load('https://www.instagram.com/someone/', grid, { searchPosts: true }), 'post')).toBeNull();
    expect(feature(load('https://www.instagram.com/explore/', grid, {}), 'post')).toBeNull();
  });

  it('shows the profile grid again after leaving Search without a page load', async () => {
    const dom = load('https://www.instagram.com/explore/', grid, { searchPosts: true });
    dom.window.history.pushState({}, '', '/someone/');
    await nextFrame();
    expect(feature(dom, 'post')).toBeNull();
  });

  it('hides comment links and the comment button, not like or share', () => {
    const body = post('a', '<div role="button" id="like"><svg aria-label="Like"></svg></div><div role="button" id="button"><svg aria-label="Comment"></svg></div><a id="all" href="/p/a/comments/">View all 12 comments</a>');
    const dom = load('https://www.instagram.com/', body, { comments: true });
    for (const id of ['button', 'all']) expect(feature(dom, id)).toBe('comments');
    for (const id of ['like', 'a']) expect(feature(dom, id)).toBeNull();
  });

  it('hides posts that are one video, and keeps photos and albums', () => {
    const body = post('video', '<video></video>') + post('photo', '<img>') + post('album', '<ul><li><video></video></li><li><img></li></ul><button aria-label="Next"></button>');
    const dom = load('https://www.instagram.com/', body, { videoPosts: true });
    expect(feature(dom, 'video')).toBe('videoPosts');
    for (const id of ['photo', 'album']) expect(feature(dom, id)).toBeNull();
    expect(feature(load('https://www.instagram.com/p/video/', body, { videoPosts: true }), 'video')).toBeNull();
  });

  it('hides a video that loads late, and keeps it hidden when Instagram unloads it', async () => {
    const dom = load('https://www.instagram.com/', post('late', '<div id="media"></div>'), { videoPosts: true });
    expect(feature(dom, 'late')).toBeNull();
    const media = dom.window.document.getElementById('media')!;
    media.innerHTML = '<video></video>';
    await nextFrame();
    expect(feature(dom, 'late')).toBe('videoPosts');
    media.innerHTML = '<span></span>';
    await nextFrame();
    expect(feature(dom, 'late')).toBe('videoPosts');
  });

  it('hides posts Instagram labels as reposted or made with AI, never by caption', () => {
    const body = post('repost', '<img>', '<span>friend reposted</span>') + post('ai', '<img>', '<span>AI info</span>') + post('caption', '<img><div><span>AI info</span><span>friend reposted</span></div>');
    const dom = load('https://www.instagram.com/', body, { reposts: true, aiPosts: true });
    expect(feature(dom, 'repost')).toBe('reposts');
    expect(feature(dom, 'ai')).toBe('aiPosts');
    expect(feature(dom, 'caption')).toBeNull();
    expect(feature(load('https://www.instagram.com/', body, {}), 'repost')).toBeNull();
  });

  it('hides the Saved tab', () => {
    const body = '<div role="tablist"><a role="tab" id="posts" href="/me/">Posts</a><a role="tab" id="saved" href="/me/saved/">Saved</a></div>';
    const dom = load('https://www.instagram.com/me/', body, { savedPosts: true });
    expect(feature(dom, 'saved')).toBe('savedPosts');
    expect(feature(dom, 'posts')).toBeNull();
  });
});

// Seen on the signed-in site on 29 December 2026: no <header>; labels are plain text above the action bar, and a post
// a friend reposted has a second Repost icon over its photo.
describe('Instagram posts without a header', () => {
  const live = (id: string, top: string, over = '', link = `<a href="/someone/p/${id}/">1d</a>`) => `<article id="${id}"><div><a href="/someone/"><span>someone</span></a>${top}</div><div><img>${over}</div>`
    + `<div><div role="button"><svg aria-label="Like"></svg></div><div role="button"><svg aria-label="Comment"></svg></div><div role="button"><svg aria-label="Repost"></svg></div><div role="button"><svg aria-label="Save"></svg></div></div>`
    + `<div><span>someone</span><span>Ad</span><span>AI info</span><span>Suggested for you</span></div>${link}</article>`;
  const badge = '<div role="button"><svg aria-label="Repost"></svg></div>';
  const body = live('plain', '<span>1d</span>') + live('repost', '', badge) + live('ai', '<div><span>AI info</span></div>') + live('suggested', '<span><div>Suggested for you</div></span>')
    + live('ad', '<span><div>Ad</div></span>', '', '') + live('named', '<a href="/ad/"><span>ad</span></a>');
  const check = (config: Partial<InstagramBlockerConfig>, expected: Record<string, string>) => {
    const dom = load('https://www.instagram.com/?variant=home', body, config);
    for (const id of ['plain', 'repost', 'ai', 'suggested', 'ad', 'named']) expect([id, feature(dom, id)]).toEqual([id, expected[id] ?? null]);
  };
  it('hides only posts with the repost icon over the photo', () => check({ reposts: true }, { repost: 'reposts' }));
  it('hides only posts labelled as AI above the action bar', () => check({ aiPosts: true }, { ai: 'aiPosts' }));
  it('hides only suggested posts', () => check({ suggestedPosts: true }, { suggested: 'suggestedPosts' }));
  it('hides only ads, not an account called "ad"', () => check({ sponsoredPosts: true }, { ad: 'sponsoredPosts' }));

  it('hides a video ad, which has no link to a post', () => {
    const dom = load('https://www.instagram.com/', '<article id="ad"><video></video><svg aria-label="Like"></svg></article>', { videoPosts: true });
    expect(feature(dom, 'ad')).toBe('videoPosts');
  });
});

describe('Instagram Favorites feed', () => {
  type Root = { favoritesUrl: (url: string, now?: number) => string };
  const root = (dom: JSDOM) => (dom.window as unknown as { __focusUpInstagram: Root }).__focusUpInstagram;
  it('sends only plain Home to Favorites', () => {
    const favorites = root(load('https://www.instagram.com/someone/', '', { favoritesFeed: true }));
    expect(favorites.favoritesUrl('https://www.instagram.com/')).toBe('/?variant=favorites');
    for (const path of ['/?variant=favorites', '/someone/', '/direct/inbox/', '/accounts/login/']) expect(favorites.favoritesUrl(`https://www.instagram.com${path}`)).toBe('');
    expect(root(load('https://www.instagram.com/someone/', '', {})).favoritesUrl('https://www.instagram.com/')).toBe('');
  });

  it('gives up when Instagram sends it straight back, so the page never loops', () => {
    const favorites = root(load('https://www.instagram.com/someone/', '', { favoritesFeed: true }));
    expect(favorites.favoritesUrl('https://www.instagram.com/', 1_000)).toBe('/?variant=favorites');
    expect(favorites.favoritesUrl('https://www.instagram.com/', 3_000)).toBe('');
    // A later tap on Home works again.
    expect(favorites.favoritesUrl('https://www.instagram.com/', 60_000)).toBe('/?variant=favorites');
  });
});

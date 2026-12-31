import { JSDOM } from 'jsdom';
import type { InstagramBlockerConfig } from '../../../../types/social';
import { FEED_NUDGE_LIMIT } from '../feedLoading';
import { generateInstagramBlockingScript } from '../generateScript';

const NUDGE = 'data-focusup-feed-nudge';
const off = { reels: true, explore: false, suggestedPosts: false, recommendations: false };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Root = { stalledFeed: () => Element | null; feedNudges: number };

// `posts`: 'v' is a video post (hidden by the filter), 'p' a photo; `bottom` is where the last photo ends on screen.
function load(posts: string, config: Partial<InstagramBlockerConfig> = { videoPosts: true }, { bottom = 300, path = '/' } = {}) {
  const body = [...posts].map((kind, index) => `<article id="a${index}">${kind === 'v' ? '<video></video>' : '<img>'}<svg aria-label="Like"></svg><a href="/p/${index}/">1d</a></article>`).join('');
  const dom = new JSDOM(`<!doctype html><html><head></head><body><div id="list">${body}</div></body></html>`, { url: `https://www.instagram.com${path}`, runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.Element.prototype.getBoundingClientRect = () => ({ bottom, top: bottom - 100, height: 100 }) as DOMRect;
  let nudges = 0;
  new dom.window.MutationObserver((records) => records.forEach((record) => { if ((record.target as Element).hasAttribute(NUDGE)) nudges++; })).observe(dom.window.document, { attributes: true, attributeFilter: [NUDGE], subtree: true });
  dom.window.eval(generateInstagramBlockingScript({ ...off, ...config }));
  const root = (dom.window as unknown as { __focusUpInstagram: Root }).__focusUpInstagram;
  return { dom, root, count: () => nudges, list: dom.window.document.getElementById('list')! };
}

// Seen on 29 December 2026: Instagram loads more when the last loaded post comes on screen. A hidden one never does.
describe('Instagram feed that ends with hidden posts', () => {
  it('is stalled when the last loaded post is hidden and the last shown one is near', () => {
    expect(load('vvvv').root.stalledFeed()?.id).toBe('list');
    expect(load('pvv').root.stalledFeed()?.id).toBe('list');
  });

  it('is not stalled when Instagram can load by itself, or nothing should load', () => {
    expect(load('vvp').root.stalledFeed()).toBeNull();
    expect(load('pvv', undefined, { bottom: 5_000 }).root.stalledFeed()).toBeNull();
    expect(load('').root.stalledFeed()).toBeNull();
    // "Hide the Home feed" hides every post on purpose.
    expect(load('vv', { videoPosts: true, homeFeed: true }).root.stalledFeed()).toBeNull();
    expect(load('vv', undefined, { path: '/someone/' }).root.stalledFeed()).toBeNull();
  });

  it('makes the list taller for a moment, then puts it back', async () => {
    const page = load('vvvv');
    await wait(950);
    expect(page.count()).toBe(1);
    expect(page.list.hasAttribute(NUDGE)).toBe(false);
    page.dom.window.close();
  });

  it('stops asking after a while, and a touch allows it again', async () => {
    const page = load('vvvv');
    page.root.feedNudges = FEED_NUDGE_LIMIT;
    await wait(950);
    expect(page.count()).toBe(0);
    page.dom.window.document.dispatchEvent(new page.dom.window.Event('touchstart', { bubbles: true }));
    await wait(950);
    expect(page.count()).toBe(1);
    page.dom.window.close();
  });
});

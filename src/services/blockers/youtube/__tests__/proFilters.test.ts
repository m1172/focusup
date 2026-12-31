import { JSDOM } from 'jsdom';
import type { YouTubeBlockerConfig } from '../../../../types/social';
import { generateYouTubeBlockingScript } from '../generateScript';
import { normalizeYouTubeBlockerConfig } from '../config';
import { youtubeBlockedPage } from '../navigation';

const hidden = 'data-focusup-youtube-hidden';
const off = { shorts: true, homeRecommendations: false, recommendations: false, comments: false, sponsoredContent: false, explore: false };
function load(url: string, body: string, config: Partial<YouTubeBlockerConfig>) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>${body}</body></html>`, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.eval(generateYouTubeBlockingScript({ ...off, ...config }));
  return dom;
}
const feature = (dom: JSDOM, id: string) => dom.window.document.getElementById(id)?.getAttribute(hidden) ?? null;

// Structure of m.youtube.com/watch on 29 December 2026.
const WATCH = `<ytm-single-column-watch-next-results-renderer>
  <ytm-slim-video-metadata-section-renderer id="info">Title</ytm-slim-video-metadata-section-renderer>
  <yt-video-metadata-carousel-view-model id="carousel" aria-label="Comments"><yt-carousel-title-view-model>Comments 5.2k</yt-carousel-title-view-model>
    <yt-carousel-item-view-model aria-label="Comments"><yt-comment-teaser-carousel-item-view-model><comments-entry-point-teaser-view-model>90%</comments-entry-point-teaser-view-model></yt-comment-teaser-carousel-item-view-model></yt-carousel-item-view-model></yt-video-metadata-carousel-view-model>
  <div><ytm-item-section-renderer section-identifier="related-items" id="related"><ytm-video-with-context-renderer></ytm-video-with-context-renderer></ytm-item-section-renderer></div>
</ytm-single-column-watch-next-results-renderer>`;

describe('YouTube filters on the current mobile page', () => {
  it('hides the comments box under a video', () => {
    const dom = load('https://m.youtube.com/watch?v=a', WATCH, { comments: true });
    expect(feature(dom, 'carousel')).toBe('comments');
    expect(feature(dom, 'related')).toBeNull();
    expect(feature(load('https://m.youtube.com/watch?v=a', WATCH, {}), 'carousel')).toBeNull();
  });

  it('keeps other cards when comments share the box with them', () => {
    const shared = WATCH.replace('</yt-video-metadata-carousel-view-model>', '<yt-carousel-item-view-model id="other">Chapters</yt-carousel-item-view-model></yt-video-metadata-carousel-view-model>').replace('<yt-carousel-item-view-model aria-label', '<yt-carousel-item-view-model id="card" aria-label');
    const dom = load('https://m.youtube.com/watch?v=a', shared, { comments: true });
    expect(feature(dom, 'carousel')).toBeNull();
    expect(feature(dom, 'card')).toBe('comments');
    expect(feature(dom, 'other')).toBeNull();
  });

  it('hides the videos recommended under a video, not the video itself', () => {
    const dom = load('https://m.youtube.com/watch?v=a', WATCH, { recommendations: true });
    expect(feature(dom, 'related')).toBe('recommendations');
    expect(feature(dom, 'info')).toBeNull();
    // The same section on another page is not a recommendation list.
    expect(feature(load('https://m.youtube.com/results?search_query=a', WATCH, { recommendations: true }), 'related')).toBeNull();
  });
});

describe('YouTube search-only mode', () => {
  it('hides every feed and closes Subscriptions, and leaves search, videos and channels open', () => {
    const config = normalizeYouTubeBlockerConfig({ searchOnly: true });
    expect(config).toMatchObject({ shorts: true, homeRecommendations: true, recommendations: true, explore: true });
    expect(youtubeBlockedPage('https://m.youtube.com/feed/subscriptions', config)).toBe('searchOnly');
    for (const url of ['https://m.youtube.com/', 'https://m.youtube.com/results?search_query=a', 'https://m.youtube.com/watch?v=a', 'https://m.youtube.com/@name/videos', 'https://m.youtube.com/feed/history', 'https://m.youtube.com/account', 'https://example.com/feed/subscriptions']) expect(youtubeBlockedPage(url, config)).toBeNull();
    expect(youtubeBlockedPage('https://m.youtube.com/feed/subscriptions', normalizeYouTubeBlockerConfig({}))).toBeNull();
  });

  it('hides the Subscriptions tab and refuses the page in the site script', () => {
    const bar = `<ytm-pivot-bar-renderer role="tablist">${['w2w', 'shorts', 'subs', 'you'].map((name) => `<ytm-pivot-bar-item-renderer id="${name}"><div role="tab" class="pivot-bar-item-tab pivot-${name}"><span>${name}</span></div></ytm-pivot-bar-item-renderer>`).join('')}</ytm-pivot-bar-renderer>`;
    const dom = load('https://m.youtube.com/', bar, { searchOnly: true });
    expect(feature(dom, 'subs')).toBe('searchOnly');
    for (const id of ['w2w', 'you']) expect(feature(dom, id)).toBeNull();
    const root = (dom.window as unknown as { __focusUpYouTube: { shouldBlock: (url: string, config: unknown) => string; config: unknown; safeHome: () => string } }).__focusUpYouTube;
    expect(root.shouldBlock('https://m.youtube.com/feed/subscriptions', root.config)).toBe('searchOnly');
    // Subscriptions is where other blocked pages lead; in search-only mode that would loop.
    expect(root.safeHome()).toBe('/');
    const normal = (load('https://m.youtube.com/', bar, {}).window as unknown as { __focusUpYouTube: typeof root }).__focusUpYouTube;
    expect(normal.safeHome()).toBe('/feed/subscriptions');
  });
});

describe('YouTube autoplay in lists', () => {
  const play = (url: string, config: Partial<YouTubeBlockerConfig>) => {
    const dom = load(url, '<div id="movie_player"><video id="video"></video></div>', config);
    const video = dom.window.document.getElementById('video') as HTMLVideoElement;
    const pause = jest.fn();
    Object.defineProperty(video, 'pause', { value: pause });
    video.dispatchEvent(new dom.window.Event('play'));
    return pause.mock.calls.length;
  };
  it('stops previews in lists and never an opened video', () => {
    expect(play('https://m.youtube.com/results?search_query=a', { feedAutoplay: true })).toBe(1);
    expect(play('https://m.youtube.com/', { feedAutoplay: true })).toBe(1);
    expect(play('https://m.youtube.com/watch?v=a', { feedAutoplay: true })).toBe(0);
    expect(play('https://m.youtube.com/results?search_query=a', {})).toBe(0);
  });
  it('hides the preview player', () => {
    const dom = load('https://m.youtube.com/', '<ytm-video-preview-portal id="preview"></ytm-video-preview-portal>', { feedAutoplay: true });
    expect(feature(dom, 'preview')).toBe('feedAutoplay');
  });
});

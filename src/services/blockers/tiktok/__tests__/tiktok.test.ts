import { JSDOM } from 'jsdom';
import { generateTikTokBlockingScript } from '../generateScript';
import { isBlockedTikTokNavigation } from '../navigation';
import { isTikTokAppSignIn, isTikTokVideoUrl, tiktokAppLinkVideoUrl, tiktokFeedFeature } from '../detectors';
import { classifySocialBrowserNavigation, getSocialBrowserRoute, normalizeSocialBrowserLink } from '../../../social-browser/navigation';

type BrowserWindow = Window & typeof globalThis & { __focusUpTikTok?: { observer: MutationObserver }; ReactNativeWebView?: { postMessage: (value: string) => void } };
const hidden = 'data-focusup-tiktok-hidden';

describe('TikTok feed detection', () => {
  it.each([
    ['https://www.tiktok.com/', 'forYou'],
    ['https://www.tiktok.com/foryou', 'forYou'],
    ['https://www.tiktok.com/foryou?lang=en', 'forYou'],
    ['https://www.tiktok.com/en/', 'forYou'],
    ['https://www.tiktok.com/live', 'forYou'],
    ['https://www.tiktok.com/following', 'following'],
    ['https://www.tiktok.com/friends', 'friends'],
    ['https://www.tiktok.com/search?q=cooking', 'search'],
    ['https://www.tiktok.com/explore', 'explore'],
    ['https://m.tiktok.com/discover', 'explore'],
  ])('classifies %s as %s', (url, feature) => {
    expect(tiktokFeedFeature(url)).toBe(feature);
  });

  it.each([
    'https://www.tiktok.com/inbox',
    'https://www.tiktok.com/messages',
    'https://www.tiktok.com/@creator',
    'https://www.tiktok.com/@creator/video/7300000000000000000',
    'https://www.tiktok.com/profile',
    'https://example.com/',
  ])('keeps %s open', (url) => {
    expect(tiktokFeedFeature(url)).toBeNull();
  });

  it('keeps search open unless its filter is on', () => {
    expect(isBlockedTikTokNavigation('https://www.tiktok.com/search?q=cooking', { forYou: true, following: true, explore: true })).toBe(false);
  });

  it('blocks only the feeds whose filter is on', () => {
    expect(isBlockedTikTokNavigation('https://www.tiktok.com/', { forYou: true })).toBe(true);
    expect(isBlockedTikTokNavigation('https://www.tiktok.com/', { forYou: false })).toBe(false);
    expect(isBlockedTikTokNavigation('https://www.tiktok.com/following', { forYou: true, following: false })).toBe(false);
    expect(isBlockedTikTokNavigation('https://www.tiktok.com/following', { following: true })).toBe(true);
  });

  it('recognises a single shared video', () => {
    expect(isTikTokVideoUrl('https://www.tiktok.com/@creator/video/7300000000000000000')).toBe(true);
    expect(isTikTokVideoUrl('https://www.tiktok.com/@creator')).toBe(false);
  });
});

describe('TikTok browser navigation', () => {
  it('accepts TikTok links, including short links', () => {
    expect(normalizeSocialBrowserLink('tiktok', 'vm.tiktok.com/ZMabc/')).toBe('https://vm.tiktok.com/ZMabc/');
    expect(normalizeSocialBrowserLink('tiktok', 'https://www.tiktok.com/@creator/video/1')).toBe('https://www.tiktok.com/@creator/video/1');
    expect(normalizeSocialBrowserLink('tiktok', 'https://youtube.com/watch?v=1')).toBeNull();
    expect(normalizeSocialBrowserLink('tiktok', 'http://www.tiktok.com:8080/')).toBeNull();
  });

  it('keeps TikTok and its sign-in providers in the app and sends other sites out', () => {
    expect(classifySocialBrowserNavigation('tiktok', 'https://www.tiktok.com/login')).toBe('internal');
    expect(classifySocialBrowserNavigation('tiktok', 'https://accounts.google.com/o/oauth2/auth')).toBe('internal');
    expect(classifySocialBrowserNavigation('tiktok', 'https://appleid.apple.com/auth/authorize')).toBe('internal');
    expect(classifySocialBrowserNavigation('tiktok', 'https://example.com/')).toBe('external');
    expect(classifySocialBrowserNavigation('tiktok', 'https://apps.apple.com/app/tiktok/id835599320')).toBe('reject');
  });

  it('never follows TikTok links that open its own app', () => {
    const feed = 'https://app-va.tiktokv.com/redirect/?redirect_url=snssdk1233%3A%2F%2Ffeed%3Frefer%3Dweb';
    for (const supervised of [false, true]) {
      expect(classifySocialBrowserNavigation('tiktok', feed, true, supervised)).toBe('reject');
      expect(classifySocialBrowserNavigation('tiktok', 'https://www.tiktok.com/download-link/ol/bIdt?scheme_url=snssdk1233%3A%2F%2Ffeed', true, supervised)).toBe('reject');
      expect(classifySocialBrowserNavigation('tiktok', 'snssdk1233://feed', true, supervised)).toBe('reject');
    }
    expect(classifySocialBrowserNavigation('tiktok', 'https://tiktokv.com.example.com/')).toBe('external');
  });

  it('turns an app link to one video into its web page', () => {
    const web = 'https://www.tiktok.com/@_/video/7723695799699246354';
    expect(tiktokAppLinkVideoUrl('https://app-va.tiktokv.com/redirect/?redirect_url=snssdk1233%3A%2F%2Faweme%2Fdetail%2F7723695799699246354%3Finsert_feed%3D1')).toBe(web);
    expect(tiktokAppLinkVideoUrl('https://www.tiktok.com/download-link/ol/bIdt?pid=web&scheme_url=snssdk1233%3A%2F%2Faweme%2Fdetail%2F7723695799699246354%3Finsert_feed%3D1')).toBe(web);
    expect(tiktokAppLinkVideoUrl('snssdk1233://aweme/detail/7723695799699246354?refer=web')).toBe(web);
    expect(tiktokAppLinkVideoUrl('intent://aweme/detail/7723695799699246354?refer=web#Intent;scheme=snssdk1233;package=com.zhiliaoapp.musically;end')).toBe(web);
    expect(isTikTokVideoUrl(web)).toBe(true);
    for (const other of [
      'https://app-va.tiktokv.com/redirect/?redirect_url=snssdk1233%3A%2F%2Ffeed',
      'https://app-va.tiktokv.com/redirect/?redirect_url=https%3A%2F%2Fexample.com%2Faweme%2Fdetail%2F1',
      'https://example.com/redirect/?redirect_url=snssdk1233%3A%2F%2Faweme%2Fdetail%2F1',
      'https://www.tiktok.com/@creator/video/1', 'invalid',
    ]) expect(tiktokAppLinkVideoUrl(other)).toBeNull();
  });

  it('reports coarse routes only', () => {
    expect(getSocialBrowserRoute('tiktok', 'https://www.tiktok.com/')).toBe('feed');
    expect(getSocialBrowserRoute('tiktok', 'https://www.tiktok.com/@creator/video/1')).toBe('watch');
    expect(getSocialBrowserRoute('tiktok', 'https://www.tiktok.com/@creator')).toBe('profile');
    expect(getSocialBrowserRoute('tiktok', 'https://www.tiktok.com/search?q=private')).toBe('search');
    expect(getSocialBrowserRoute('tiktok', 'https://www.tiktok.com/inbox')).toBe('other');
  });
});

describe('TikTok page script', () => {
  let dom: JSDOM;
  let browser: BrowserWindow;
  let messages: Record<string, unknown>[];
  const load = (url: string, html: string, config = { forYou: true, following: false, explore: false }, enabled = true) => {
    dom = new JSDOM(`<body>${html}</body>`, { url, runScripts: 'outside-only', pretendToBeVisual: true });
    browser = dom.window as unknown as BrowserWindow;
    messages = [];
    browser.ReactNativeWebView = { postMessage: (value) => messages.push(JSON.parse(value)) };
    browser.eval(generateTikTokBlockingScript(config, enabled));
    return browser.document;
  };
  afterEach(() => { browser.__focusUpTikTok?.observer.disconnect(); dom.window.close(); });

  const nav = '<nav><a href="/" id="home"><span data-e2e="home-icon"></span></a><a href="/discover" id="discover"><span data-e2e="discover-icon"></span></a><a href="/inbox" id="inbox"><span data-e2e="dm-icon"></span></a><a href="/profile" id="profile"><span data-e2e="profile-icon"></span></a><a href="snssdk1233://" id="open"><span data-e2e="open-titok-icon"></span></a></nav>';

  it('hides the For You tab and app prompts, keeping messages and profile', () => {
    const document = load('https://www.tiktok.com/inbox', nav);
    expect(document.getElementById('home')?.getAttribute(hidden)).toBe('forYou');
    expect(document.getElementById('open')?.getAttribute(hidden)).toBe('appPromo');
    for (const id of ['discover', 'inbox', 'profile']) expect(document.getElementById(id)?.hasAttribute(hidden)).toBe(false);
    expect(messages).toContainEqual({ platform: 'tiktok', type: 'FILTER_APPLIED', feature: 'forYou', count: 1 });
  });

  it('hides Discover only when its filter is on', () => {
    const document = load('https://www.tiktok.com/inbox', nav, { forYou: true, following: false, explore: true });
    expect(document.getElementById('discover')?.getAttribute(hidden)).toBe('explore');
  });

  it('leaves the feed tab alone when Clean Mode is off but still removes app prompts', () => {
    const document = load('https://www.tiktok.com/inbox', nav, { forYou: true, following: false, explore: false }, false);
    expect(document.getElementById('home')?.hasAttribute(hidden)).toBe(false);
    expect(document.getElementById('open')?.getAttribute(hidden)).toBe('appPromo');
  });

  it('keeps an opened video and hides the ones queued after it', () => {
    const document = load('https://www.tiktok.com/@creator/video/7300000000000000000', '<div data-e2e="video-slide-0" id="first"><div data-e2e="video-slide-active"></div></div><div data-e2e="video-slide-1" id="next"></div>');
    expect(document.getElementById('first')?.hasAttribute(hidden)).toBe(false);
    expect(document.getElementById('next')?.getAttribute(hidden)).toBe('forYou');
  });

  it('hides the "You may like" list and app banners around an opened video', () => {
    const page = '<div data-e2e="main-video-container" id="video"></div><div data-e2e="recommend-list-tab-container" id="tab"></div><ul data-e2e="recommend-list" id="list"></ul><div data-e2e="top-banner-open" id="top"></div><div data-e2e="bottom-banner" id="bottom"></div>';
    const document = load('https://www.tiktok.com/@creator/video/7300000000000000000', page);
    expect(document.getElementById('video')?.hasAttribute(hidden)).toBe(false);
    for (const id of ['tab', 'list']) expect(document.getElementById(id)?.getAttribute(hidden)).toBe('forYou');
    for (const id of ['top', 'bottom']) expect(document.getElementById(id)?.getAttribute(hidden)).toBe('appPromo');
  });

  it('hides the "Discover more" button that opens the feed in the app', () => {
    const document = load('https://www.tiktok.com/discover', '<div class="css-6a6d03-f59ed85f--DivFloatButtonWrapper eh5m4v60" id="more">Discover more</div>');
    expect(document.getElementById('more')?.getAttribute(hidden)).toBe('appPromo');
  });

  it('presses "Not now" on full-screen app prompts', () => {
    const document = load('https://www.tiktok.com/inbox', '<button data-e2e="alt-middle-cta-cancel-btn" id="later">Not now</button>');
    const later = document.getElementById('later')!;
    const click = jest.fn();
    later.addEventListener('click', click);
    // The first pass ran during load; a re-inserted prompt is pressed on the next pass.
    const again = later.cloneNode(true) as HTMLElement; again.id = 'again'; again.addEventListener('click', click);
    document.body.appendChild(again);
    return new Promise<void>((resolve) => { setTimeout(() => { expect(click).toHaveBeenCalledTimes(1); resolve(); }, 100); });
  });
});

describe('sign-in through the TikTok app', () => {
  const link = (target: string) => `https://app-va.tiktokv.com/redirect?decode_once=1&dl=https%3A%2F%2Fwww.tiktok.com%2Flogin&redirect_url=${encodeURIComponent(target)}`;
  const confirm = 'https://inapp.tiktokv.com/unified-wallet/login-confirm?client_id=1&token=abc&state=x';

  it('knows the "Use TikTok app" link of the sign-in page', () => {
    expect(isTikTokAppSignIn(link(confirm))).toBe(true);
  });

  it('knows the form Android gets (seen with TikTok 48.3.3)', () => {
    expect(isTikTokAppSignIn(`tiktok://webview?url=${encodeURIComponent(confirm)}&hide_nav_bar=1&link_type=deeplink`)).toBe(true);
    for (const url of [
      'tiktok://webview?url=https%3A%2F%2Fexample.com%2Funified-wallet%2Flogin-confirm%3Ftoken%3Dabc',
      `tiktok://feed?url=${encodeURIComponent(confirm)}`, 'tiktok://webview', `snssdk1233://webview?url=${encodeURIComponent(confirm)}`,
    ]) expect(isTikTokAppSignIn(url)).toBe(false);
  });

  it('takes nothing else for it, so no other page can open the app', () => {
    for (const url of [
      link('snssdk1233://aweme/detail/7723695799699246354'), link('snssdk1233://feed'),
      link('https://inapp.tiktokv.com/unified-wallet/login-confirm?client_id=1'),
      link('https://inapp.tiktokv.com/other?token=abc'),
      link('https://example.com/unified-wallet/login-confirm?token=abc'),
      link('https://inapp.tiktokv.com.example.com/unified-wallet/login-confirm?token=abc'),
      link(confirm).replace('app-va.tiktokv.com', 'example.com'), link(confirm).replace('https://app', 'http://app'),
      link(confirm).replace('/redirect', '/other'), confirm, 'https://www.tiktok.com/login', '',
    ]) expect(isTikTokAppSignIn(url)).toBe(false);
  });
});

/**
 * Keeps the Home feed loading. Instagram asks for more posts when the last loaded one comes on screen, and a hidden post
 * never does, so a feed that ends with hidden posts stopped for good. Making the list taller for a moment makes
 * Instagram look again. Limited to FEED_NUDGE_LIMIT tries per touch, so a feed with nothing to show can't load forever.
 */
export const FEED_NUDGE_LIMIT = 40;
const FEED_NUDGE_MS = 800;
export const FEED_NUDGE_CSS = '[data-focusup-feed-nudge] { margin-bottom: 3000px !important; }';

export const instagramFeedLoadingScript = String.raw`
    root.stalledFeed = function() {
      if (!CONFIG.enabled || CONFIG.homeFeed || location.pathname !== '/') return null;
      var posts = document.querySelectorAll('article');
      var last = posts[posts.length - 1];
      if (!last || !last.hasAttribute(MARKER)) return null;
      for (var index = posts.length - 1; index >= 0; index--) {
        if (posts[index].hasAttribute(MARKER)) continue;
        if (posts[index].getBoundingClientRect().bottom > window.innerHeight * 2) return null;
        break;
      }
      return last.parentElement;
    };
    root.feedNudges = 0;
    root.checkFeed = function() {
      if (root.feedTimer) return;
      root.feedTimer = setTimeout(function() {
        root.feedTimer = null;
        var list = root.stalledFeed();
        if (!list) { root.feedNudges = 0; return; }
        if (document.visibilityState === 'hidden' || root.feedNudges >= ${FEED_NUDGE_LIMIT}) return;
        root.feedNudges++;
        list.setAttribute('data-focusup-feed-nudge', '');
        requestAnimationFrame(function() { requestAnimationFrame(function() { list.removeAttribute('data-focusup-feed-nudge'); }); });
        root.checkFeed();
      }, ${FEED_NUDGE_MS});
    };
    if (!root.feedListeners) {
      root.feedListeners = true;
      document.addEventListener('touchstart', function() { root.feedNudges = 0; root.checkFeed(); }, { capture: true, passive: true });
      document.addEventListener('scroll', function() { root.checkFeed(); }, { capture: true, passive: true });
    }`;

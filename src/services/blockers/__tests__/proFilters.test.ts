import { FILTER_FEATURES, proFiltersFor } from '../filterAccess';
import { getEffectiveAppConfig, isFilterAdjustable } from '../effective';
import { proFiltersTranslations } from '../../../translations/proFilters';
import { FEATURE_ACCESS } from '../../subscription/subscriptionService';
import { useAppStore } from '../../../store/appStore';
import { useSubscriptionStore } from '../../../store/subscriptionStore';
import { useRemoteBlockerConfigStore } from '../../../store/remoteBlockerConfigStore';

jest.mock('../../../config/release', () => ({ PRO_ENABLED: true }));
jest.mock('../../../store/subscriptionStore', () => ({ useSubscriptionStore: { getState: jest.fn() } }));

const setPro = (isPro: boolean) => jest.mocked(useSubscriptionStore.getState).mockReturnValue({ isPro } as ReturnType<typeof useSubscriptionStore.getState>);

/** What was free before the Pro filters launched. AGENTS.md rule 1: none of it may move behind Pro. */
const FREE = {
  instagram: ['reels', 'explore', 'recommendations', 'suggestedPosts', 'homeFeed', 'sponsoredPosts', 'stories', 'messagesOnly'],
  youtube: ['shorts', 'homeRecommendations', 'recommendations', 'explore'],
  tiktok: ['forYou', 'following', 'friends', 'explore'],
} as const;

describe('Pro filters per app', () => {
  beforeEach(() => {
    setPro(false);
    useAppStore.setState({ schedules: [], strictSession: null });
    useRemoteBlockerConfigStore.setState({ config: { schemaVersion: 1, platforms: {} } });
  });

  it('keeps every filter that was free free', () => {
    for (const app of ['instagram', 'youtube', 'tiktok'] as const) for (const key of FREE[app]) {
      expect(`${app}.${key}:${FEATURE_ACCESS[FILTER_FEATURES[app][key]!]}`).toBe(`${app}.${key}:free`);
      expect(proFiltersFor(app)).not.toContain(key);
    }
  });

  it('sells Pro filters for all three apps, most for Instagram', () => {
    expect(proFiltersFor('instagram')).toEqual(['searchPosts', 'comments', 'videoPosts', 'favoritesFeed', 'savedPosts', 'reposts', 'aiPosts']);
    expect(proFiltersFor('youtube')).toEqual(['comments', 'searchOnly', 'feedAutoplay']);
    expect(proFiltersFor('tiktok')).toEqual(['messagesOnly', 'search', 'comments']);
  });

  it('applies saved Pro filters only with Pro, and keeps them saved', () => {
    const apps = useAppStore.getState().apps;
    useAppStore.setState({ apps: { ...apps, instagram: { enabled: true, filters: { reels: true, videoPosts: true } }, youtube: { enabled: true, filters: { shorts: true, searchOnly: true } }, tiktok: { enabled: true, filters: { forYou: true, messagesOnly: true } } } });
    for (const [app, key] of [['instagram', 'videoPosts'], ['youtube', 'searchOnly'], ['tiktok', 'messagesOnly']] as const) {
      setPro(false);
      expect(getEffectiveAppConfig(app).filters[key]).toBe(false);
      expect(isFilterAdjustable(app, key, false)).toBe(false);
      setPro(true);
      expect(getEffectiveAppConfig(app).filters[key]).toBe(true);
      expect(isFilterAdjustable(app, key, true)).toBe(true);
      expect(useAppStore.getState().apps[app].filters[key]).toBe(true);
    }
  });

  it('applies Pro filters someone turned on even before the real app is blocked', () => {
    // Free filters are saved as on for everyone, so they wait until the app is added. A Pro filter is only ever on by choice.
    const apps = useAppStore.getState().apps;
    useAppStore.setState({ apps: { ...apps, instagram: { enabled: false, filters: { reels: true, explore: true, videoPosts: true, comments: false } } } });
    setPro(true);
    expect(getEffectiveAppConfig('instagram')).toMatchObject({ enabled: false, blocking: true });
    expect(getEffectiveAppConfig('instagram').filters).toEqual({ reels: true, videoPosts: true });
    setPro(false);
    expect(Object.entries(getEffectiveAppConfig('instagram').filters).filter(([, on]) => on)).toEqual([['reels', true]]);
  });

  it('has a name and a hint for every Pro filter in uz, ru and en', () => {
    for (const locale of ['uz', 'ru', 'en'] as const) for (const app of ['instagram', 'youtube', 'tiktok'] as const) for (const key of proFiltersFor(app)) {
      const text = (proFiltersTranslations[locale][app] as Record<string, { title: string; hint: string }>)[key];
      expect(`${locale}.${app}.${key}:${Boolean(text?.title && text.hint)}`).toBe(`${locale}.${app}.${key}:true`);
    }
  });

  it('a routine without its own filters never switches on a mode that replaces the page', () => {
    setPro(true);
    const apps = useAppStore.getState().apps;
    useAppStore.setState({
      apps: { ...apps, instagram: { enabled: true, filters: { reels: true, favoritesFeed: false } }, youtube: { enabled: true, filters: { shorts: true, searchOnly: false, recommendations: false } } },
      schedules: [{ id: 'all', name: 'All day', start: '00:00', end: '23:59', weekdays: [0, 1, 2, 3, 4, 5, 6], apps: ['instagram', 'youtube'], enabled: true }],
    });
    const noon = new Date(2026, 0, 5, 12);
    expect(getEffectiveAppConfig('instagram', noon).filters.favoritesFeed).toBe(false);
    expect(getEffectiveAppConfig('youtube', noon).filters).toMatchObject({ searchOnly: false, recommendations: true });
  });
});

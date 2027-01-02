import { appFeatures } from '../features';
import { featuresTranslations } from '../../../translations/features';

describe('OwnMinute features page', () => {
  it('never lists unsupported things as working', () => {
    const all = appFeatures({ widget: false }).flatMap((group) => group.items);
    const status = (key: string) => all.find((item) => item.key === key)?.status;
    for (const key of ['youtubeAds', 'snapchat', 'systemGrayscale', 'widget']) expect(status(key)).toBe('notAvailable');
    expect(appFeatures({ widget: true }).flatMap((group) => group.items).find((item) => item.key === 'widget')?.status).toBe('available');
    // Short-video feeds are always blocked.
    expect(all.filter((item) => item.alwaysOn).map((item) => item.key)).toEqual(['reels', 'shorts', 'forYou']);
  });

  it('only advertises switching accounts with native cookie support', () => {
    const status = (instagramAccounts: boolean) => appFeatures({ widget: false, instagramAccounts })
      .flatMap(group => group.items).find(item => item.key === 'accounts')?.status;
    expect(status(true)).toBe('available');
    expect(status(false)).toBe('notAvailable');
  });

  it('lists paid plans only when they can be bought', () => {
    const groups = (options: Parameters<typeof appFeatures>[0]) => appFeatures(options).map((entry) => entry.group);
    expect(groups({ widget: false })).toEqual(['instagram', 'youtube', 'tiktok', 'general']);
    expect(groups({ widget: false, pro: true })).toEqual(['instagram', 'youtube', 'tiktok', 'general', 'pro']);
    expect(groups({ widget: false, pro: true, family: true })).toEqual(['instagram', 'youtube', 'tiktok', 'general', 'pro', 'family']);
    // Nothing free moves under a paid heading.
    const free = appFeatures({ widget: false }).flatMap((entry) => entry.items);
    expect(appFeatures({ widget: false, pro: true, family: true }).slice(0, 4).flatMap((entry) => entry.items)).toEqual(free);
  });

  it('lists Reels and Shorts inside the real apps on Android only, as experimental', () => {
    const item = (android: boolean) => appFeatures({ widget: false, android }).flatMap((group) => group.items).find((entry) => entry.key === 'realAppFeeds');
    expect(item(true)?.status).toBe('experimental');
    expect(item(false)).toBeUndefined();
  });

  it('lists groups with friends only when they are switched on', () => {
    const item = (together?: boolean) => appFeatures({ widget: false, together }).flatMap((group) => group.items).find((entry) => entry.key === 'together');
    expect(item(true)?.status).toBe('available');
    expect(item(false)).toBeUndefined();
    expect(item()).toBeUndefined();
  });

  it('has text for every item in uz, ru and en', () => {
    const keys = appFeatures({ widget: true, android: true, pro: true, family: true, together: true }).flatMap((group) => group.items.map((item) => item.key));
    for (const locale of ['uz', 'ru', 'en'] as const) for (const key of keys) expect(featuresTranslations[locale].item).toHaveProperty(key);
  });
});

it('lists My reason as an available free feature', () => {
  const general = appFeatures({ widget: false }).find(({ group }) => group === 'general');
  expect(general?.items).toContainEqual({ key: 'myReason', status: 'available' });
});

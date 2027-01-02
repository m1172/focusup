import { FEATURE_ACCESS } from '../../../services/subscription/subscriptionService';
import { paywallTranslations } from '../../../translations/paywall';
import { canSellTier, paywallBenefits, paywallHeadline, paywallTiers, startingTier, type PaywallHeadline } from '../paywall';

const languages = ['uz', 'ru', 'en'] as const;

describe('paywallBenefits', () => {
  it('sells only features that are Pro today', () => {
    const pro = paywallBenefits('pro');
    expect(pro.length).toBeGreaterThan(0);
    for (const benefit of pro) expect(FEATURE_ACCESS[benefit.feature!]).toBe('pro');
  });

  it('leads with the extra filters, and names no filter count that could go stale', () => {
    expect(paywallBenefits('pro')[0]?.id).toBe('filters');
    for (const language of languages) expect(paywallTranslations[language].benefits.filters.title).not.toMatch(/\d/);
  });

  it('drops a line as soon as its feature becomes free', () => {
    const ids = paywallBenefits('pro', { ...FEATURE_ACCESS, strictMode: 'free' }).map((benefit) => benefit.id);
    expect(ids).not.toContain('hardMode');
    expect(ids).toContain('breaks');
  });

  it('never lists a free feature such as schedules or daily limits', () => {
    const features = paywallBenefits('pro').map((benefit) => benefit.feature);
    for (const [feature, access] of Object.entries(FEATURE_ACCESS)) {
      if (access === 'free') expect(features).not.toContain(feature);
    }
  });

  it('lists what Family gives', () => {
    expect(paywallBenefits('family').map((benefit) => benefit.id)).toEqual(['parentPro', 'children', 'rules', 'time', 'locked']);
  });

  it('has a title and a line for every benefit in uz, ru and en', () => {
    const ids = [...paywallBenefits('pro'), ...paywallBenefits('family')].map((benefit) => benefit.id);
    for (const language of languages) {
      const texts = paywallTranslations[language].benefits as Record<string, { title: string; body: string }>;
      for (const id of ids) {
        expect(texts[id]?.title).toBeTruthy();
        expect(texts[id]?.body).toBeTruthy();
      }
    }
  });
});

describe('paywallHeadline', () => {
  it('follows where the person came from', () => {
    expect(paywallHeadline('pro', 'distracting_apps')).toBe('distractingApps');
    expect(paywallHeadline('pro', 'strict_mode')).toBe('hardMode');
    expect(paywallHeadline('pro', 'breaks')).toBe('breaks');
    expect(paywallHeadline('pro', 'advanced_statistics')).toBe('statistics');
    expect(paywallHeadline('pro', 'extra_apps')).toBe('apps');
    expect(paywallHeadline('pro', 'youtube_comments')).toBe('comments');
    for (const app of ['instagram', 'youtube', 'tiktok']) expect(paywallHeadline('pro', `${app}_filters`)).toBe('filters');
  });

  it('falls back to the general Pro headline', () => {
    expect(paywallHeadline('pro')).toBe('pro');
    expect(paywallHeadline('pro', 'settings')).toBe('pro');
    expect(paywallHeadline('pro', 'constructor')).toBe('pro');
    expect(paywallHeadline('pro', 'anything else')).toBe('pro');
  });

  it('always shows the Family headline for Family', () => {
    expect(paywallHeadline('family')).toBe('family');
    expect(paywallHeadline('family', 'strict_mode')).toBe('family');
  });

  it('has text for every headline in uz, ru and en', () => {
    const headlines: PaywallHeadline[] = ['pro', 'distractingApps', 'hardMode', 'breaks', 'statistics', 'apps', 'comments', 'filters', 'family'];
    for (const language of languages) {
      for (const headline of headlines) expect(paywallTranslations[language].headline[headline]).toBeTruthy();
    }
  });
});

describe('what is on sale', () => {
  it('sells Pro alone while Family is hidden', () => {
    expect(paywallTiers(false)).toEqual(['pro']);
    expect(canSellTier('pro', 'free', false)).toBe(true);
    expect(canSellTier('pro', undefined, false)).toBe(true);
    expect(canSellTier('pro', 'pro', false)).toBe(true);
    expect(canSellTier('family', 'free', false)).toBe(false);
  });

  it('never sells Pro to someone whose Family plan already includes it while Family is hidden', () => {
    expect(canSellTier('pro', 'family', false)).toBe(false);
  });

  it('sells both plans and changes between them once Family is on', () => {
    expect(paywallTiers(true)).toEqual(['pro', 'family']);
    expect(canSellTier('family', 'pro', true)).toBe(true);
    expect(canSellTier('pro', 'family', true)).toBe(true);
  });
});

describe('startingTier', () => {
  it('opens on the plan the person has, or on Family when a Family button was pressed', () => {
    expect(startingTier(undefined, undefined)).toBe('pro');
    expect(startingTier(undefined, 'free')).toBe('pro');
    expect(startingTier(undefined, 'pro')).toBe('pro');
    expect(startingTier(undefined, 'family')).toBe('family');
    expect(startingTier('family', 'pro')).toBe('family');
  });
});

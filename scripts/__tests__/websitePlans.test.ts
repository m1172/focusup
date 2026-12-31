import { content, locales, PRICES } from '../../website/src/content/site';
import { FAMILY_ENABLED } from '../../src/config/release';

it('keeps hidden subscriptions out of website offers and FAQs', () => {
  if (FAMILY_ENABLED) return;
  expect(PRICES).not.toHaveProperty('family');
  for (const locale of locales) {
    const page = content[locale];
    expect(page.pricing).not.toHaveProperty('family');
    expect(JSON.stringify(page)).not.toMatch(/\bFamily\b/);
    expect(page.pricing.pro.name).toBe('Pro');
  }
});

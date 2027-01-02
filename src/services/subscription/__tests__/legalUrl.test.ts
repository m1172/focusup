import { getConfiguredLegalUrl } from '../subscriptionConfig';

test('the legal pages open in the language of the app', () => {
  expect(getConfiguredLegalUrl('https://vaqtim.pages.dev/terms/', 'ru')).toBe('https://vaqtim.pages.dev/ru/terms/');
  expect(getConfiguredLegalUrl('https://vaqtim.pages.dev/privacy', 'en')).toBe('https://vaqtim.pages.dev/en/privacy/');
  expect(getConfiguredLegalUrl('https://vaqtim.com/terms/', 'uz')).toBe('https://vaqtim.com/uz/terms/');
  // The site has no pages in the other app languages.
  expect(getConfiguredLegalUrl('https://vaqtim.pages.dev/terms/', 'de')).toBe('https://vaqtim.pages.dev/en/terms/');
});

test('an address with a language, or on another site, is used as it is', () => {
  expect(getConfiguredLegalUrl('https://vaqtim.pages.dev/en/terms/', 'ru')).toBe('https://vaqtim.pages.dev/en/terms/');
  expect(getConfiguredLegalUrl('https://example.com/terms/', 'ru')).toBe('https://example.com/terms/');
});

test('a missing or unsafe address gives no link', () => {
  expect(getConfiguredLegalUrl('', 'uz')).toBeNull();
  expect(getConfiguredLegalUrl('http://vaqtim.pages.dev/terms/', 'uz')).toBeNull();
});

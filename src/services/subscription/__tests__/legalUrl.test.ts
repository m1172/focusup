import { getConfiguredLegalUrl } from '../subscriptionConfig';

test('the legal pages open in the language of the app', () => {
  expect(getConfiguredLegalUrl('https://ownminute.app/terms/', 'ru')).toBe('https://ownminute.app/ru/terms/');
  expect(getConfiguredLegalUrl('https://ownminute.app/privacy', 'en')).toBe('https://ownminute.app/en/privacy/');
  expect(getConfiguredLegalUrl('https://ownminute.app/terms/', 'uz')).toBe('https://ownminute.app/uz/terms/');
  // The address from before the rename, still in installed builds.
  expect(getConfiguredLegalUrl('https://vaqtim.pages.dev/terms/', 'uz')).toBe('https://vaqtim.pages.dev/uz/terms/');
  // The site has no pages in the other app languages.
  expect(getConfiguredLegalUrl('https://ownminute.app/terms/', 'de')).toBe('https://ownminute.app/en/terms/');
});

test('an address with a language, or on another site, is used as it is', () => {
  expect(getConfiguredLegalUrl('https://ownminute.app/en/terms/', 'ru')).toBe('https://ownminute.app/en/terms/');
  expect(getConfiguredLegalUrl('https://example.com/terms/', 'ru')).toBe('https://example.com/terms/');
});

test('a missing or unsafe address gives no link', () => {
  expect(getConfiguredLegalUrl('', 'uz')).toBeNull();
  expect(getConfiguredLegalUrl('http://ownminute.app/terms/', 'uz')).toBeNull();
});

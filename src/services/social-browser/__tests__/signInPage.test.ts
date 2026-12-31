import { isSocialSignInPage } from '../navigation';

it.each([
  ['instagram', 'https://www.instagram.com/accounts/login/', true],
  ['instagram', 'https://www.instagram.com/', false],
  ['instagram', 'https://www.instagram.com/accounts/edit/', false],
  ['instagram', 'https://example.com/accounts/login/', false],
  ['tiktok', 'https://www.tiktok.com/login', true],
  ['tiktok', 'https://www.tiktok.com/login/phone-or-email/email', true],
  ['tiktok', 'https://www.tiktok.com/@login', false],
  ['youtube', 'https://accounts.google.com/v3/signin/identifier', true],
  ['youtube', 'https://m.youtube.com/', false],
  ['youtube', 'not a link', false],
] as const)('%s: %s is a sign-in page: %s', (platform, url, expected) => {
  expect(isSocialSignInPage(platform, url)).toBe(expected);
});

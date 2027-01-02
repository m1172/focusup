import { languageAfterRestore, languageName, serverLanguage } from '../languages';
import { formatDuration } from '../formatDuration';
import { formatDurationMs } from '../duration';

test('the server and the website only get the three languages they know', () => {
  expect((['uz', 'ru', 'en', 'de', 'zh'] as const).map(serverLanguage)).toEqual(['uz', 'ru', 'en', 'en', 'en']);
});

test('English from a backup never replaces a language that backups cannot name', () => {
  expect(languageAfterRestore('ja', 'en')).toBe('ja');
  expect(languageAfterRestore('ja', 'ru')).toBe('ru');
  expect(languageAfterRestore('uz', 'en')).toBe('en');
});

test('shows each language in its own name', () => {
  expect(languageName('de')).toBe('Deutsch');
  expect(languageName('ko')).toBe('한국어');
});

test('writes durations the way each language does', () => {
  expect([formatDuration(270, 'en'), formatDuration(270, 'uz'), formatDuration(270, 'de'), formatDuration(270, 'ja'), formatDuration(120, 'ko'), formatDuration(0, 'fr')])
    .toEqual(['4h 30m', '4 soat 30 minut', '4 Std 30 Min', '4時間 30分', '2시간', '0 min']);
  expect([formatDurationMs(0, 'en'), formatDurationMs(30_000, 'en'), formatDurationMs(30_000, 'ja'), formatDurationMs(5_400_000, 'en')]).toEqual(['0m', '<1 min', '1分未満', '1h 30m']);
});

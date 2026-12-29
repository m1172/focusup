import { getLocales } from 'expo-localization';
import { phoneLanguage } from '../phoneLanguage';

jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));
const phone = (...codes: (string | null)[]) => jest.mocked(getLocales).mockReturnValue(codes.map((languageCode) => ({ languageCode })) as ReturnType<typeof getLocales>);

describe('the language a new user starts in', () => {
  it.each(['uz', 'ru', 'en'] as const)('follows a phone set to %s', (code) => {
    phone(code, 'en');
    expect(phoneLanguage()).toBe(code);
  });

  it('is English for every other phone language', () => {
    phone('de', 'ru');
    expect(phoneLanguage()).toBe('en');
    phone('kk');
    expect(phoneLanguage()).toBe('en');
  });

  it('is English when the phone does not say', () => {
    phone(null);
    expect(phoneLanguage()).toBe('en');
    phone();
    expect(phoneLanguage()).toBe('en');
    jest.mocked(getLocales).mockImplementation(() => { throw new Error('no native module'); });
    expect(phoneLanguage()).toBe('en');
  });
});

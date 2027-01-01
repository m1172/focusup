import { getLocales } from 'expo-localization';
import { LANGUAGES } from '../languages';
import { phoneLanguage } from '../phoneLanguage';

jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));
const phone = (...codes: (string | null)[]) => jest.mocked(getLocales).mockReturnValue(codes.map((languageCode) => ({ languageCode })) as ReturnType<typeof getLocales>);

describe('the language a new user starts in', () => {
  it.each(LANGUAGES.map((language) => language.id))('follows a phone set to %s', (code) => {
    phone(code, 'en');
    expect(phoneLanguage()).toBe(code);
  });

  it('knows the former code of Indonesian on older Android phones', () => {
    phone('in');
    expect(phoneLanguage()).toBe('id');
  });

  it('is English for every other phone language', () => {
    phone('it', 'ru');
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

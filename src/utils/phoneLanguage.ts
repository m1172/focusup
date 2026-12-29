import { getLocales } from 'expo-localization';
import type { Locale } from '../types/app';

const supported: readonly Locale[] = ['uz', 'ru', 'en'];

/** The language a new user starts in: the phone's own language when Vaqtim has it, English otherwise. */
export function phoneLanguage(): Locale {
  try {
    const code = getLocales()[0]?.languageCode;
    return supported.find((language) => language === code) ?? 'en';
  } catch { return 'en'; }
}

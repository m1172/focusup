import { getLocales } from 'expo-localization';
import type { Locale } from '../types/app';
import { LANGUAGES } from './languages';

/** The language a new user starts in: the phone's own language when OwnMinute has it, English otherwise. */
export function phoneLanguage(): Locale {
  try {
    const code = getLocales()[0]?.languageCode;
    // Older Android versions still report Indonesian by its former code.
    const current = code === 'in' ? 'id' : code;
    return LANGUAGES.find((language) => language.id === current)?.id ?? 'en';
  } catch { return 'en'; }
}

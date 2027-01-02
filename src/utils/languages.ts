import type { Locale, ServerLocale } from '../types/app';

/** Every app language in its own name, with the English name for people who can't read the current one. */
export const LANGUAGES: readonly { id: Locale; label: string; english: string }[] = [
  { id: 'uz', label: 'O‘zbekcha', english: 'Uzbek' },
  { id: 'ru', label: 'Русский', english: 'Russian' },
  { id: 'en', label: 'English', english: 'English' },
  { id: 'es', label: 'Español', english: 'Spanish' },
  { id: 'fr', label: 'Français', english: 'French' },
  { id: 'de', label: 'Deutsch', english: 'German' },
  { id: 'pt', label: 'Português', english: 'Portuguese' },
  { id: 'tr', label: 'Türkçe', english: 'Turkish' },
  { id: 'id', label: 'Bahasa Indonesia', english: 'Indonesian' },
  { id: 'hi', label: 'हिन्दी', english: 'Hindi' },
  { id: 'bn', label: 'বাংলা', english: 'Bengali' },
  { id: 'zh', label: '简体中文', english: 'Chinese (Simplified)' },
  { id: 'ja', label: '日本語', english: 'Japanese' },
  { id: 'ko', label: '한국어', english: 'Korean' },
];

export function languageName(locale: Locale): string {
  return LANGUAGES.find((language) => language.id === locale)?.label ?? locale.toUpperCase();
}

const isServerLocale = (locale: Locale): locale is ServerLocale => locale === 'uz' || locale === 'ru' || locale === 'en';

/** What the server, the cloud backup and the website get: they only know Uzbek, Russian and English. */
export function serverLanguage(locale: Locale): ServerLocale {
  return isServerLocale(locale) ? locale : 'en';
}

/**
 * The app language after a cloud backup is restored. The backup says English for every language the server doesn't
 * know, so English from a backup never replaces one of those languages on this phone.
 */
export function languageAfterRestore(current: Locale, backup: ServerLocale): Locale {
  return backup === 'en' && !isServerLocale(current) ? current : backup;
}

/** Manrope, the app's font, has no letters for these scripts. They use the phone's own font, which has real bold ones. */
export function usesPhoneFont(locale: string): boolean {
  return ['hi', 'bn', 'zh', 'ja', 'ko'].includes(locale);
}

import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { resources } from './translations';
import { phoneLanguage } from './utils/phoneLanguage';

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  // The saved language replaces this as soon as the settings are loaded.
  lng: phoneLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  compatibilityJSON: 'v4',
});

export default i18n;

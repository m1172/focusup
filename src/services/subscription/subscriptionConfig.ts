import { Platform } from 'react-native';
import type { Locale } from '../../types/app';
import { serverLanguage } from '../../utils/languages';

export const PRO_ENTITLEMENT_ID = 'pro';
export const DEFAULT_OFFERING_ID = 'default';
// vaqtim.pages.dev is the site's address from before the rename. It stays online for installed builds.
const SITE_HOSTS = ['ownminute.app', 'www.ownminute.app', 'vaqtim.pages.dev'];
export const SUBSCRIPTION_TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? '';
export const SUBSCRIPTION_PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? '';

export function getRevenueCatApiKey(platform: string = Platform.OS): string | undefined {
  if (platform === 'ios') return process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
  if (platform === 'android') return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;
  return undefined;
}

export function getRevenueCatConfigurationError(platform: string = Platform.OS): string | null {
  if (platform !== 'ios' && platform !== 'android') return null;
  if (!getRevenueCatApiKey(platform)) {
    return `RevenueCat ${platform === 'ios' ? 'iOS' : 'Android'} public SDK key is not configured.`;
  }
  return null;
}

export function hasRevenueCatPublicKey(platform: string = Platform.OS): boolean {
  return Boolean(getRevenueCatApiKey(platform));
}

/**
 * The configured Terms or Privacy address, or null when it is missing or not https. OwnMinute's site has these pages
 * in Uzbek, Russian and English, but its short links (/terms/, /privacy/) always open Uzbek, so the language is added
 * here; every other app language opens the English page.
 */
export function getConfiguredLegalUrl(value: string, language: Locale): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    const page = /^\/(terms|privacy)\/?$/.exec(url.pathname)?.[1];
    return page && SITE_HOSTS.includes(url.hostname) ? `${url.origin}/${serverLanguage(language)}/${page}/` : url.toString();
  } catch { return null; }
}

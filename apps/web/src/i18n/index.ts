import { create } from 'zustand';
import { en } from './en';
import { ar } from './ar';

export type Locale = 'en' | 'ar';
export const LOCALE_COOKIE = 'locale';

const translations = { en, ar };

export function isRtl(locale: Locale): boolean {
  return locale === 'ar';
}

function writeLocaleCookie(locale: Locale) {
  if (typeof document === 'undefined') return;
  // 1 year; readable by the server layout to set <html lang/dir> on first paint.
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

function applyDocumentDir(locale: Locale) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.dir = isRtl(locale) ? 'rtl' : 'ltr';
}

interface I18nState {
  locale: Locale;
  t: typeof en;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
}

export const useI18n = create<I18nState>((set, get) => ({
  locale: 'en',
  t: en,
  setLocale: (locale) => {
    set({ locale, t: translations[locale] });
    writeLocaleCookie(locale);
    applyDocumentDir(locale);
  },
  toggleLocale: () => get().setLocale(get().locale === 'en' ? 'ar' : 'en'),
}));

/**
 * Seed the store from a server-provided locale. Called synchronously by the
 * I18nProvider during the initial render so that SSR and the client's first
 * render agree on the locale (no hydration mismatch, no content flash).
 */
export function seedLocale(locale: Locale) {
  if (useI18n.getState().locale !== locale) {
    useI18n.setState({ locale, t: translations[locale] });
  }
}

import { create } from 'zustand';
import { en } from './en';
import { ar } from './ar';

export type Locale = 'en' | 'ar';
const translations = { en, ar };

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
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  },
  toggleLocale: () => {
    const next = get().locale === 'en' ? 'ar' : 'en';
    get().setLocale(next);
  },
}));

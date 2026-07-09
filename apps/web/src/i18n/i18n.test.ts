import { describe, it, expect, beforeEach } from 'vitest';
import { useI18n, seedLocale, isRtl } from './index';
import { en } from './en';
import { ar } from './ar';

function keyPaths(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    keyPaths(v, prefix ? `${prefix}.${k}` : k)
  );
}

describe('translation dictionaries', () => {
  it('en and ar have identical key structures', () => {
    expect(keyPaths(ar).sort()).toEqual(keyPaths(en).sort());
  });
});

describe('isRtl', () => {
  it('is true only for ar', () => {
    expect(isRtl('ar')).toBe(true);
    expect(isRtl('en')).toBe(false);
  });
});

describe('useI18n store', () => {
  beforeEach(() => {
    useI18n.setState({ locale: 'en', t: en });
  });

  it('toggles between en and ar and swaps the dictionary', () => {
    useI18n.getState().toggleLocale();
    expect(useI18n.getState().locale).toBe('ar');
    expect(useI18n.getState().t).toBe(ar);
    useI18n.getState().toggleLocale();
    expect(useI18n.getState().locale).toBe('en');
    expect(useI18n.getState().t).toBe(en);
  });

  it('seedLocale sets the locale and matching dictionary', () => {
    seedLocale('ar');
    expect(useI18n.getState().locale).toBe('ar');
    expect(useI18n.getState().t).toBe(ar);
  });

  it('setLocale updates document dir/lang', () => {
    useI18n.getState().setLocale('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    useI18n.getState().setLocale('en');
    expect(document.documentElement.dir).toBe('ltr');
  });
});

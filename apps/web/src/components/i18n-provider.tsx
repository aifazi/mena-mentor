'use client';

import { useRef } from 'react';
import { seedLocale, type Locale } from '@/i18n';

/**
 * Seeds the i18n store with the locale resolved on the server (from the
 * `locale` cookie) before children render, so SSR and client hydration
 * produce identical markup. See i18n/index.ts and app/layout.tsx.
 */
export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const seeded = useRef(false);
  if (!seeded.current) {
    seedLocale(initialLocale);
    seeded.current = true;
  }
  return <>{children}</>;
}

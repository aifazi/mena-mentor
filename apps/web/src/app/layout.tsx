import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { IBM_Plex_Sans, Space_Grotesk, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { LOCALE_COOKIE, type Locale } from '@/i18n';

const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
  display: 'swap',
});
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});
const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'MENA MENTOR',
  description:
    'End-to-end business formation, compliance management, and consultancy services in the MENA region',
  keywords: [
    'MENA business setup',
    'company formation',
    'UAE business',
    'Dubai business',
    'free zone',
    'mainland company',
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const locale: Locale = cookieStore.get(LOCALE_COOKIE)?.value === 'ar' ? 'ar' : 'en';
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <html lang={locale} dir={dir}>
      <body
        className={`${plexSans.variable} ${spaceGrotesk.variable} ${plexMono.variable} font-sans`}
        suppressHydrationWarning
      >
        <Providers initialLocale={locale}>
          <Navbar />
          <main className="min-h-screen">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}

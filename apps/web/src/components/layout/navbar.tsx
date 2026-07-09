'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/stores/auth-store';
import { useI18n } from '@/i18n';
import { NotificationDropdown } from '@/components/notifications/notification-dropdown';

const navLinkKeys = [
  { href: '/services', key: 'services' as const },
  { href: '/about', key: 'about' as const },
  { href: '/blog', key: 'blog' as const },
  { href: '/contact', key: 'contact' as const },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const { isAuthenticated, user } = useAuth();
  const { t, locale, toggleLocale } = useI18n();
  const navLinks = navLinkKeys.map((l) => ({ href: l.href, label: t.nav[l.key] }));

  const DASHBOARD_PREFIXES = [
    '/dashboard',
    '/admin',
    '/consultant',
    '/requests',
    '/documents',
    '/invoices',
    '/esign',
    '/appointments',
    '/notifications',
    '/settings',
    '/reports',
    '/tasks',
    '/admin-portal',
    '/portal',
    '/user',
    '/profile',
  ];
  const isDashboard = DASHBOARD_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (isDashboard) return null;

  return (
    <header
      className={cn(
        'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
        scrolled ? 'bg-background/80 backdrop-blur-xl border-b border-border/50' : 'bg-transparent'
      )}
    >
      <nav className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="corner-cut w-8 h-8 bg-primary flex items-center justify-center">
            <svg className="w-4 h-4 text-primary-foreground" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2 L21 12 L12 22 L3 12 Z"
                stroke="currentColor"
                strokeWidth="1.4"
                fill="none"
              />
              <path d="M12 6.5 L17 12 L12 17.5 L7 12 Z" fill="currentColor" />
            </svg>
          </div>
          <span className="font-display font-semibold text-lg tracking-tight">
            MENA <span className="text-primary">MENTOR</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-200"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-2">
          {/* Language toggle */}
          <button
            onClick={toggleLocale}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1.5 rounded-lg border border-border/50"
            aria-label={t.nav.toggleLanguage}
          >
            {locale === 'en' ? 'AR' : 'EN'}
          </button>

          {/* Notifications (authenticated only) */}
          {isAuthenticated && <NotificationDropdown />}

          {/* Auth buttons or user menu */}
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors px-3 py-2"
            >
              {t.nav.dashboard}
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-200 px-3 py-2"
              >
                {t.nav.signIn}
              </Link>
              <Link
                href="/wizard"
                className="corner-cut relative text-sm bg-primary text-primary-foreground px-5 py-2 hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
              >
                {t.nav.getStarted}
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2.5 -me-2.5 sm:p-3 sm:-me-3 text-muted-foreground active:scale-95 transition-transform"
          aria-label={t.nav.toggleMenu}
        >
          <svg
            className="w-5 sm:w-6 h-5 sm:h-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            {mobileOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
            )}
          </svg>
        </button>
      </nav>

      <div
        className={cn(
          'md:hidden overflow-hidden transition-all duration-300',
          mobileOpen ? 'max-h-96' : 'max-h-0'
        )}
      >
        <div className="px-4 sm:px-6 py-5 space-y-1 bg-background/95 backdrop-blur-xl border-b border-border/50">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block py-3 text-sm text-muted-foreground hover:text-foreground transition-colors active:scale-[0.97]"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 flex items-center gap-3 border-t border-border/50 mt-2 pt-4">
            <button
              onClick={() => {
                toggleLocale();
                setMobileOpen(false);
              }}
              className="text-xs text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg border border-border/50"
              aria-label={t.nav.toggleLanguage}
            >
              {locale === 'en' ? 'AR' : 'EN'}
            </button>
            {isAuthenticated && <NotificationDropdown />}
          </div>
          <div className="pt-4 flex flex-col gap-3">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="text-sm text-center py-3 text-muted-foreground hover:text-foreground transition-colors"
              >
                {t.nav.dashboard}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-sm text-center py-3 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {t.nav.signIn}
                </Link>
                <Link
                  href="/wizard"
                  onClick={() => setMobileOpen(false)}
                  className="corner-cut relative text-sm text-center bg-primary text-primary-foreground py-3 hover:bg-primary/90 transition-all glow-button"
                >
                  {t.nav.getStarted}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

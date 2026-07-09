'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

const serviceLinks = [
  { href: '/services/company-formation', label: 'Company Formation' },
  { href: '/services/visa-services', label: 'Visa Services' },
  { href: '/services/pro-services', label: 'PRO Services' },
  { href: '/services/compliance', label: 'Compliance' },
];

export function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState('');
  const pathname = usePathname();
  const { t } = useI18n();

  const companyLinks = [
    { href: '/about', label: t.nav.about },
    { href: '/blog', label: t.nav.blog },
    { href: '/contact', label: t.nav.contact },
  ];
  const legalLinks = [
    { href: '/privacy', label: t.footer.privacy },
    { href: '/terms', label: t.footer.terms },
  ];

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

  if (isDashboard) return null;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubscribed(false);
    try {
      await api.post('/newsletter/subscribe', { email, full_name: '' });
      setSubscribed(true);
      setEmail('');
    } catch (err: any) {
      setError(
        err?.response?.data?.detail || err?.message || 'Subscription failed. Please try again.'
      );
    }
  };

  return (
    <footer className="border-t border-border/50 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 sm:gap-10 mb-10 sm:mb-12">
          <div className="col-span-2 md:col-span-1">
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
            <p className="text-sm text-muted-foreground mt-3 leading-relaxed max-w-xs">
              {t.footer.tagline}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-4">{t.footer.services}</h3>
            <ul className="space-y-3 sm:space-y-2.5">
              {serviceLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-200"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-4">{t.footer.company}</h3>
            <ul className="space-y-3 sm:space-y-2.5">
              {companyLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-200"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-4">{t.footer.legal}</h3>
            <ul className="space-y-3 sm:space-y-2.5">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-200"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 md:col-span-1">
            <h3 className="text-sm font-semibold mb-4">{t.footer.newsletter}</h3>
            <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
              {t.footer.newsletterDesc}
            </p>
            <form onSubmit={handleSubscribe} className="flex flex-row gap-2">
              <input
                type="email"
                placeholder={t.footer.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="flex h-10 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                {t.footer.subscribe}
              </button>
            </form>
            {subscribed && <p className="text-sm text-green-500 mt-2">{t.footer.subscribed}</p>}
            {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
          </div>
        </div>

        <div className="pt-6 sm:pt-8 border-t border-border/50 flex flex-col md:flex-row justify-between items-center gap-4 text-center sm:text-start">
          <p className="text-xs sm:text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} MENA MENTOR. {t.footer.rights}
          </p>
          <div className="flex items-center gap-5 sm:gap-6">
            {['LinkedIn', 'Twitter', 'GitHub'].map((social) => (
              <a
                key={social}
                href="#"
                className="text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors duration-200"
              >
                {social}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

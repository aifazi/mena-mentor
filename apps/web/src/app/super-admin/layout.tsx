'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/i18n';

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const ts = t.superAdmin;
  const pathname = usePathname();

  const tabs = [
    { href: '/super-admin', label: ts.nav.dashboard },
    { href: '/super-admin/organizations', label: ts.nav.organizations },
    { href: '/super-admin/custom-fields', label: 'Custom Fields' },
    { href: '/super-admin/pipeline-stages', label: 'Pipeline Stages' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <h1 className="text-lg font-bold">{ts.title}</h1>
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                className={`px-4 py-2 rounded-lg text-sm transition-colors ${
                  pathname === tab.href || (tab.href !== '/super-admin' && pathname.startsWith(tab.href))
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

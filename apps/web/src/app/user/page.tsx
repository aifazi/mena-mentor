'use client';

import { useAuth } from '@/stores/auth-store';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useI18n } from '@/i18n';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.07 } },
};

const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

const LINK_META = [
  { href: '/user/profile', icon: '👤', bg: 'rgba(212,168,83,0.12)' },
  { href: '/user/settings', icon: '⚙️', bg: 'rgba(2,132,199,0.1)' },
  { href: '/user/notifications', icon: '🔔', bg: 'rgba(15,157,88,0.1)' },
  { href: '/portal/appointments', icon: '📅', bg: 'rgba(124,58,237,0.1)' },
];

export default function UserPortalDashboard() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const tu = t.userPortal;
  const today = new Date().toLocaleDateString(locale === 'ar' ? 'ar-AE' : 'en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const LINKS = LINK_META.map((l, i) => ({ ...l, ...tu.dashboard.links[i] }));

  return (
    <motion.div
      className="p-6 lg:p-10 max-w-5xl mx-auto"
      variants={container}
      initial="hidden"
      animate="show"
    >
      <motion.div variants={item} className="mb-10">
        <p className="text-[11px] font-semibold tracking-[3px] text-primary uppercase mb-1.5">
          {tu.welcome}
        </p>
        <h1 className="text-3xl font-bold tracking-tight">{user?.full_name || 'User'}</h1>
        <p className="text-sm text-muted-foreground mt-1.5">{today}</p>
      </motion.div>

      <motion.div variants={item} className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {LINKS.map((l) => (
          <motion.div
            key={l.href}
            whileHover={{ y: -3 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <Link href={l.href} className="portal-card flex items-center gap-4 p-6 group block">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-lg shrink-0"
                style={{ background: l.bg }}
              >
                {l.icon}
              </div>
              <div>
                <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                  {l.title}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">{l.desc}</p>
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>

      <motion.div variants={item} className="portal-card p-6">
        <h3 className="text-[11px] font-semibold tracking-[1.5px] text-muted-foreground uppercase mb-4">
          {tu.dashboard.accountInfo}
        </h3>
        <div className="space-y-1">
          <div className="flex items-center justify-between py-2.5 border-b border-border/60">
            <span className="text-sm text-muted-foreground">{tu.dashboard.email}</span>
            <span className="text-sm font-medium text-foreground">{user?.email}</span>
          </div>
          <div className="flex items-center justify-between py-2.5 border-b border-border/60">
            <span className="text-sm text-muted-foreground">{tu.dashboard.role}</span>
            <span className="text-sm font-medium text-foreground capitalize">
              {user?.role?.replace('_', ' ')}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-sm text-muted-foreground">{tu.dashboard.phone}</span>
            <span className="text-sm font-medium text-foreground">
              {user?.phone || tu.dashboard.notSet}
            </span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

'use client';

import { useAuth } from '@/stores/auth-store';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/i18n';

const ROLE_META: Record<string, { color: string; bg: string; border: string; label: string }> = {
  admin: {
    color: '#00ff88',
    bg: 'rgba(0,255,136,0.1)',
    border: 'rgba(0,255,136,0.3)',
    label: 'Admin',
  },
  super_admin: {
    color: '#ffd700',
    bg: 'rgba(255,215,0,0.1)',
    border: 'rgba(255,215,0,0.3)',
    label: 'Super Admin',
  },
  consultant: {
    color: '#00d4ff',
    bg: 'rgba(0,212,255,0.1)',
    border: 'rgba(0,212,255,0.3)',
    label: 'Consultant',
  },
  customer: {
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.1)',
    border: 'rgba(245,158,11,0.3)',
    label: 'Customer',
  },
  user: {
    color: '#8b8b8b',
    bg: 'rgba(139,139,139,0.1)',
    border: 'rgba(139,139,139,0.3)',
    label: 'User',
  },
};

export default function UserProfilePage() {
  const { user } = useAuth();
  const router = useRouter();
  const { t } = useI18n();
  const tp = t.userPortal.profile;
  const role = user?.role?.toLowerCase() ?? 'user';
  const meta = ROLE_META[role] || ROLE_META.user;
  const initials = user?.full_name
    ? user.full_name
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '??';

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          {t.userPortal.account}
        </p>
        <h1 className="text-2xl font-bold">{tp.title}</h1>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="h-24 bg-gradient-to-br from-primary/20 to-primary/5" />
        <div className="px-6 pb-6 -mt-8">
          <div
            className="w-16 h-16 rounded-xl flex items-center justify-center text-xl font-bold font-mono border-4 border-card mb-4"
            style={{ background: meta.bg, border: `4px solid ${meta.border}`, color: meta.color }}
          >
            {initials}
          </div>
          <h2 className="text-xl font-bold">{user?.full_name}</h2>
          <p className="text-sm text-muted-foreground">{user?.email}</p>
          <div
            className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full text-xs font-medium"
            style={{ background: meta.bg, border: `1px solid ${meta.border}`, color: meta.color }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: meta.color }} />
            {meta.label}
          </div>

          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-border/50">
              <span className="text-sm text-muted-foreground">{tp.phone}</span>
              <span className="text-sm font-medium">{user?.phone || tp.notSet}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-border/50">
              <span className="text-sm text-muted-foreground">{tp.role}</span>
              <span className="text-sm font-medium capitalize">{role.replace('_', ' ')}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-muted-foreground">{tp.userId}</span>
              <span className="text-sm font-mono text-muted-foreground">
                {user?.id?.slice(0, 8)}...
              </span>
            </div>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => router.push('/profile')}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {tp.editProfile}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

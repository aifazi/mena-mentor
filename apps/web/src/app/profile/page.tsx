'use client';

import { useState } from 'react';
import { useAuth } from '@/stores/auth-store';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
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
  senior_consultant: {
    color: '#a78bfa',
    bg: 'rgba(167,139,250,0.1)',
    border: 'rgba(167,139,250,0.3)',
    label: 'Senior Consultant',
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

const PORTAL_ROUTES: Record<string, string> = {
  admin: '/admin-portal',
  super_admin: '/admin-portal',
  consultant: '/portal',
  senior_consultant: '/portal',
  customer: '/portal',
  user: '/user',
};

export default function ProfilePage() {
  const { user } = useAuth();
  const router = useRouter();
  const { t } = useI18n();
  const tp = t.profilePage;
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
  });
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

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

  const updateProfile = useMutation({
    mutationFn: (data: typeof form) => api.put('/auth/me', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth-me'] });
      setEditing(false);
      setSuccess(tp.updateSuccess);
      setTimeout(() => setSuccess(''), 3000);
    },
    onError: (err: any) => {
      setError(err.response?.data?.detail || tp.updateFailed);
    },
  });

  const handleSave = () => {
    setError('');
    setSuccess('');
    updateProfile.mutate(form);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto p-6 lg:p-8">
        {/* Back link */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          {tp.back}
        </button>

        {/* Profile Card */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {/* Header */}
          <div className="relative h-32 bg-gradient-to-br from-primary/20 to-primary/5">
            <div className="absolute -bottom-10 left-6">
              <div
                className="w-20 h-20 rounded-xl flex items-center justify-center text-2xl font-bold font-mono border-4 border-card"
                style={{
                  background: meta.bg,
                  border: `4px solid ${meta.border}`,
                  color: meta.color,
                }}
              >
                {initials}
              </div>
            </div>
          </div>

          <div className="pt-14 px-6 pb-6">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h1 className="text-xl font-bold">{user?.full_name}</h1>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                <div
                  className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full text-xs font-medium"
                  style={{
                    background: meta.bg,
                    border: `1px solid ${meta.border}`,
                    color: meta.color,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ background: meta.color, boxShadow: `0 0 6px ${meta.color}` }}
                  />
                  {meta.label}
                </div>
              </div>
              <button
                onClick={() => {
                  setEditing(!editing);
                  setForm({ full_name: user?.full_name || '', phone: user?.phone || '' });
                }}
                className="text-xs text-primary hover:text-primary/80 font-medium px-3 py-1.5 rounded-lg border border-primary/30 hover:bg-primary/10 transition-colors"
              >
                {editing ? tp.cancel : tp.editProfile}
              </button>
            </div>

            {success && (
              <div className="mb-4 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
                {success}
              </div>
            )}
            {error && (
              <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {editing ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tp.fullName}</label>
                  <input
                    type="text"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tp.phone}</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t border-border">
                  <button
                    onClick={() => setEditing(false)}
                    className="px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-muted transition-colors"
                  >
                    {tp.cancel}
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={updateProfile.isPending}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {updateProfile.isPending ? tp.saving : tp.save}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between py-3 border-b border-border/50">
                  <span className="text-sm text-muted-foreground">{tp.fullName}</span>
                  <span className="text-sm font-medium">{user?.full_name}</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-border/50">
                  <span className="text-sm text-muted-foreground">{tp.email}</span>
                  <span className="text-sm font-medium">{user?.email}</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-border/50">
                  <span className="text-sm text-muted-foreground">{tp.phone}</span>
                  <span className="text-sm font-medium">{user?.phone || tp.notSet}</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-border/50">
                  <span className="text-sm text-muted-foreground">{tp.role}</span>
                  <span className="text-sm font-medium capitalize">
                    {user?.role?.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-sm text-muted-foreground">{tp.userId}</span>
                  <span className="text-sm font-mono text-muted-foreground">
                    {user?.id?.slice(0, 8)}...
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Portal Access */}
        <div className="mt-6 rounded-xl border border-border bg-card p-6">
          <h3 className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase mb-4">
            {tp.portalAccess}
          </h3>
          <p className="text-sm text-muted-foreground mb-4">{tp.portalAccessDesc}</p>
          <div className="flex items-center gap-3">
            <span className="text-sm">{tp.currentPortal}</span>
            <a
              href={PORTAL_ROUTES[role] || '/user'}
              className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              {PORTAL_ROUTES[role] || '/user'} →
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

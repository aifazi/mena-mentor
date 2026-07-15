'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { AuthShell } from '@/components/layout/auth-shell';
import { useI18n } from '@/i18n';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { t } = useI18n();
  const tr = t.auth.reset;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError(tr.tooShort);
      return;
    }
    if (password !== confirmPassword) {
      setError(tr.passwordMismatch);
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthShell title={tr.invalidTitle} subtitle={tr.invalidSubtitle}>
        <div className="text-center">
          <Link href="/forgot-password" className="text-sm text-primary hover:underline">
            {tr.requestNew}
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (success) {
    return (
      <AuthShell title={tr.title} subtitle={tr.success}>
        <div className="text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>
          <Link href="/login" className="inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
            {tr.signIn}
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={tr.title} subtitle={tr.subtitle}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-destructive">
            {error}
          </div>
        )}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">{tr.newPassword}</label>
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
            placeholder={tr.minChars}
            autoComplete="new-password"
            minLength={8}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">{tr.confirmPassword}</label>
          <input
            required
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
            placeholder={tr.confirmPassword}
            autoComplete="new-password"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary text-primary-foreground py-3 rounded-full text-sm font-medium hover:bg-primary/90 transition-all active:scale-[0.97] glow-button disabled:opacity-50"
        >
          {loading ? tr.submitting : tr.submit}
        </button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}

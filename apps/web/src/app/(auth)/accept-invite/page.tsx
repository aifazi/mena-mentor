'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { AuthShell } from '@/components/layout/auth-shell';
import { useI18n } from '@/i18n';

function AcceptInviteForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const email = searchParams.get('email') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { t } = useI18n();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/accept-invite', { token, email, password });
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to activate account.');
    } finally {
      setLoading(false);
    }
  };

  if (!token || !email) {
    return (
      <AuthShell title="Invalid Invite" subtitle="This invite link is invalid or missing required parameters.">
        <div className="text-center">
          <Link href="/login" className="text-sm text-primary hover:underline">Go to sign in</Link>
        </div>
      </AuthShell>
    );
  }

  if (success) {
    return (
      <AuthShell title="Account Activated" subtitle="Your account has been activated successfully.">
        <div className="text-center space-y-4">
          <Link href="/login" className="inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
            Sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set your password" subtitle={`Activate your account for ${email}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-destructive">
            {error}
          </div>
        )}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Password</label>
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
            placeholder="Min. 8 characters"
            autoComplete="new-password"
            minLength={8}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Confirm Password</label>
          <input
            required
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
            placeholder="Repeat your password"
            autoComplete="new-password"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary text-primary-foreground py-3 rounded-full text-sm font-medium hover:bg-primary/90 transition-all active:scale-[0.97] glow-button disabled:opacity-50"
        >
          {loading ? 'Activating...' : 'Activate Account'}
        </button>
      </form>
    </AuthShell>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={null}>
      <AcceptInviteForm />
    </Suspense>
  );
}

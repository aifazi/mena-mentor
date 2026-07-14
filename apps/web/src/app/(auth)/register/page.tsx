'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/stores/auth-store';
import { AuthShell } from '@/components/layout/auth-shell';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';

function PasswordStrength({ password }: { password: string }) {
  const score = useMemo(() => {
    let s = 0;
    if (password.length >= 8) s += 1;
    if (password.length >= 12) s += 1;
    if (/[A-Z]/.test(password)) s += 1;
    if (/[a-z]/.test(password)) s += 1;
    if (/[0-9]/.test(password)) s += 1;
    if (/[^A-Za-z0-9]/.test(password)) s += 1;
    return s;
  }, [password]);

  if (!password) return null;
  const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
  const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500', 'bg-primary'];
  const pct = (score / 6) * 100;

  return (
    <div className="mt-2">
      <div className="h-1.5 rounded-full bg-border overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300',
            colors[Math.min(score, 5) - 1] || 'bg-border'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-2xs text-muted-foreground mt-1">
        {score <= 2
          ? labels[0]
          : score <= 3
            ? labels[1]
            : score <= 4
              ? labels[2]
              : score <= 5
                ? labels[3]
                : labels[4]}
      </p>
    </div>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const register = useAuth((s) => s.register);
  const user = useAuth((s) => s.user);
  const { t } = useI18n();
  const tr = t.auth.register;
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    organization_name: '',
    password: '',
    confirm: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Passwords do not match. Please check both fields.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      await register({
        email: form.email,
        password: form.password,
        full_name: form.full_name,
        phone: form.phone || undefined,
        organization_name: form.organization_name,
      });
      const slug = useAuth.getState().user?.organization_slug;
      const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'saas.aifazi.net';
      if (
        slug &&
        rootDomain &&
        typeof window !== 'undefined' &&
        window.location.hostname !== 'localhost'
      ) {
        window.location.href = `https://${slug}.${rootDomain}/admin-portal`;
      } else {
        router.push('/');
      }
    } catch (err: any) {
      const msg = err.response?.data?.detail;
      if (msg) setError(msg);
      else if (err.response?.status === 409)
        setError('An account with this email already exists. Please sign in instead.');
      else setError('Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={tr.title} subtitle={tr.subtitle}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-destructive">
            {error}
          </div>
        )}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">{tr.fullName}</label>
          <input
            required
            value={form.full_name}
            onChange={update('full_name')}
            className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
            placeholder="Your full name"
            autoComplete="name"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">{tr.email}</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={update('email')}
              className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">{tr.phone}</label>
            <input
              value={form.phone}
              onChange={update('phone')}
              className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
              placeholder="+971 5X XXX XXXX"
              autoComplete="tel"
            />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">
              {tr.organizationName || 'Organization Name'}
            </label>
            <input
              required
              value={form.organization_name}
              onChange={update('organization_name')}
              className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
              placeholder="Your company name"
              autoComplete="organization"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">{tr.password}</label>
            <div className="relative">
              <input
                required
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={update('password')}
                className="w-full h-11 px-4 pr-11 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
                placeholder="Min. 8 characters"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? t.auth.login.hidePassword : t.auth.login.showPassword}
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d={
                      showPassword
                        ? 'M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88'
                        : 'M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178zM15 12a3 3 0 11-6 0 3 3 0 016 0z'
                    }
                  />
                </svg>
              </button>
            </div>
            <PasswordStrength password={form.password} />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">
              {tr.confirmPassword}
            </label>
            <div className="relative">
              <input
                required
                type={showConfirm ? 'text' : 'password'}
                value={form.confirm}
                onChange={update('confirm')}
                className={cn(
                  'w-full h-11 px-4 pr-11 rounded-xl bg-background border text-sm focus:outline-none transition-colors',
                  form.confirm && form.password !== form.confirm
                    ? 'border-destructive/50 focus:border-destructive'
                    : 'border-border focus:border-primary/50'
                )}
                placeholder="Re-enter password"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showConfirm ? t.auth.login.hidePassword : t.auth.login.showPassword}
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d={
                      showConfirm
                        ? 'M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88'
                        : 'M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178zM15 12a3 3 0 11-6 0 3 3 0 016 0z'
                    }
                  />
                </svg>
              </button>
            </div>
            {form.confirm && form.password !== form.confirm && (
              <p className="text-2xs text-destructive mt-1">{tr.passwordsNoMatch}</p>
            )}
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary text-primary-foreground py-3 rounded-full text-sm font-medium hover:bg-primary/90 transition-all active:scale-[0.97] glow-button disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading && (
            <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
          )}
          {loading ? tr.submitting : tr.submit}
        </button>
        <p className="text-xs text-center text-muted-foreground">
          {tr.haveAccount}{' '}
          <Link href="/login" className="text-primary hover:underline">
            {tr.signIn}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

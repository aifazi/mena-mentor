'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/stores/auth-store';
import { AuthShell } from '@/components/layout/auth-shell';
import { api, setAuthToken } from '@/lib/api';
import { setSessionRole } from '@/lib/session';
import { primaryRole } from '@/lib/roles';
import { useI18n } from '@/i18n';

const PORTAL_ROUTES: Record<string, string> = {
  admin: '/admin-portal',
  super_admin: '/admin-portal',
  consultant: '/portal',
  senior_consultant: '/portal',
  customer: '/portal',
  user: '/user',
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const tl = t.auth.login;

  const destinationFor = (role: string) => {
    const redirect = searchParams.get('redirect');
    if (redirect && redirect.startsWith('/') && !redirect.startsWith('//')) {
      return redirect;
    }
    return PORTAL_ROUTES[role] || '/user';
  };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // MFA challenge state
  const [mfaToken, setMfaToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password, remember_me: rememberMe });
      if (data.mfa_required) {
        setMfaToken(data.mfa_token);
        setLoading(false);
        return;
      }
      setAuthToken(data.access_token);
      localStorage.setItem('auth_token', data.access_token);
      const role = primaryRole(data.roles, data.role);
      setSessionRole(role);
      useAuth.setState({
        user: data,
        token: data.access_token,
        isAuthenticated: true,
        isLoading: false,
      });
      router.push(destinationFor(role));
    } catch (err: any) {
      const msg = err.response?.data?.detail;
      console.error(
        '[login] error:',
        err,
        'response:',
        err.response,
        'message:',
        err.message,
        'code:',
        err.code
      );
      if (msg) setError(msg);
      else if (err.response?.status === 429)
        setError('Too many attempts. Please wait a minute and try again.');
      else if (err.code === 'ERR_NETWORK')
        setError('Unable to reach the server. Please ensure the backend is running on port 8001.');
      else if (err.code === 'ECONNABORTED') setError('Request timed out. Please try again.');
      else if (err.response?.status)
        setError(`Server error (${err.response.status}). Please try again.`);
      else setError('Connection error. Please check your internet and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMfaLoading(true);
    try {
      const { data } = await api.post('/auth/mfa/challenge', {
        mfa_token: mfaToken,
        code: mfaCode,
      });
      setAuthToken(data.access_token);
      localStorage.setItem('auth_token', data.access_token);
      const role = primaryRole(data.roles, data.role);
      setSessionRole(role);
      useAuth.setState({
        user: data,
        token: data.access_token,
        isAuthenticated: true,
        isLoading: false,
      });
      router.push(destinationFor(role));
    } catch (err: any) {
      const msg = err.response?.data?.detail;
      setError(msg || 'Invalid code. Please try again.');
    } finally {
      setMfaLoading(false);
    }
  };

  if (mfaToken) {
    return (
      <AuthShell title={tl.mfaTitle} subtitle={tl.mfaSubtitle}>
        <form onSubmit={handleMfaSubmit} className="space-y-4">
          {error && (
            <div className="text-xs bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-destructive">
              {error}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">{tl.mfaLabel}</label>
            <input
              required
              autoFocus
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors text-center text-lg tracking-[0.5em]"
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </div>
          <button
            type="submit"
            disabled={mfaLoading || mfaCode.length !== 6}
            className="w-full bg-primary text-primary-foreground py-3 rounded-full text-sm font-medium hover:bg-primary/90 transition-all active:scale-[0.97] glow-button disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {mfaLoading && (
              <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            )}
            {mfaLoading ? tl.verifying : tl.verify}
          </button>
          <button
            type="button"
            onClick={() => {
              setMfaToken('');
              setMfaCode('');
              setError('');
            }}
            className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            {tl.backToSignIn}
          </button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={tl.title} subtitle={tl.subtitle}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-destructive">
            {error}
          </div>
        )}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">{tl.email}</label>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">{tl.password}</label>
          <div className="relative">
            <input
              required
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 px-4 pr-11 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
              placeholder="Enter your password"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showPassword ? tl.hidePassword : tl.showPassword}
            >
              {showPassword ? (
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
                    d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                  />
                </svg>
              ) : (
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
                    d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-border bg-background accent-primary"
            />
            <span className="text-xs text-muted-foreground">{tl.remember}</span>
          </label>
          <Link href="/forgot-password" className="text-xs text-primary hover:underline">
            {tl.forgot}
          </Link>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary text-primary-foreground py-3 rounded-full text-sm font-medium hover:bg-primary/90 transition-all active:scale-[0.97] glow-button disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading && (
            <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
          )}
          {loading ? tl.submitting : tl.submit}
        </button>
        <p className="text-xs text-center text-muted-foreground">
          {tl.noAccount}{' '}
          <Link href="/register" className="text-primary hover:underline">
            {tl.register}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

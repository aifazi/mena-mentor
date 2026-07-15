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
        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">or</span>
          </div>
        </div>
        <div className="space-y-3">
          <a
            href={`${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001').replace('/api/v1', '')}/api/v1/auth/oauth/google/login`}
            className="w-full flex items-center justify-center gap-3 py-3 rounded-full text-sm font-medium border border-border hover:bg-accent transition-all active:scale-[0.97]"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continue with Google
          </a>
          <a
            href={`${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001').replace('/api/v1', '')}/api/v1/auth/oauth/microsoft/login`}
            className="w-full flex items-center justify-center gap-3 py-3 rounded-full text-sm font-medium border border-border hover:bg-accent transition-all active:scale-[0.97]"
          >
            <svg className="w-5 h-5" viewBox="0 0 23 23">
              <rect x="1" y="1" width="10" height="10" fill="#F25022"/>
              <rect x="12" y="1" width="10" height="10" fill="#7FBA00"/>
              <rect x="1" y="12" width="10" height="10" fill="#00A4EF"/>
              <rect x="12" y="12" width="10" height="10" fill="#FFB900"/>
            </svg>
            Continue with Microsoft
          </a>
        </div>
        <p className="text-xs text-center text-muted-foreground mt-4">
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

'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import Link from 'next/link';

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('Missing verification token.');
      return;
    }
    api
      .post('/auth/email/verify/public', { token })
      .then((res) => {
        setState('success');
        setMessage(res?.data?.message ?? 'Email verified successfully.');
      })
      .catch((err) => {
        setState('error');
        setMessage(
          err?.response?.data?.detail ?? 'Verification failed. The link may be invalid or expired.'
        );
      });
  }, [token]);

  return (
    <div className="w-full max-w-md corner-cut border border-border bg-card p-8 text-center">
      <h1 className="font-display text-xl font-semibold mb-3">Email Verification</h1>
      {state === 'loading' && (
        <p className="text-sm text-muted-foreground">Verifying your email, please wait…</p>
      )}
      {state === 'success' && (
        <>
          <p className="text-sm text-green-600 mb-6">{message}</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Continue to Login
          </Link>
        </>
      )}
      {state === 'error' && (
        <>
          <p className="text-sm text-destructive mb-6">{message}</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-5 py-2 text-sm font-medium hover:bg-muted transition-colors"
          >
            Go to Login
          </Link>
        </>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
        <VerifyEmailInner />
      </Suspense>
    </div>
  );
}

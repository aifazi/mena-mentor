'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { setAuthToken } from '@/lib/api';

export default function AuthCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const accessToken = searchParams.get('access_token');
    const refreshToken = searchParams.get('refresh_token');
    const error = searchParams.get('error');

    if (error || !accessToken) {
      router.replace('/login?error=' + (error || 'oauth_failed'));
      return;
    }

    setAuthToken(accessToken);

    if (refreshToken) {
      document.cookie = `refresh_token=${refreshToken}; path=/; max-age=604800; samesite=lax`;
    }

    router.replace('/dashboard');
  }, [router, searchParams]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

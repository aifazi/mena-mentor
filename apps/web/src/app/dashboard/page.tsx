'use client';

import { useAuth } from '@/stores/auth-store';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const PORTAL_ROUTES: Record<string, string> = {
  admin: '/admin-portal',
  super_admin: '/admin-portal',
  consultant: '/portal',
  senior_consultant: '/portal',
  customer: '/portal',
  user: '/user',
};

export default function DashboardPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) {
      const role = user.role?.toLowerCase() ?? 'user';
      const target = PORTAL_ROUTES[role] || '/user';
      router.replace(target);
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return null;
}

'use client';

import { PortalShell } from '@/components/layout/portal-shell';

export default function AdminPortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell portal="admin">{children}</PortalShell>;
}

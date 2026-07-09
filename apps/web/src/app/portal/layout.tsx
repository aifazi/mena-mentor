'use client';

import { PortalShell } from '@/components/layout/portal-shell';

export default function CustomerPortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell portal="customer">{children}</PortalShell>;
}

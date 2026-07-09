'use client';

import { PortalShell } from '@/components/layout/portal-shell';

export default function UserPortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell portal="user">{children}</PortalShell>;
}

'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { resolveIcon } from '@/lib/nav-icons';

interface NavEntry {
  label: string;
  href: string;
  icon: string;
  permission?: string;
  group?: string;
}

export interface ModuleData {
  id: string;
  key: string;
  name: string;
  description?: string;
  icon?: string;
  enabled: boolean;
  nav_entries: NavEntry[];
  permissions: { key: string; label: string; description?: string }[];
  category: string;
  depends_on: string[];
}

export function useModuleNav() {
  const [modules, setModules] = useState<ModuleData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/organizations/modules')
      .then((res) => {
        const data: ModuleData[] = res.data;
        setModules(
          data.map((mod) => ({
            ...mod,
            nav_entries: mod.nav_entries.map((entry) => ({
              ...entry,
              icon: resolveIcon(entry.icon),
            })),
          }))
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const getNavForPortal = (portalPrefix: string): NavEntry[] => {
    return modules
      .filter((m) => m.enabled)
      .flatMap((m) => m.nav_entries)
      .filter((entry) => entry.href.startsWith('/' + portalPrefix));
  };

  return { modules, loading, getNavForPortal };
}

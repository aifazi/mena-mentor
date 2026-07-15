'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

interface Org {
  id: string;
  name: string;
  slug: string;
  status: string;
  user_count: number;
  created_at: string | null;
}

export default function SuperAdminDashboard() {
  const router = useRouter();
  const { t } = useI18n();
  const ts = t.superAdmin.dashboard;
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/organizations')
      .then((res) => setOrgs(res.data.organizations))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-muted-foreground text-sm">{ts.totalOrganizations}</div>
          <div className="text-3xl font-bold">{loading ? '...' : orgs.length}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-muted-foreground text-sm">{ts.active}</div>
          <div className="text-3xl font-bold">
            {loading ? '...' : orgs.filter((o) => o.status === 'active').length}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-muted-foreground text-sm">{ts.suspended}</div>
          <div className="text-3xl font-bold">
            {loading ? '...' : orgs.filter((o) => o.status !== 'active').length}
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-border bg-card">
        <div className="p-4 border-b border-border font-medium">{t.superAdmin.organizations.listTitle}</div>
        {loading ? (
          <div className="p-4 text-muted-foreground">{ts.loading}</div>
        ) : orgs.length === 0 ? (
          <div className="p-4 text-muted-foreground">{ts.noOrganizations}</div>
        ) : (
          <div className="divide-y divide-border">
            {orgs.map((org) => (
              <div
                key={org.id}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => router.push(`/super-admin/organizations/${org.id}`)}
              >
                <div>
                  <div className="font-medium">{org.name}</div>
                  <div className="text-sm text-muted-foreground">
                    {org.slug}.saas.aifazi.net &middot; {org.user_count} users
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      org.status === 'active' ? 'bg-green-500/10 text-green-600' : 'bg-red-500/10 text-red-600'
                    }`}
                  >
                    {org.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

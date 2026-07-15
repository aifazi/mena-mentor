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

export default function OrganizationsPage() {
  const router = useRouter();
  const { t } = useI18n();
  const to = t.superAdmin.organizations;
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createSlug, setCreateSlug] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchOrgs = () => {
    setLoading(true);
    api.get('/admin/organizations')
      .then((res) => setOrgs(res.data.organizations))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchOrgs(); }, []);

  const handleCreate = async () => {
    if (!createName.trim()) return;
    setCreating(true);
    try {
      await api.post('/admin/organizations', { name: createName, slug: createSlug || undefined });
      setShowCreate(false);
      setCreateName('');
      setCreateSlug('');
      fetchOrgs();
    } catch { }
    setCreating(false);
  };

  const statusColors: Record<string, string> = {
    active: 'bg-green-500/10 text-green-600',
    suspended: 'bg-red-500/10 text-red-600',
    disabled: 'bg-gray-500/10 text-gray-600',
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{to.title}</h1>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 transition-all"
        >
          {to.create}
        </button>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowCreate(false)}>
          <div className="bg-card rounded-xl p-6 w-full max-w-md border border-border" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold mb-4">{to.createTitle}</h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{to.nameLabel}</label>
                <input
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder={to.namePlaceholder}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{to.slugLabel}</label>
                <input
                  type="text"
                  value={createSlug}
                  onChange={(e) => setCreateSlug(e.target.value)}
                  placeholder={to.slugPlaceholder}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-full text-sm border border-border hover:bg-muted transition-colors"
              >
                {to.cancel}
              </button>
              <button
                onClick={handleCreate}
                disabled={creating || !createName.trim()}
                className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-all"
              >
                {creating ? to.creating : to.create}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card">
        <div className="p-4 border-b border-border font-medium">{to.listTitle}</div>
        {loading ? (
          <div className="p-4 text-muted-foreground">{t.superAdmin.dashboard.loading}</div>
        ) : orgs.length === 0 ? (
          <div className="p-4 text-muted-foreground">{t.superAdmin.dashboard.noOrganizations}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                  <th className="text-left p-4 font-medium">{to.name}</th>
                  <th className="text-left p-4 font-medium">{to.slug}</th>
                  <th className="text-left p-4 font-medium">{to.status}</th>
                  <th className="text-left p-4 font-medium">{to.users}</th>
                  <th className="text-left p-4 font-medium">{to.created}</th>
                </tr>
              </thead>
              <tbody>
                {orgs.map((org) => (
                  <tr
                    key={org.id}
                    className="border-b border-border/50 hover:bg-muted/30 cursor-pointer transition-colors"
                    onClick={() => router.push(`/super-admin/organizations/${org.id}`)}
                  >
                    <td className="p-4 font-medium">{org.name}</td>
                    <td className="p-4 text-muted-foreground">{org.slug}</td>
                    <td className="p-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[org.status] || ''}`}>
                        {org.status}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground">{org.user_count}</td>
                    <td className="p-4 text-muted-foreground text-xs">
                      {org.created_at ? new Date(org.created_at).toLocaleDateString() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

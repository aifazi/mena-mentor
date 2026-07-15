'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

interface OrgDetail {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  status: string;
  settings: Record<string, unknown>;
  created_at: string | null;
}

interface Member {
  id: string;
  email: string;
  full_name: string;
  role: string;
  roles: string[];
  status: string;
  email_verified: boolean;
}

interface OrgModule {
  id: string;
  key: string;
  name: string;
  enabled: boolean;
  description?: string;
  category?: string;
}

interface Usage {
  member_count: number;
  employee_count: number;
  enabled_module_count: number;
  last_activity: string | null;
}

interface Branding {
  logo_url?: string | null;
  primary_color?: string | null;
  secondary_color?: string | null;
  accent_color?: string | null;
  email_sender_name?: string | null;
  custom_domain?: string | null;
  favicon_url?: string | null;
  company_name?: string | null;
}

type Tab = 'overview' | 'members' | 'modules' | 'branding' | 'features';

export default function OrgDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useI18n();
  const to = t.superAdmin.organizations;
  const id = params.id as string;
  const [org, setOrg] = useState<OrgDetail | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [modules, setModules] = useState<OrgModule[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [branding, setBranding] = useState<Branding | null>(null);
  const [savingBranding, setSavingBranding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('overview');
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      api.get(`/admin/organizations/${id}`).then((res) => {
        setOrg(res.data);
        setEditName(res.data.name);
        setEditSlug(res.data.slug);
      }),
      api.get(`/admin/organizations/${id}/members`).then((res) => setMembers(res.data)).catch(() => {}),
      api.get(`/admin/organizations/${id}/modules`).then((res) => setModules(res.data)).catch(() => {}),
      api.get(`/admin/organizations/${id}/usage`).then((res) => setUsage(res.data)).catch(() => {}),
      api.get(`/admin/organizations/${id}/branding`).then((res) => setBranding(res.data)).catch(() => {}),
    ]).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, [id]);

  const handleSave = async () => {
    if (!editName.trim()) return;
    setSaving(true);
    try {
      await api.put(`/admin/organizations/${id}`, { name: editName, slug: editSlug || undefined });
      setEditing(false);
      fetchData();
    } catch {}
    setSaving(false);
  };

  const handleSuspend = async () => {
    if (!confirm(to.suspendConfirm)) return;
    try { await api.post(`/admin/organizations/${id}/suspend`); fetchData(); } catch {}
  };

  const handleReactivate = async () => {
    if (!confirm(to.reactivateConfirm)) return;
    try { await api.post(`/admin/organizations/${id}/reactivate`); fetchData(); } catch {}
  };

  const handleToggleModule = async (moduleId: string, enabled: boolean) => {
    try {
      await api.put(`/admin/organizations/${id}/modules`, { module_id: moduleId, enabled });
      setModules(modules.map((m) => (m.id === moduleId ? { ...m, enabled } : m)));
    } catch {}
  };

  if (loading) {
    return (
      <div className="p-6 max-w-6xl mx-auto text-center text-muted-foreground py-12">
        {t.common?.loading || 'Loading...'}
      </div>
    );
  }

  if (!org) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <button onClick={() => router.push('/super-admin/organizations')} className="text-xs text-primary hover:underline mb-4">
          &larr; {to.back}
        </button>
        <div className="text-center py-12">
          <h2 className="text-xl font-bold mb-2">{to.notFound}</h2>
        </div>
      </div>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'members', label: `${to.members} (${members.length})` },
    { key: 'modules', label: `${to.modules} (${modules.length})` },
    { key: 'branding', label: 'Branding' },
    { key: 'features', label: 'Feature Flags' },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <button onClick={() => router.push('/super-admin/organizations')} className="text-xs text-primary hover:underline mb-4 inline-block">
        &larr; {to.back}
      </button>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{org.name}</h1>
          <p className="text-sm text-muted-foreground">{org.slug}.saas.aifazi.net</p>
        </div>
        <span
          className={`text-xs px-3 py-1 rounded-full ${
            org.status === 'active' ? 'bg-green-500/10 text-green-600' : 'bg-red-500/10 text-red-600'
          }`}
        >
          {org.status}
        </span>
      </div>

      {/* Usage stats */}
      {usage && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="text-muted-foreground text-xs">{to.memberCount}</div>
            <div className="text-2xl font-bold">{usage.member_count}</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="text-muted-foreground text-xs">Employees</div>
            <div className="text-2xl font-bold">{usage.employee_count}</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="text-muted-foreground text-xs">{to.moduleCount}</div>
            <div className="text-2xl font-bold">{usage.enabled_module_count}</div>
          </div>
        </div>
      )}

      <div className="flex gap-2 mb-6">
        {org.status === 'active' ? (
          <button onClick={handleSuspend} className="px-4 py-2 rounded-full text-sm border border-red-500/30 text-red-600 hover:bg-red-500/5 transition-colors">
            {to.suspend}
          </button>
        ) : (
          <button onClick={handleReactivate} className="px-4 py-2 rounded-full text-sm border border-green-500/30 text-green-600 hover:bg-green-500/5 transition-colors">
            {to.reactivate}
          </button>
        )}
      </div>

      <div className="flex gap-4 border-b border-border mb-6">
        {tabs.map((tabItem) => (
          <button
            key={tabItem.key}
            onClick={() => setTab(tabItem.key)}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              tab === tabItem.key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="rounded-xl border border-border bg-card p-5">
          {editing ? (
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{to.name}</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{to.slug}</label>
                <input
                  type="text"
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setEditing(false)} className="px-4 py-2 rounded-full text-sm border border-border hover:bg-muted transition-colors">{to.cancel}</button>
                <button onClick={handleSave} disabled={saving} className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-all">
                  {saving ? to.saving : to.save}
                </button>
              </div>
            </div>
          ) : (
            <>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between"><dt className="text-muted-foreground">{to.name}</dt><dd>{org.name}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">{to.slug}</dt><dd>{org.slug}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">{to.status}</dt><dd className="capitalize">{org.status}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">{to.created}</dt><dd>{org.created_at ? new Date(org.created_at).toLocaleDateString() : '-'}</dd></div>
              </dl>
              <button onClick={() => setEditing(true)} className="mt-4 bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 transition-all">{to.edit}</button>
            </>
          )}
        </div>
      )}

      {tab === 'members' && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {members.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">{to.noMembers}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                    <th className="text-left p-4 font-medium">Name</th>
                    <th className="text-left p-4 font-medium">Email</th>
                    <th className="text-left p-4 font-medium">Roles</th>
                    <th className="text-left p-4 font-medium">Status</th>
                    <th className="text-left p-4 font-medium">Verified</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id} className="border-b border-border/50">
                      <td className="p-4 font-medium">{m.full_name}</td>
                      <td className="p-4 text-muted-foreground">{m.email}</td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1">
                          {m.roles.map((r) => (
                            <span key={r} className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">{r}</span>
                          ))}
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${m.status === 'active' ? 'bg-green-500/10 text-green-600' : 'bg-red-500/10 text-red-600'}`}>{m.status}</span>
                      </td>
                      <td className="p-4">{m.email_verified ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'modules' && (
        <div className="rounded-xl border border-border bg-card p-5">
          {modules.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">{to.noModules}</div>
          ) : (
            <div className="space-y-3">
              {modules.map((mod) => (
                <div key={mod.id} className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm">{mod.name}</div>
                    {mod.description && <div className="text-xs text-muted-foreground">{mod.description}</div>}
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" checked={mod.enabled} onChange={(e) => handleToggleModule(mod.id, e.target.checked)} className="sr-only peer" />
                    <div className="w-9 h-5 bg-muted rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" />
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'features' && (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-muted-foreground mb-4">Manage per-module feature flag configuration.</p>
          <Link
            href={`/super-admin/organizations/${id}/feature-flags`}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 transition-all inline-block"
          >
            Open Feature Flags
          </Link>
        </div>
      )}

      {tab === 'branding' && (
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="font-semibold text-sm mb-4">Branding Settings</h3>
          {branding === null ? (
            <div className="text-center text-muted-foreground py-8">Loading...</div>
          ) : (
            <form onSubmit={async (e) => {
              e.preventDefault();
              setSavingBranding(true);
              try {
                await api.put(`/admin/organizations/${id}/branding`, branding);
                alert('Branding updated.');
              } catch {}
              setSavingBranding(false);
            }} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Company Name</label>
                  <input type="text" value={branding.company_name || ''} onChange={(e) => setBranding({ ...branding, company_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Email Sender Name</label>
                  <input type="text" value={branding.email_sender_name || ''} onChange={(e) => setBranding({ ...branding, email_sender_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Custom Domain</label>
                  <input type="text" value={branding.custom_domain || ''} onChange={(e) => setBranding({ ...branding, custom_domain: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" placeholder="e.g. portal.mycompany.com" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Logo URL</label>
                  <input type="text" value={branding.logo_url || ''} onChange={(e) => setBranding({ ...branding, logo_url: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Favicon URL</label>
                  <input type="text" value={branding.favicon_url || ''} onChange={(e) => setBranding({ ...branding, favicon_url: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" />
                </div>
              </div>
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Primary Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={branding.primary_color || '#0B6E7C'} onChange={(e) => setBranding({ ...branding, primary_color: e.target.value })} className="w-10 h-9 rounded-lg border border-border cursor-pointer" />
                    <input type="text" value={branding.primary_color || ''} onChange={(e) => setBranding({ ...branding, primary_color: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Secondary Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={branding.secondary_color || '#6B7280'} onChange={(e) => setBranding({ ...branding, secondary_color: e.target.value })} className="w-10 h-9 rounded-lg border border-border cursor-pointer" />
                    <input type="text" value={branding.secondary_color || ''} onChange={(e) => setBranding({ ...branding, secondary_color: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Accent Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={branding.accent_color || '#F59E0B'} onChange={(e) => setBranding({ ...branding, accent_color: e.target.value })} className="w-10 h-9 rounded-lg border border-border cursor-pointer" />
                    <input type="text" value={branding.accent_color || ''} onChange={(e) => setBranding({ ...branding, accent_color: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono" />
                  </div>
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button type="submit" disabled={savingBranding} className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 disabled:opacity-50">
                  {savingBranding ? 'Saving...' : 'Save Branding'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

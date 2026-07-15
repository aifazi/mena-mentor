'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/stores/auth-store';
import { motion } from 'framer-motion';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface OrgItem {
  id: string;
  name: string;
  slug: string;
  status: string;
  logo_url?: string;
  user_count: number;
  created_at: string | null;
}

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
};

const statusColors: Record<string, string> = {
  active: 'bg-green-100 text-green-800',
  suspended: 'bg-red-100 text-red-800',
  disabled: 'bg-gray-100 text-gray-800',
};

export default function OrganisationPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [tab, setTab] = useState<'my-org' | 'manage'>('my-org');

  // create org
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', slug: '', logo_url: '' });

  // edit org
  const [editOrg, setEditOrg] = useState<OrgItem | null>(null);
  const [editForm, setEditForm] = useState({ name: '', slug: '', logo_url: '', status: 'active' });

  const isSuperAdmin = user?.roles?.includes('super_admin');

  const { data, isLoading } = useQuery({
    queryKey: ['organisation', 'my'],
    queryFn: () => api.get('/organizations/my').then((r) => r.data),
  });

  const { data: allOrgsData } = useQuery({
    queryKey: ['admin', 'organizations'],
    queryFn: () => api.get('/admin/organizations').then((r) => r.data),
    enabled: isSuperAdmin,
  });

  const allOrgs: OrgItem[] = (allOrgsData as any)?.organizations ?? [];

  const updateMutation = useMutation({
    mutationFn: (payload: any) => api.put('/organizations/my', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organisation', 'my'] });
      setEditing(false);
    },
  });

  const createOrgMutation = useMutation({
    mutationFn: (payload: any) => api.post('/admin/organizations', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'organizations'] });
      setCreateOpen(false);
      setCreateForm({ name: '', slug: '', logo_url: '' });
    },
  });

  const updateOrgMutation = useMutation({
    mutationFn: ({ orgId, payload }: { orgId: string; payload: any }) =>
      api.put(`/admin/organizations/${orgId}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'organizations'] });
      queryClient.invalidateQueries({ queryKey: ['organisation', 'my'] });
      setEditOrg(null);
    },
  });

  const org = data;

  if (isLoading) {
    return (
      <div className="p-6 lg:p-8 max-w-4xl mx-auto">
        <div className="h-8 w-48 bg-muted animate-pulse rounded-lg mb-6" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="p-6 lg:p-8 max-w-5xl mx-auto"
      variants={container}
      initial="hidden"
      animate="show"
    >
      <motion.div variants={item} className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
            MANAGEMENT
          </p>
          <h1 className="text-2xl font-bold">Organisation</h1>
        </div>
        {isSuperAdmin && (
          <div className="flex gap-2">
            <button
              onClick={() => setTab(tab === 'my-org' ? 'manage' : 'my-org')}
              className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
            >
              {tab === 'my-org' ? 'Manage All Orgs' : 'My Org'}
            </button>
            {tab === 'manage' && (
              <button
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center justify-center rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                + Create Org
              </button>
            )}
          </div>
        )}
      </motion.div>

      {tab === 'manage' && isSuperAdmin ? (
        <motion.div variants={item}>
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/30">
              <p className="text-xs font-medium text-muted-foreground">
                All Organizations ({allOrgs.length})
              </p>
            </div>
            {allOrgs.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No organizations yet.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {allOrgs.map((o) => (
                  <div key={o.id} className="px-4 py-3 flex items-center justify-between hover:bg-muted/30 transition-colors">
                    <div className="min-w-0 flex-1 mr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{o.name}</span>
                        <span className="text-[10px] font-mono text-muted-foreground">/{o.slug}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {o.user_count} user{o.user_count !== 1 ? 's' : ''}
                        {' · '}Created {o.created_at ? new Date(o.created_at).toLocaleDateString() : '—'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[o.status] ?? ''}`}>
                        {o.status}
                      </span>
                      <button
                        onClick={() => {
                          setEditOrg(o);
                          setEditForm({ name: o.name, slug: o.slug, logo_url: o.logo_url || '', status: o.status });
                        }}
                        className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted transition-colors"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      ) : !org ? (
        <motion.div variants={item} className="portal-card p-8 text-center">
          <p className="text-muted-foreground">You are not associated with any organization.</p>
        </motion.div>
      ) : (
        <>
          <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: 'hsl(var(--primary))' }}>
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">Status</p>
              <p className="text-lg font-bold mt-1 capitalize">{org.status}</p>
            </div>
            <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: '#3b82f6' }}>
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">Members</p>
              <p className="text-lg font-bold mt-1">{org.member_count}</p>
            </div>
            <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: '#22c55e' }}>
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">Employees</p>
              <p className="text-lg font-bold mt-1">{org.employee_count}</p>
            </div>
            <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: '#eab308' }}>
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">Slug</p>
              <p className="text-lg font-bold mt-1 font-mono text-sm">{org.slug}</p>
            </div>
          </motion.div>

          <motion.div variants={item} className="portal-card p-6">
            <div className="flex items-center justify-between mb-6">
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">
                Organization Details
              </p>
              {isSuperAdmin && (
                <button
                  onClick={() => {
                    if (!editing) { setName(org.name); setEditing(true); }
                    else setEditing(false);
                  }}
                  className="text-xs text-primary hover:opacity-70"
                >
                  {editing ? 'Cancel' : 'Edit'}
                </button>
              )}
            </div>
            {editing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Name</label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                </div>
                <div className="flex justify-end">
                  <button onClick={() => updateMutation.mutate({ name })} disabled={!name.trim() || updateMutation.isPending}
                    className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                {[
                  ['Name', org.name],
                  ['Slug', <span key="s" className="font-mono text-xs">{org.slug}</span>],
                  ['Logo URL', org.logo_url || '—'],
                  ['Created', org.created_at ? new Date(org.created_at).toLocaleDateString() : '—'],
                  ['Updated', org.updated_at ? new Date(org.updated_at).toLocaleDateString() : '—'],
                ].map(([label, val]) => (
                  <div key={label as string} className="flex justify-between">
                    <span className="text-muted-foreground">{label as string}</span>
                    <span className="font-medium text-right max-w-[300px] truncate">{val as any}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </>
      )}

      {/* Create Org */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Organization</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Name *</label>
              <input type="text" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                placeholder="Organization name" className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Slug (optional, auto-generated if empty)</label>
              <input type="text" value={createForm.slug} onChange={(e) => setCreateForm({ ...createForm, slug: e.target.value })}
                placeholder="my-org-slug" className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Logo URL (optional)</label>
              <input type="text" value={createForm.logo_url} onChange={(e) => setCreateForm({ ...createForm, logo_url: e.target.value })}
                placeholder="https://example.com/logo.png" className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            </div>
          </div>
          <DialogFooter>
            <button onClick={() => setCreateOpen(false)}
              className="corner-cut inline-flex items-center justify-center border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
            <button onClick={() => createOrgMutation.mutate(createForm)}
              disabled={!createForm.name.trim() || createOrgMutation.isPending}
              className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50">
              {createOrgMutation.isPending ? '...' : 'Create'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Org */}
      <Dialog open={!!editOrg} onOpenChange={(o) => !o && setEditOrg(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Organization — {editOrg?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Name</label>
              <input type="text" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Slug</label>
              <input type="text" value={editForm.slug} onChange={(e) => setEditForm({ ...editForm, slug: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Logo URL</label>
              <input type="text" value={editForm.logo_url} onChange={(e) => setEditForm({ ...editForm, logo_url: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Status</label>
              <Select value={editForm.status} onValueChange={(v) => setEditForm({ ...editForm, status: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent portal={false}>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="disabled">Disabled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <button onClick={() => setEditOrg(null)}
              className="corner-cut inline-flex items-center justify-center border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
            <button onClick={() =>
              editOrg && updateOrgMutation.mutate({ orgId: editOrg.id, payload: editForm })
            } disabled={!editForm.name.trim() || updateOrgMutation.isPending}
              className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50">
              {updateOrgMutation.isPending ? '...' : 'Save'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

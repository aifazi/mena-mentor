'use client';

import { useState } from 'react';
import { useAuth } from '@/stores/auth-store';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/i18n';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { PERMISSION_GROUPS, PERMISSION_GROUP_LABELS } from '@/lib/roles';

interface RoleType {
  id: string;
  name: string;
  display_name: string;
  description?: string;
  permissions: string[];
  is_system: boolean;
}

export default function AdminRolesPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const tr = t.adminPortal.roles;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [editRole, setEditRole] = useState<RoleType | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    display_name: '',
    description: '',
    permissions: [] as string[],
  });

  const canManageRoles =
    user?.role === 'super_admin' || user?.permissions?.includes('roles:manage');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: () => api.get('/admin/roles'),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: typeof form) =>
      editRole
        ? api.put(`/admin/roles/${editRole.id}`, payload)
        : api.post('/admin/roles', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
      setOpen(false);
      setEditRole(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/roles/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] }),
  });

  const roles: RoleType[] = data?.data ?? [];
  const filtered = roles.filter(
    (r) =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.display_name.toLowerCase().includes(search.toLowerCase())
  );

  const openCreate = () => {
    setEditRole(null);
    setForm({ name: '', display_name: '', description: '', permissions: [] });
    setOpen(true);
  };

  const openEdit = (r: RoleType) => {
    setEditRole(r);
    setForm({
      name: r.name,
      display_name: r.display_name,
      description: r.description ?? '',
      permissions: [...r.permissions],
    });
    setOpen(true);
  };

  const togglePerm = (p: string) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(p)
        ? f.permissions.filter((x) => x !== p)
        : [...f.permissions, p],
    }));
  };

  const handleSave = () => {
    if (!form.name || !form.display_name) return;
    saveMutation.mutate({
      name: form.name.trim().toLowerCase(),
      display_name: form.display_name,
      description: form.description,
      permissions: form.permissions,
    });
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
            {tr.management}
          </p>
          <h1 className="text-2xl font-bold">{tr.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">{tr.subtitle}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            placeholder={tr.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm sm:w-72"
          />
          {canManageRoles && (
            <button
              onClick={openCreate}
              className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {tr.addRole}
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-border bg-card p-5 flex flex-col"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-foreground">{r.display_name}</div>
                  <div className="text-xs text-muted-foreground font-mono">{r.name}</div>
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                    r.is_system
                      ? 'bg-purple-100 text-purple-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {r.is_system ? tr.system : tr.custom}
                </span>
              </div>
              {r.description && (
                <p className="text-sm text-muted-foreground mt-2">{r.description}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-1">
                {r.permissions.slice(0, 6).map((p) => (
                  <span
                    key={p}
                    className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-[10px] font-mono text-muted-foreground"
                  >
                    {p}
                  </span>
                ))}
                {r.permissions.length > 6 && (
                  <span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                    +{r.permissions.length - 6}
                  </span>
                )}
              </div>
              {canManageRoles && (
                <div className="mt-4 flex items-center gap-2 pt-3 border-t border-border">
                  <button
                    onClick={() => openEdit(r)}
                    className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    {tr.editRole}
                  </button>
                  {!r.is_system && (
                    <button
                      onClick={() => {
                        if (window.confirm(tr.deleteConfirm)) deleteMutation.mutate(r.id);
                      }}
                      className="inline-flex items-center justify-center rounded-lg border border-destructive/30 text-destructive px-3 py-1.5 text-xs font-medium hover:bg-destructive/10 transition-colors"
                    >
                      {tr.delete}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
              {tr.noRoles}
            </div>
          )}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editRole ? tr.editRole : tr.createRole} — {tr.createRoleTitle}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  {tr.name}
                </label>
                <input
                  type="text"
                  value={form.name}
                  disabled={!!editRole?.is_system}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={tr.namePlaceholder}
                  className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  {tr.displayName}
                </label>
                <input
                  type="text"
                  value={form.display_name}
                  onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                  placeholder={tr.displayNamePlaceholder}
                  className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {tr.description}
              </label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder={tr.descriptionPlaceholder}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-2">
                {tr.selectPermissions}
              </label>
              <div className="space-y-3">
                {Object.entries(PERMISSION_GROUPS).map(([group, perms]) => (
                  <div key={group}>
                    <div className="text-[10px] font-semibold tracking-widest uppercase text-muted-foreground/70 mb-1">
                      {PERMISSION_GROUP_LABELS[group] ?? group}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(perms).map(([key, label]) => {
                        const checked = form.permissions.includes(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => togglePerm(key)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                              checked
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-border bg-background text-muted-foreground hover:bg-muted'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => {
                setOpen(false);
                setEditRole(null);
              }}
              className="corner-cut inline-flex items-center justify-center border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              {'Cancel'}
            </button>
            <button
              onClick={handleSave}
              disabled={!form.name || !form.display_name || saveMutation.isPending}
              className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {saveMutation.isPending ? '...' : tr.save ?? 'Save'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

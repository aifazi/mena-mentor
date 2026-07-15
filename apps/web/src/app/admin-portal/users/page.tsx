'use client';

import { useState } from 'react';
import { useAuth } from '@/stores/auth-store';
import Link from 'next/link';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  roles?: string[];
  status: string;
  email_verified?: boolean;
  organization_id?: string;
  organization_name?: string;
  created_at: string;
}

interface OrganizationItem {
  id: string;
  name: string;
  slug: string;
  status: string;
  user_count: number;
}

interface RoleType {
  id: string;
  name: string;
  display_name: string;
  description?: string;
  permissions: string[];
  is_system: boolean;
}

interface NewUser {
  full_name: string;
  email: string;
  phone: string;
  roles: string[];
  status: string;
  password: string;
  send_verification: boolean;
}

const roleBadgeColors: Record<string, string> = {
  super_admin: 'bg-purple-100 text-purple-800',
  admin: 'bg-red-100 text-red-800',
  senior_consultant: 'bg-blue-100 text-blue-800',
  consultant: 'bg-green-100 text-green-800',
  customer: 'bg-gray-100 text-gray-800',
};

const statusColors: Record<string, string> = {
  active: 'bg-green-100 text-green-800',
  inactive: 'bg-red-100 text-red-800',
};

const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  senior_consultant: 'Senior Consultant',
  consultant: 'Consultant',
  customer: 'Customer',
};

export default function AdminUsersPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const tu = t.adminPortal.users;
  const roleLabel = (r: string) =>
    (t.portal.roles as Record<string, string>)[r] ?? roleLabels[r] ?? r;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [manageUser, setManageUser] = useState<User | null>(null);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({ full_name: '', email: '', phone: '', status: 'active' });
  const [assignOrgUser, setAssignOrgUser] = useState<User | null>(null);
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [form, setForm] = useState<NewUser>({
    full_name: '',
    email: '',
    phone: '',
    roles: ['customer'],
    status: 'active',
    password: '',
    send_verification: true,
  });
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => api.get('/admin/users'),
  });

  const { data: rolesData } = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: () => api.get('/admin/roles'),
  });

  const { data: orgsData } = useQuery({
    queryKey: ['admin', 'organizations'],
    queryFn: () => api.get('/admin/organizations'),
  });

  const orgs: OrganizationItem[] = (orgsData?.data as any)?.organizations ?? [];

  const roles: RoleType[] = rolesData?.data ?? [];

  const verifyMutation = useMutation({
    mutationFn: (userId: string) => api.post(`/admin/users/${userId}/verify`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
  });

  const rolesMutation = useMutation({
    mutationFn: ({ userId, roles }: { userId: string; roles: string[] }) =>
      api.put(`/admin/users/${userId}/roles`, { roles }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setManageUser(null);
    },
  });

  const assignOrgMutation = useMutation({
    mutationFn: ({ userId, organization_id }: { userId: string; organization_id: string | null }) =>
      api.put(`/admin/users/${userId}/organization`, { organization_id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setAssignOrgUser(null);
    },
  });

  const editMutation = useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: any }) =>
      api.put(`/admin/users/${userId}/profile`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setEditUser(null);
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: NewUser) => api.post('/admin/users', payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setTempPassword(res?.data?.temporary_password ?? null);
    },
  });

  const users: User[] = data?.data?.users ?? [];
  const filteredUsers = users.filter(
    (u) =>
      u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isSuperAdmin = user?.roles?.includes('super_admin');

  const openAdd = () => {
    setForm({
      full_name: '',
      email: '',
      phone: '',
      roles: ['customer'],
      status: 'active',
      password: '',
      send_verification: true,
    });
    setTempPassword(null);
    setAddOpen(true);
  };

  const openManage = (u: User) => {
    setManageUser(u);
    setSelectedRoles(u.roles ?? [u.role]);
  };

  const toggleRole = (name: string) => {
    setSelectedRoles((prev) =>
      prev.includes(name) ? prev.filter((r) => r !== name) : [...prev, name]
    );
  };

  const handleCreate = () => {
    if (!form.full_name || !form.email || form.roles.length === 0) return;
    createMutation.mutate({ ...form, password: form.password || '' });
  };

  const roleBadges = (u: User) =>
    (u.roles && u.roles.length ? u.roles : [u.role]).map((r) => (
      <span
        key={r}
        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium mr-1 mb-1 ${roleBadgeColors[r] ?? ''}`}
      >
        {roleLabel(r)}
      </span>
    ));

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
            {tu.management}
          </p>
          <h1 className="text-2xl font-bold">{tu.title}</h1>
          <p className="text-sm text-muted-foreground">
            {data?.data?.total ?? 0} {tu.totalUsers}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            placeholder={tu.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm sm:w-80"
          />
          {isAdmin && (
            <button
              onClick={openAdd}
              className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {tu.addUser}
            </button>
          )}
        </div>
      </div>

      {tempPassword && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {tu.passwordLabel}: <span className="font-mono font-semibold">{tempPassword}</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="pb-3 pt-4 px-4 text-left font-medium text-muted-foreground">
                    {tu.name}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tu.email}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tu.rolesLabel}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tu.status}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tu.verified}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    Organization
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tu.actions}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="py-3 px-4 text-foreground">{u.full_name}</td>
                    <td className="py-3 text-muted-foreground">{u.email}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap">{roleBadges(u)}</div>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${statusColors[u.status] ?? ''}`}
                      >
                        {u.status === 'active' ? tu.statusActive : tu.statusInactive}
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                          u.email_verified
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {u.email_verified ? tu.verified : tu.unverified}
                      </span>
                    </td>
                    <td className="py-3 text-xs text-muted-foreground max-w-[140px] truncate">
                      {u.organization_name || (
                        <span className="italic">—</span>
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        {isAdmin && !u.email_verified && (
                          <button
                            onClick={() => verifyMutation.mutate(u.id)}
                            disabled={verifyMutation.isPending}
                            className="inline-flex items-center justify-center rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
                          >
                            {tu.verify}
                          </button>
                        )}
                        {isSuperAdmin && (
                          <Link
                            href={`/admin-portal/users/${u.id}`}
                            className="inline-flex items-center justify-center rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
                          >
                            Profile
                          </Link>
                        )}
                        {isAdmin && (
                          <button
                            onClick={() => openManage(u)}
                            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                          >
                            {tu.manageRoles}
                          </button>
                        )}
                        {isSuperAdmin && (
                          <button
                            onClick={() => {
                              setAssignOrgUser(u);
                              setSelectedOrgId(u.organization_id || '');
                            }}
                            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                          >
                            Org
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            onClick={() => {
                              setEditUser(u);
                              setEditForm({
                                full_name: u.full_name || '',
                                email: u.email || '',
                                phone: '',
                                status: u.status || 'active',
                              });
                            }}
                            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-muted-foreground">
                      {tu.noUsers}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add User */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tu.createUserTitle}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[70vh] overflow-y-auto">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {tu.fullName}
              </label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder={tu.fullNamePlaceholder}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {tu.email}
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder={tu.emailPlaceholder}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {tu.phonePlaceholder}
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder={tu.phonePlaceholder}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-2">
                {tu.rolesLabel}
              </label>
              <div className="flex flex-wrap gap-2">
                {roles.map((r) => {
                  const checked = form.roles.includes(r.name);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => toggleRole(r.name)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted'
                      }`}
                    >
                      {roleLabel(r.name)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {tu.status}
              </label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger>
                  <SelectValue placeholder={tu.statusPlaceholder} />
                </SelectTrigger>
                <SelectContent portal={false}>
                  <SelectItem value="active">{tu.statusActive}</SelectItem>
                  <SelectItem value="inactive">{tu.statusInactive}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {tu.passwordLabel}
              </label>
              <input
                type="text"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={tu.passwordPlaceholder}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={form.send_verification}
                onChange={(e) => setForm({ ...form, send_verification: e.target.checked })}
              />
              {tu.sendVerification}
            </label>
          </div>
          <DialogFooter>
            <button
              onClick={() => {
                setAddOpen(false);
                setTempPassword(null);
              }}
              className="corner-cut inline-flex items-center justify-center border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              {'Cancel'}
            </button>
            <button
              onClick={handleCreate}
              disabled={
                !form.full_name ||
                !form.email ||
                form.roles.length === 0 ||
                createMutation.isPending
              }
              className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {createMutation.isPending ? '...' : tu.createUser}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Organization */}
      <Dialog open={!!assignOrgUser} onOpenChange={(o) => !o && setAssignOrgUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Assign Organization — {assignOrgUser?.full_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-2">
                Organization
              </label>
              <Select value={selectedOrgId} onValueChange={setSelectedOrgId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select an organization" />
                </SelectTrigger>
                <SelectContent portal={false}>
                  <SelectItem value="">— No Organization —</SelectItem>
                  {orgs.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name} ({o.slug}) — {o.user_count} users
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => setAssignOrgUser(null)}
              className="corner-cut inline-flex items-center justify-center border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() =>
                assignOrgUser &&
                assignOrgMutation.mutate({
                  userId: assignOrgUser.id,
                  organization_id: selectedOrgId || null,
                })
              }
              disabled={assignOrgMutation.isPending}
              className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {assignOrgMutation.isPending ? '...' : 'Save'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User */}
      <Dialog open={!!editUser} onOpenChange={(o) => !o && setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User — {editUser?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Full Name</label>
              <input
                type="text"
                value={editForm.full_name}
                onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Email</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Phone</label>
              <input
                type="text"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Status</label>
              <Select value={editForm.status} onValueChange={(v) => setEditForm({ ...editForm, status: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent portal={false}>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => setEditUser(null)}
              className="corner-cut inline-flex items-center justify-center border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() =>
                editUser &&
                editMutation.mutate({
                  userId: editUser.id,
                  data: {
                    full_name: editForm.full_name,
                    email: editForm.email,
                    phone: editForm.phone || null,
                    status: editForm.status,
                  },
                })
              }
              disabled={!editForm.full_name || !editForm.email || editMutation.isPending}
              className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {editMutation.isPending ? '...' : 'Save'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Roles */}
      <Dialog open={!!manageUser} onOpenChange={(o) => !o && setManageUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {tu.manageRoles} — {manageUser?.full_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {roles.map((r) => {
              const checked = selectedRoles.includes(r.name);
              return (
                <label
                  key={r.id}
                  className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 cursor-pointer hover:bg-muted/60"
                >
                  <input type="checkbox" checked={checked} onChange={() => toggleRole(r.name)} />
                  <div>
                    <div className="text-sm font-medium">{roleLabel(r.name)}</div>
                    {r.description && (
                      <div className="text-xs text-muted-foreground">{r.description}</div>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <button
              onClick={() => setManageUser(null)}
              className="corner-cut inline-flex items-center justify-center border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              {'Cancel'}
            </button>
            <button
              onClick={() =>
                manageUser && rolesMutation.mutate({ userId: manageUser.id, roles: selectedRoles })
              }
              disabled={selectedRoles.length === 0 || rolesMutation.isPending}
              className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {rolesMutation.isPending ? '...' : tu.save}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

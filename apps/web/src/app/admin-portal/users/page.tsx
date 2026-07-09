'use client';

import { useState } from 'react';
import { useAuth } from '@/stores/auth-store';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/i18n';

interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
  created_at: string;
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
  const statusLabel = (s: string) =>
    s === 'active' ? tu.statusActive : s === 'inactive' ? tu.statusInactive : s;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => api.get('/admin/users'),
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      api.put(`/admin/users/${userId}/role`, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setSelectedUserId(null);
    },
  });

  const users: User[] = data?.data?.users ?? [];
  const filteredUsers = users.filter(
    (u) =>
      u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const handleRoleChange = (userId: string, newRole: string) => {
    const userToChange = users.find((u) => u.id === userId);
    if (window.confirm(`${userToChange?.full_name} → ${roleLabel(newRole)}?`)) {
      roleMutation.mutate({ userId, role: newRole });
    }
  };

  const isSuperAdmin = user?.role === 'super_admin';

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
        <input
          type="text"
          placeholder={tu.searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm sm:w-80"
        />
      </div>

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
                    {tu.role}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tu.status}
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
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${roleBadgeColors[u.role] ?? ''}`}
                      >
                        {roleLabel(u.role)}
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${statusColors[u.status] ?? ''}`}
                      >
                        {statusLabel(u.status)}
                      </span>
                    </td>
                    <td className="py-3">
                      {isSuperAdmin && (
                        <div className="relative">
                          {selectedUserId === u.id ? (
                            <select
                              autoFocus
                              className="flex h-10 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleRoleChange(u.id, e.target.value);
                                }
                              }}
                              onBlur={() => setSelectedUserId(null)}
                            >
                              <option value="" disabled>
                                {tu.selectRole}
                              </option>
                              <option value="super_admin">{roleLabel('super_admin')}</option>
                              <option value="admin">{roleLabel('admin')}</option>
                              <option value="senior_consultant">
                                {roleLabel('senior_consultant')}
                              </option>
                              <option value="consultant">{roleLabel('consultant')}</option>
                              <option value="customer">{roleLabel('customer')}</option>
                            </select>
                          ) : (
                            <button
                              onClick={() => setSelectedUserId(u.id)}
                              className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
                            >
                              {tu.changeRole}
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-sm text-muted-foreground">
                      {tu.noUsers}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

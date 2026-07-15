'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/stores/auth-store';
import { motion } from 'framer-motion';

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  username?: string;
  phone?: string;
  role: string;
  roles: string[];
  status: string;
  email_verified: boolean;
  mfa_enabled: boolean;
  organization_id?: string;
  organization_name?: string;
  last_login?: string;
  created_at?: string;
  has_customer_profile: boolean;
  customer_id?: string;
  ticket_stats: {
    total: number;
    open: number;
    in_progress: number;
    resolved: number;
    closed: number;
  };
  recent_tickets: any[];
  application_stats: { total: number; stages: Record<string, number> };
  lead_stats: { total: number; stages: Record<string, number> };
  recent_threads: { thread_id: string; last_message: string; sent_at: string; sender_id: string }[];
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
  active: 'bg-green-100 text-green-800 border-green-200',
  inactive: 'bg-red-100 text-red-800 border-red-200',
};

const ticketStatusColors: Record<string, string> = {
  open: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  in_progress: 'bg-blue-100 text-blue-800 border-blue-200',
  waiting_on_customer: 'bg-purple-100 text-purple-800 border-purple-200',
  resolved: 'bg-green-100 text-green-800 border-green-200',
  closed: 'bg-gray-100 text-gray-800 border-gray-200',
};

const priorityColors: Record<string, string> = {
  low: 'bg-gray-100 text-gray-600',
  medium: 'bg-yellow-100 text-yellow-700',
  high: 'bg-orange-100 text-orange-700',
  urgent: 'bg-red-100 text-red-700',
};

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: color }}>
      <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="text-2xl font-bold mt-1" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

function Badge({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${className ?? ''}`}
    >
      {label}
    </span>
  );
}

export default function AdminUserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const userId = params.id as string;
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');
  const [editing, setEditing] = useState(false);
  const isSuperAdmin = currentUser?.roles?.includes('super_admin') ?? false;

  const { data: profile, isLoading } = useQuery({
    queryKey: ['admin', 'user-profile', userId],
    queryFn: () => api.get(`/admin/users/${userId}/profile`).then((r) => r.data),
  });

  const { data: ticketsData } = useQuery({
    queryKey: ['admin', 'user-tickets', userId],
    queryFn: () => api.get(`/admin/users/${userId}/tickets`).then((r) => r.data),
    enabled: activeTab === 'tickets',
  });

  const { data: threadsData } = useQuery({
    queryKey: ['admin', 'user-threads', userId],
    queryFn: () => api.get(`/admin/users/${userId}/threads`).then((r) => r.data),
    enabled: activeTab === 'threads',
  });

  const p = profile as UserProfile | undefined;

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'tickets', label: `Tickets (${p?.ticket_stats?.total ?? 0})` },
    { key: 'threads', label: 'Messages' },
    { key: 'edit', label: 'Edit Profile' },
  ];

  if (isLoading) {
    return (
      <div className="p-6 lg:p-10 max-w-7xl mx-auto">
        <div className="h-8 w-48 bg-muted animate-pulse rounded-lg mb-4" />
        <div className="grid grid-cols-4 gap-4 mb-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!p) {
    return (
      <div className="p-6 lg:p-10 max-w-7xl mx-auto">
        <h1 className="text-xl font-bold mb-4">User not found</h1>
        <button onClick={() => router.back()} className="text-primary hover:underline">
          Go back
        </button>
      </div>
    );
  }

  return (
    <motion.div
      className="p-6 lg:p-10 max-w-7xl mx-auto"
      variants={container}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div variants={item} className="mb-8">
        <button
          onClick={() => router.back()}
          className="text-xs text-muted-foreground hover:text-foreground mb-3 block"
        >
          &larr; Back to Users
        </button>
        <div className="flex items-center gap-4 flex-wrap">
          <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-xl font-bold text-primary">
            {p.full_name
              ?.split(' ')
              .map((n: string) => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-bold">{p.full_name}</h1>
            <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
              <span>{p.email}</span>
              {p.username && (
                <>
                  <span className="text-border">|</span>
                  <span>@{p.username}</span>
                </>
              )}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Badge label={p.status} className={statusColors[p.status] ?? ''} />
            <Badge label={p.role} className="bg-primary/10 text-primary border-primary/20" />
            {p.email_verified && (
              <Badge label="Verified" className="bg-green-100 text-green-800 border-green-200" />
            )}
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div
        variants={item}
        className="flex gap-1 border-b border-border mb-6 overflow-x-auto"
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </motion.div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
          {/* Stats */}
          <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total Tickets"
              value={p.ticket_stats?.total ?? 0}
              color="hsl(var(--primary))"
            />
            <StatCard label="Open Tickets" value={p.ticket_stats?.open ?? 0} color="#eab308" />
            <StatCard
              label="In Progress"
              value={p.ticket_stats?.in_progress ?? 0}
              color="#3b82f6"
            />
            <StatCard label="Resolved" value={p.ticket_stats?.resolved ?? 0} color="#22c55e" />
          </motion.div>

          {/* Info + Recent Tickets */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <motion.div variants={item} className="portal-card p-6 lg:col-span-1">
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase mb-4">
                Account Details
              </p>
              <div className="space-y-3 text-sm">
                {[
                  ['User ID', p.id],
                  ['Username', p.username ?? '—'],
                  ['Email', p.email],
                  ['Phone', p.phone ?? '—'],
                  ['Role', p.role],
                  ['Status', p.status],
                  ['Organization', p.organization_name ?? '—'],
                  ['Customer Profile', p.has_customer_profile ? 'Yes' : 'No'],
                  ['MFA', p.mfa_enabled ? 'Enabled' : 'Disabled'],
                  ['Email Verified', p.email_verified ? 'Yes' : 'No'],
                  [
                    'Last Login',
                    p.last_login ? new Date(p.last_login).toLocaleDateString() : 'Never',
                  ],
                  ['Created', p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'],
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium text-right max-w-[200px] truncate">{val}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div variants={item} className="lg:col-span-2 space-y-4">
              {/* Recent Tickets */}
              <div className="portal-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">
                    Recent Tickets
                  </p>
                  <button
                    onClick={() => setActiveTab('tickets')}
                    className="text-xs text-primary hover:opacity-70"
                  >
                    View All &rarr;
                  </button>
                </div>
                {!p.recent_tickets || p.recent_tickets.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No tickets</p>
                ) : (
                  <div className="space-y-2">
                    {p.recent_tickets.slice(0, 5).map((t: any) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-xs text-muted-foreground shrink-0">
                            {t.ticket_number}
                          </span>
                          <span className="text-sm font-medium truncate">{t.subject}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge label={t.priority} className={priorityColors[t.priority] ?? ''} />
                          <Badge
                            label={t.status?.replace(/_/g, ' ')}
                            className={ticketStatusColors[t.status] ?? ''}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Application & Lead Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="portal-card p-6">
                  <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase mb-3">
                    Applications ({p.application_stats?.total ?? 0})
                  </p>
                  {p.application_stats?.total > 0 ? (
                    <div className="space-y-1.5">
                      {Object.entries(p.application_stats.stages).map(([stage, count]) => (
                        <div key={stage} className="flex justify-between text-sm">
                          <span className="text-muted-foreground capitalize">
                            {stage.replace(/_/g, ' ')}
                          </span>
                          <span className="font-medium">{count as number}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No applications</p>
                  )}
                </div>
                <div className="portal-card p-6">
                  <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase mb-3">
                    Leads ({p.lead_stats?.total ?? 0})
                  </p>
                  {p.lead_stats?.total > 0 ? (
                    <div className="space-y-1.5">
                      {Object.entries(p.lead_stats.stages).map(([stage, count]) => (
                        <div key={stage} className="flex justify-between text-sm">
                          <span className="text-muted-foreground capitalize">
                            {stage.replace(/_/g, ' ')}
                          </span>
                          <span className="font-medium">{count as number}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No leads</p>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}

      {/* Tickets Tab */}
      {activeTab === 'tickets' && (
        <motion.div variants={container} initial="hidden" animate="show">
          <motion.div variants={item} className="portal-card overflow-hidden">
            <div className="px-6 py-4 border-b border-border">
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">
                All Tickets ({ticketsData?.total ?? 0})
              </p>
            </div>
            {!ticketsData?.tickets || ticketsData.tickets.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm text-muted-foreground">No tickets found for this user.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="pb-3 pt-4 px-4 text-left font-medium text-muted-foreground">
                        Ticket
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Subject
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Category
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Priority
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Status
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Messages
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ticketsData.tickets.map((t: any) => (
                      <tr
                        key={t.id}
                        className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-xs text-muted-foreground">
                          {t.ticket_number}
                        </td>
                        <td className="py-3 font-medium">{t.subject}</td>
                        <td className="py-3 text-muted-foreground capitalize">{t.category}</td>
                        <td className="py-3">
                          <Badge label={t.priority} className={priorityColors[t.priority] ?? ''} />
                        </td>
                        <td className="py-3">
                          <Badge
                            label={t.status?.replace(/_/g, ' ')}
                            className={ticketStatusColors[t.status] ?? ''}
                          />
                        </td>
                        <td className="py-3 text-muted-foreground">{t.message_count}</td>
                        <td className="py-3 text-muted-foreground text-xs">
                          {new Date(t.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}

      {/* Threads Tab */}
      {activeTab === 'threads' && (
        <motion.div variants={container} initial="hidden" animate="show">
          <motion.div variants={item} className="portal-card p-6">
            <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase mb-4">
              Message Threads
            </p>
            {!threadsData || threadsData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No message threads.</p>
            ) : (
              <div className="space-y-3">
                {threadsData.map((thread: any) => (
                  <div
                    key={thread.id}
                    className="border border-border rounded-lg p-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">
                          Thread
                        </span>
                        {thread.lead_id && (
                          <span className="text-xs text-muted-foreground">
                            Lead: {thread.lead_id.slice(0, 8)}...
                          </span>
                        )}
                      </div>
                      {thread.last_message_at && (
                        <span className="text-xs text-muted-foreground">
                          {new Date(thread.last_message_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                      {thread.last_message || 'No messages'}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      {thread.participants?.map((p: any) => (
                        <span key={p.id} className="text-xs bg-muted px-2 py-0.5 rounded-full">
                          {p.full_name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}

      {/* Edit Tab */}
      {activeTab === 'edit' && (
        <UserEditForm
          userId={userId}
          user={p}
          isSuperAdmin={isSuperAdmin}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['admin', 'user-profile', userId] });
            setEditing(false);
          }}
        />
      )}
    </motion.div>
  );
}

function UserEditForm({
  userId,
  user,
  isSuperAdmin,
  onSaved,
}: {
  userId: string;
  user: UserProfile;
  isSuperAdmin: boolean;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    full_name: user.full_name || '',
    username: user.username || '',
    email: user.email || '',
    phone: user.phone || '',
    status: user.status || 'active',
    password: '',
  });
  const [orgId, setOrgId] = useState(user.organization_id || '');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { data: orgsData } = useQuery({
    queryKey: ['admin', 'organizations'],
    queryFn: () => api.get('/admin/organizations'),
  });
  const orgs = (orgsData?.data as any)?.organizations ?? [];

  const mutation = useMutation({
    mutationFn: (data: any) => api.put(`/admin/users/${userId}/profile`, data),
    onSuccess: () => {
      setSuccess('Profile updated successfully.');
      setError('');
      onSaved();
    },
    onError: (err: any) => {
      setError(err?.response?.data?.detail || 'Update failed.');
      setSuccess('');
    },
  });

  const orgMutation = useMutation({
    mutationFn: (organization_id: string) =>
      api.put(`/admin/users/${userId}/organization`, { organization_id: organization_id || null }),
    onSuccess: () => {
      setSuccess('Organization updated successfully.');
      setError('');
      onSaved();
    },
    onError: (err: any) => {
      setError(err?.response?.data?.detail || 'Failed to update organization.');
      setSuccess('');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const payload: any = { full_name: form.full_name, email: form.email, status: form.status };
    if (form.username !== (user.username || '')) payload.username = form.username;
    if (form.phone !== (user.phone || '')) payload.phone = form.phone;
    if (form.password) payload.password = form.password;
    mutation.mutate(payload);
  };

  return (
    <motion.div variants={container} initial="hidden" animate="show">
      <motion.div variants={item} className="portal-card p-6 max-w-2xl">
        <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase mb-6">
          Edit User Profile
        </p>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Full Name</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Username</label>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                New Password (leave blank to keep)
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                placeholder="********"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {mutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </motion.div>

      {/* Organization Assignment */}
      {isSuperAdmin && (
        <motion.div variants={item} className="portal-card p-6 max-w-2xl mt-6">
          <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase mb-6">
            Organization Assignment
          </p>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Organization</label>
              <select
                value={orgId}
                onChange={(e) => setOrgId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">— No Organization —</option>
                {orgs.map((o: any) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.slug})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => orgMutation.mutate(orgId || 'none')}
                disabled={orgMutation.isPending}
                className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {orgMutation.isPending ? 'Saving...' : 'Assign Organization'}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}

'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';

interface EmailLog {
  id: string;
  to_email: string;
  from_email: string;
  subject: string;
  body_text: string;
  status: string;
  category: string;
  error_message: string | null;
  created_at: string;
}

interface EmailStats {
  total: number;
  by_status: { sent: number; failed: number; pending: number };
  by_category: {
    transactional: number;
    newsletter: number;
    notification: number;
    marketing: number;
  };
}

interface EmailLogsResponse {
  total: number;
  logs: EmailLog[];
}

const CATEGORIES = ['all', 'transactional', 'newsletter', 'notification', 'marketing'] as const;
const STATUSES = ['all', 'sent', 'failed', 'pending'] as const;

const STATUS_STYLES: Record<string, string> = {
  sent: 'text-primary',
  failed: 'text-destructive',
  pending: 'text-amber-500',
};

const CATEGORY_STYLES: Record<string, string> = {
  transactional: 'text-primary',
  newsletter: 'text-muted-foreground',
  notification: 'text-amber-500',
  marketing: 'text-muted-foreground',
};

const PAGE_SIZE = 20;

export default function AdminMailPage() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const skip = (page - 1) * PAGE_SIZE;

  const { data: stats, isLoading: statsLoading } = useQuery<EmailStats>({
    queryKey: ['email-logs-stats'],
    queryFn: async () => {
      const { data } = await api.get('/email-logs/stats');
      return data;
    },
  });

  const queryParams: Record<string, string | number> = { skip, limit: PAGE_SIZE };
  if (category !== 'all') queryParams.category = category;
  if (status !== 'all') queryParams.status = status;

  const { data: logsData, isLoading: logsLoading } = useQuery<EmailLogsResponse>({
    queryKey: ['email-logs', page, category, status],
    queryFn: async () => {
      const { data } = await api.get('/email-logs/', { params: queryParams });
      return data;
    },
  });

  const filteredLogs = logsData?.logs?.filter((log) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return log.subject.toLowerCase().includes(q) || log.to_email.toLowerCase().includes(q);
  }) ?? [];

  const totalPages = logsData ? Math.ceil(logsData.total / PAGE_SIZE) : 1;

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="waypoint-label mb-1">Communication</p>
        <h1 className="font-display text-2xl font-semibold">Mail Portal</h1>
        <p className="text-sm text-muted-foreground mt-1">View all emails sent from the platform.</p>
      </div>

      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Total Emails</p>
              <svg className="w-5 h-5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 9v.906a2.25 2.25 0 01-1.183 1.981l-6.478 3.488M2.25 9v.906a2.25 2.25 0 001.183 1.981l6.478 3.488m8.839 2.51l-4.66-2.51m0 0l-1.023-.55a2.25 2.25 0 00-2.134 0l-1.022.55m0 0l-4.661 2.51m16.5 1.615a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V8.844a2.25 2.25 0 011.183-1.98l7.5-4.04a2.25 2.25 0 012.134 0l7.5 4.04a2.25 2.25 0 011.183 1.98V19.5z" />
              </svg>
            </div>
            <p className="text-2xl font-bold mt-2">{statsLoading ? '—' : stats?.total ?? 0}</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Sent</p>
              <span className="w-3 h-3 rounded-full bg-emerald-500" />
            </div>
            <p className="text-2xl font-bold mt-2 text-emerald-600">{statsLoading ? '—' : stats?.by_status?.sent ?? 0}</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Failed</p>
              <span className="w-3 h-3 rounded-full bg-red-500" />
            </div>
            <p className="text-2xl font-bold mt-2 text-red-600">{statsLoading ? '—' : stats?.by_status?.failed ?? 0}</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground mb-2">By Category</p>
            <div className="space-y-1">
              {(['transactional', 'newsletter', 'notification', 'marketing'] as const).map((cat) => (
                <div key={cat} className="flex items-center justify-between text-xs">
                  <span className="capitalize text-muted-foreground">{cat}</span>
                  <span className="font-medium">{statsLoading ? '—' : stats?.by_category?.[cat] ?? 0}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={category}
              onChange={(e) => { setCategory(e.target.value); setPage(1); }}
              className="flex h-10 w-full sm:w-40 rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c === 'all' ? 'All Categories' : c.charAt(0).toUpperCase() + c.slice(1)}</option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="flex h-10 w-full sm:w-40 rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s === 'all' ? 'All Statuses' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Search subject or recipient..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Email Logs Table */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">To</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">From</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Subject</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Category</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Date</th>
                </tr>
              </thead>
              <tbody>
                {logsLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">Loading...</td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">No emails found.</td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    const isExpanded = expandedId === log.id;
                    return (
                      <>
                        <tr
                          key={log.id}
                          className="border-b border-border cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => setExpandedId(isExpanded ? null : log.id)}
                        >
                          <td className="px-4 py-3">{log.to_email}</td>
                          <td className="px-4 py-3">{log.from_email}</td>
                          <td className="px-4 py-3 font-medium">{log.subject}</td>
                          <td className="px-4 py-3">
                            <span className={`status-tag ${CATEGORY_STYLES[log.category] ?? 'text-muted-foreground'}`}>
                              {log.category}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`status-tag ${STATUS_STYLES[log.status] ?? 'text-muted-foreground'}`}>
                              {log.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {new Date(log.created_at).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr key={`${log.id}-expanded`}>
                            <td colSpan={6} className="bg-muted/50 p-4 text-sm whitespace-pre-wrap">
                              <div className="space-y-2">
                                <div>
                                  <span className="font-medium text-muted-foreground">To:</span> {log.to_email}
                                </div>
                                <div>
                                  <span className="font-medium text-muted-foreground">From:</span> {log.from_email}
                                </div>
                                <div>
                                  <span className="font-medium text-muted-foreground">Subject:</span> {log.subject}
                                </div>
                                {log.error_message && (
                                  <div className="text-red-600">
                                    <span className="font-medium">Error:</span> {log.error_message}
                                  </div>
                                )}
                                <div className="mt-3 rounded-lg border border-border bg-background p-4">
                                  <p className="whitespace-pre-wrap text-sm">{log.body_text || '(No body text)'}</p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-sm text-muted-foreground">
              {logsData ? `Showing ${skip + 1}–${Math.min(skip + PAGE_SIZE, logsData.total)} of ${logsData.total}` : ''}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <span className="text-sm text-muted-foreground px-2">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

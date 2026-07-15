'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

interface Customer {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  user_status: string | null;
  nationality: string | null;
  residency_status: string | null;
  account_manager_id: string | null;
  account_manager_name: string | null;
  organization_name: string | null;
  created_at: string | null;
}

export default function CustomersPage() {
  const { t } = useI18n();
  const tc = t.adminPortal.customers;
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const limit = 25;

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    params.set('skip', String(page * limit));
    params.set('limit', String(limit));
    api
      .get(`/admin/customers?${params.toString()}`)
      .then((res) => {
        setCustomers(res.data.customers);
        setTotal(res.data.total);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [search, statusFilter, page]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{tc.title}</h1>
          <p className="text-sm text-muted-foreground">{tc.subtitle}</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="p-4 border-b border-border">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder={tc.searchPlaceholder}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
              className="px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">{tc.allStatuses}</option>
              <option value="active">{tc.active}</option>
              <option value="inactive">{tc.inactive}</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-muted-foreground">{t.common?.loading || 'Loading...'}</div>
        ) : customers.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">{tc.noCustomers}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                  <th className="text-left p-4 font-medium">{tc.name}</th>
                  <th className="text-left p-4 font-medium">{tc.email}</th>
                  <th className="text-left p-4 font-medium">{tc.nationality}</th>
                  <th className="text-left p-4 font-medium">{tc.status}</th>
                  <th className="text-left p-4 font-medium">{tc.accountManager}</th>
                  <th className="text-left p-4 font-medium">{tc.created}</th>
                  <th className="text-right p-4 font-medium">{tc.actions}</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-border/50 hover:bg-muted/30 cursor-pointer transition-colors"
                    onClick={() => router.push(`/admin-portal/customers/${c.id}`)}
                  >
                    <td className="p-4 font-medium">{c.full_name}</td>
                    <td className="p-4 text-muted-foreground">{c.email}</td>
                    <td className="p-4 text-muted-foreground">{c.nationality || '-'}</td>
                    <td className="p-4">
                      <span
                        className={`inline-block text-xs px-2 py-0.5 rounded-full ${
                          c.user_status === 'active'
                            ? 'bg-green-500/10 text-green-600'
                            : 'bg-red-500/10 text-red-600'
                        }`}
                      >
                        {c.user_status === 'active' ? tc.active : tc.inactive}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground">{c.account_manager_name || '-'}</td>
                    <td className="p-4 text-muted-foreground text-xs">
                      {c.created_at ? new Date(c.created_at).toLocaleDateString() : '-'}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={(e) => { e.stopPropagation(); router.push(`/admin-portal/customers/${c.id}`); }}
                        className="text-xs text-primary hover:underline"
                      >
                        {tc.view}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="p-4 border-t border-border flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{total} {tc.totalCustomers}</span>
            <div className="flex gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
                className="px-3 py-1.5 rounded-lg border border-border text-xs disabled:opacity-40 hover:bg-muted transition-colors"
              >
                Prev
              </button>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage(page + 1)}
                className="px-3 py-1.5 rounded-lg border border-border text-xs disabled:opacity-40 hover:bg-muted transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

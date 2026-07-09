'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

const mockInvoices = [
  {
    id: 'INV-001',
    service: 'Company Formation',
    amount: 14900,
    status: 'paid',
    date: '2024-03-15',
    due: '2024-04-15',
  },
  {
    id: 'INV-002',
    service: 'Visa Processing',
    amount: 3500,
    status: 'pending',
    date: '2024-03-20',
    due: '2024-04-20',
  },
  {
    id: 'INV-003',
    service: 'PRO Services',
    amount: 1500,
    status: 'overdue',
    date: '2024-02-10',
    due: '2024-03-10',
  },
  {
    id: 'INV-004',
    service: 'Compliance - Q1',
    amount: 2000,
    status: 'draft',
    date: '2024-04-01',
    due: '2024-05-01',
  },
];

const statusStyles: Record<string, string> = {
  paid: 'bg-green-100 text-green-800',
  pending: 'bg-yellow-100 text-yellow-800',
  overdue: 'bg-red-100 text-red-800',
  draft: 'bg-muted text-muted-foreground',
};

export default function PortalInvoicesPage() {
  const { t } = useI18n();
  const ti = t.customerPortal.invoices;
  const invStatusLabel = (s: string) =>
    (t.statuses.invoiceStatus as Record<string, string>)[s] ?? s;
  const { data: applications } = useQuery({
    queryKey: ['my-applications'],
    queryFn: () => api.get('/applications/').then((r) => r.data),
    staleTime: 60000,
  });

  const totalPaid = mockInvoices
    .filter((i) => i.status === 'paid')
    .reduce((s, i) => s + i.amount, 0);
  const totalPending = mockInvoices
    .filter((i) => i.status === 'pending' || i.status === 'overdue')
    .reduce((s, i) => s + i.amount, 0);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          {ti.business}
        </p>
        <h1 className="text-2xl font-bold">{ti.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{ti.subtitle}</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground mb-1">{ti.totalPaid}</p>
          <div className="text-2xl font-bold text-green-600">AED {totalPaid.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground mb-1">{ti.outstanding}</p>
          <div className="text-2xl font-bold text-red-600">AED {totalPending.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground mb-1">{ti.applications}</p>
          <div className="text-2xl font-bold">{applications?.length ?? 0}</div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <h2 className="font-semibold">{ti.invoices}</h2>
        </div>
        <div className="divide-y divide-border">
          {mockInvoices.map((inv) => (
            <div
              key={inv.id}
              className="flex items-center justify-between px-6 py-3.5 hover:bg-muted/50 transition-colors"
            >
              <div>
                <div className="text-sm font-medium">{inv.service}</div>
                <div className="text-xs text-muted-foreground">
                  {inv.id} · {ti.due} {inv.due}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-sm font-semibold font-mono">
                  AED {inv.amount.toLocaleString()}
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyles[inv.status]}`}
                >
                  {invStatusLabel(inv.status)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

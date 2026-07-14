'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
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
import { Skeleton } from '@/components/ui/skeleton';

interface Ticket {
  id: string;
  ticket_number: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  customer_name?: string;
  assignee_name?: string;
  assigned_to?: string;
  message_count: number;
  created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
  open: 'text-primary',
  in_progress: 'text-amber-500',
  waiting_on_customer: 'text-amber-500',
  resolved: 'text-primary',
  closed: 'text-muted-foreground',
};
const PRIORITY_COLORS: Record<string, string> = {
  low: 'text-muted-foreground',
  medium: 'text-amber-500',
  high: 'text-destructive',
  urgent: 'text-destructive',
};

export default function AdminTicketsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [detailTicket, setDetailTicket] = useState<any>(null);
  const [replyText, setReplyText] = useState('');
  const [assignEmp, setAssignEmp] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'tickets', statusFilter, search],
    queryFn: () =>
      api.get('/tickets/', {
        params: {
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          ...(search ? { search } : {}),
          limit: 200,
        },
      }),
  });

  const { data: employeesData } = useQuery({
    queryKey: ['admin', 'employees', 'all'],
    queryFn: () => api.get('/admin/employees', { params: { limit: 500 } }),
  });
  const employees = employeesData?.data?.employees ?? [];
  const tickets: Ticket[] = data?.data?.tickets ?? [];
  const total = data?.data?.total ?? 0;

  const replyMutation = useMutation({
    mutationFn: ({ id, msg }: { id: string; msg: string }) =>
      api.post(`/tickets/${id}/respond`, { message: msg, is_internal: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tickets'] });
      setReplyText('');
      loadDetail(detailTicket?.id);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.put(`/tickets/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tickets'] });
      loadDetail(detailTicket?.id);
    },
  });

  const assignMutation = useMutation({
    mutationFn: ({ id, empId }: { id: string; empId: string }) =>
      api.put(`/tickets/${id}/assign`, { assigned_to: empId || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tickets'] });
      loadDetail(detailTicket?.id);
      setAssignEmp('');
    },
  });

  const loadDetail = async (id: string) => {
    if (!id) return;
    const res = await api.get(`/tickets/${id}`);
    setDetailTicket(res.data);
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="waypoint-label mb-1">Support</p>
          <h1 className="font-display text-2xl font-semibold">Tickets</h1>
          <p className="text-sm text-muted-foreground">{total} tickets</p>
        </div>
        <div className="flex gap-3">
          <input
            type="text"
            placeholder="Search tickets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex h-10 w-full corner-cut border border-border bg-background px-3 py-2 text-sm sm:w-64"
          />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="waiting_on_customer">Waiting on Customer</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : (
        <div className="corner-cut border border-border bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="pb-3 pt-4 px-4 text-left font-medium text-muted-foreground">
                  Ticket
                </th>
                <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Subject</th>
                <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Customer</th>
                <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Category</th>
                <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Priority</th>
                <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Status</th>
                <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Assignee</th>
                <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr
                  key={t.id}
                  className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors cursor-pointer"
                  onClick={() => loadDetail(t.id)}
                >
                  <td className="py-3 px-4 font-mono text-xs text-muted-foreground">
                    {t.ticket_number}
                  </td>
                  <td className="py-3 font-medium">{t.subject}</td>
                  <td className="py-3 text-muted-foreground">{t.customer_name ?? '—'}</td>
                  <td className="py-3 text-muted-foreground capitalize">{t.category}</td>
                  <td className="py-3">
                    <Badge className={PRIORITY_COLORS[t.priority] ?? ''}>{t.priority}</Badge>
                  </td>
                  <td className="py-3">
                    <Badge className={STATUS_COLORS[t.status] ?? ''}>
                      {t.status.replace(/_/g, ' ')}
                    </Badge>
                  </td>
                  <td className="py-3 text-muted-foreground">{t.assignee_name ?? '—'}</td>
                  <td className="py-3">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        loadDetail(t.id);
                      }}
                      className="corner-cut border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
              {tickets.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-muted-foreground">
                    No tickets found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={!!detailTicket}
        onOpenChange={(o) => {
          if (!o) setDetailTicket(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          {detailTicket && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-muted-foreground">
                    {detailTicket.ticket_number}
                  </span>
                  <DialogTitle className="text-lg">{detailTicket.subject}</DialogTitle>
                </div>
                <div className="flex gap-2 mt-2">
                  <Badge className={STATUS_COLORS[detailTicket.status] ?? ''}>
                    {detailTicket.status.replace(/_/g, ' ')}
                  </Badge>
                  <Badge className={PRIORITY_COLORS[detailTicket.priority] ?? ''}>
                    {detailTicket.priority}
                  </Badge>
                  <span className="text-xs text-muted-foreground capitalize">
                    {detailTicket.category}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Customer: {detailTicket.customer_name}
                  </span>
                </div>
              </DialogHeader>

              <div className="flex gap-2 mb-3">
                <Select
                  value={detailTicket.status}
                  onValueChange={(v) => statusMutation.mutate({ id: detailTicket.id, status: v })}
                >
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent portal={false}>
                    {['open', 'in_progress', 'waiting_on_customer', 'resolved', 'closed'].map(
                      (s) => (
                        <SelectItem key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
                <Select
                  value={detailTicket.assigned_to ?? ''}
                  onValueChange={(v) => assignMutation.mutate({ id: detailTicket.id, empId: v })}
                >
                  <SelectTrigger className="w-44">
                    <SelectValue placeholder="Assign to..." />
                  </SelectTrigger>
                  <SelectContent portal={false}>
                    <SelectItem value="">Unassigned</SelectItem>
                    {employees.map((e: any) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {detailTicket.description && (
                <div className="bg-muted/30 p-3 rounded-lg text-sm mb-4">
                  {detailTicket.description}
                </div>
              )}

              <div className="flex-1 overflow-y-auto space-y-3 mb-4 max-h-60">
                {detailTicket.messages?.map((m: any) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-lg text-sm ${m.is_internal ? 'bg-amber-50 border border-amber-200' : 'bg-muted/30'}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-xs">{m.author_name}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {m.is_internal ? 'INTERNAL NOTE' : new Date(m.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-muted-foreground">{m.message}</div>
                  </div>
                ))}
              </div>

              <div className="border-t border-border pt-3">
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type your reply..."
                  rows={2}
                  className="corner-cut w-full border border-border bg-background px-3 py-2 text-sm resize-none"
                />
                <div className="flex justify-end mt-2">
                  <button
                    onClick={() => replyMutation.mutate({ id: detailTicket.id, msg: replyText })}
                    disabled={!replyText.trim()}
                    className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    Send Reply
                  </button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

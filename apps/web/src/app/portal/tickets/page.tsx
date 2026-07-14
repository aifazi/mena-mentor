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
import { ProgressionBar } from '@/components/ProgressionBar';
import { useAuth } from '@/stores/auth-store';

const STATUS_COLORS: Record<string, string> = {
  open: 'text-primary',
  in_progress: 'text-amber-500',
  waiting_on_customer: 'text-amber-500',
  resolved: 'text-primary',
  closed: 'text-muted-foreground',
};

export default function CustomerTicketsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [openCreate, setOpenCreate] = useState(false);
  const [form, setForm] = useState({
    subject: '',
    description: '',
    category: 'general',
    priority: 'medium',
  });
  const [detailTicket, setDetailTicket] = useState<any>(null);
  const [replyText, setReplyText] = useState('');

  const { data } = useQuery({
    queryKey: ['portal', 'tickets'],
    queryFn: () => api.get('/tickets/', { params: { limit: 100 } }),
  });
  const tickets: any[] = data?.data?.tickets ?? [];

  const createMutation = useMutation({
    mutationFn: () => api.post('/tickets/', form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal', 'tickets'] });
      setOpenCreate(false);
      setForm({ subject: '', description: '', category: 'general', priority: 'medium' });
    },
  });

  const replyMutation = useMutation({
    mutationFn: ({ id, msg }: { id: string; msg: string }) =>
      api.post(`/tickets/${id}/respond`, { message: msg, is_internal: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal', 'tickets'] });
      setReplyText('');
      loadDetail(detailTicket?.id);
    },
  });

  const loadDetail = async (id: string) => {
    if (!id) return;
    const res = await api.get(`/tickets/${id}`);
    setDetailTicket(res.data);
  };

  // Get customer progression
  const { data: progData } = useQuery({
    queryKey: ['portal', 'progression'],
    queryFn: async () => {
      // Find customer ID from user info
      const custRes = await api.get('/customers/', { params: { limit: 500 } });
      const customers: any[] = custRes.data ?? [];
      const myCust = customers.find((c: any) => c.email === user?.email);
      if (!myCust) return null;
      const prog = await api.get(`/customers/${myCust.id}/progression`);
      return prog.data;
    },
    enabled: !!user?.email,
  });

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="waypoint-label mb-1">Support</p>
          <h1 className="font-display text-2xl font-semibold">My Tickets</h1>
          <p className="text-sm text-muted-foreground">{tickets.length} tickets</p>
        </div>
        <button
          onClick={() => setOpenCreate(true)}
          className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          + New Ticket
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {tickets.length === 0 ? (
            <div className="corner-cut border border-border bg-card p-12 text-center text-sm text-muted-foreground">
              No tickets yet. Create one to get help.
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                onClick={() => loadDetail(t.id)}
                className="corner-cut border border-border bg-card p-4 hover:shadow-sm transition-shadow cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs text-muted-foreground">{t.ticket_number}</span>
                  <div className="flex gap-2">
                    <Badge className={STATUS_COLORS[t.status] ?? ''}>
                      {t.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                </div>
                <h3 className="font-semibold text-sm">{t.subject}</h3>
                <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                  <span className="capitalize">{t.category}</span>
                  <span>{new Date(t.created_at).toLocaleDateString()}</span>
                  {t.assignee_name && <span>Assigned: {t.assignee_name}</span>}
                </div>
              </div>
            ))
          )}
        </div>

        <div>{progData && <ProgressionBar data={progData} />}</div>
      </div>

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Support Ticket</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Subject *</label>
              <input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Category</label>
              <Select
                value={form.category}
                onValueChange={(v) => setForm({ ...form, category: v })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent portal={false}>
                  <SelectItem value="general">General</SelectItem>
                  <SelectItem value="support">Support</SelectItem>
                  <SelectItem value="billing">Billing</SelectItem>
                  <SelectItem value="technical">Technical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Priority</label>
              <Select
                value={form.priority}
                onValueChange={(v) => setForm({ ...form, priority: v })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent portal={false}>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={4}
                className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => setOpenCreate(false)}
              className="corner-cut border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => createMutation.mutate()}
              disabled={!form.subject || createMutation.isPending}
              className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {createMutation.isPending ? 'Submitting...' : 'Submit'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                  <DialogTitle>{detailTicket.subject}</DialogTitle>
                </div>
                <div className="flex gap-2 mt-1">
                  <Badge className={STATUS_COLORS[detailTicket.status] ?? ''}>
                    {detailTicket.status.replace(/_/g, ' ')}
                  </Badge>
                  <span className="text-xs text-muted-foreground capitalize">
                    {detailTicket.category}
                  </span>
                  {detailTicket.assignee_name && (
                    <span className="text-xs text-muted-foreground">
                      Assigned to: {detailTicket.assignee_name}
                    </span>
                  )}
                </div>
              </DialogHeader>

              {detailTicket.description && (
                <div className="bg-muted/30 p-3 rounded-lg text-sm mb-4">
                  {detailTicket.description}
                </div>
              )}

              <div className="flex-1 overflow-y-auto space-y-3 mb-4 max-h-60">
                {detailTicket.messages?.map(
                  (m: any) =>
                    !m.is_internal && (
                      <div key={m.id} className="p-3 rounded-lg text-sm bg-muted/30">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-xs">{m.author_name}</span>
                          <span className="text-[10px] text-muted-foreground">
                            {new Date(m.created_at).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-muted-foreground">{m.message}</div>
                      </div>
                    )
                )}
              </div>

              {detailTicket.status !== 'closed' && (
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
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

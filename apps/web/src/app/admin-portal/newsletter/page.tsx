'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/i18n';

export default function AdminNewsletterPage() {
  const { t } = useI18n();
  const tn = t.adminPortal.newsletter;
  const queryClient = useQueryClient();

  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['newsletter-stats'],
    queryFn: async () => {
      const res = await api.get('/newsletter/stats');
      return res.data;
    },
  });

  const { data: subscribers, isLoading: subscribersLoading } = useQuery({
    queryKey: ['newsletter-subscribers'],
    queryFn: async () => {
      const res = await api.get('/newsletter/subscribers');
      return res.data;
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (data: { subject: string; body_text: string; body_html: string }) => {
      const res = await api.post('/newsletter/send', data);
      return res.data;
    },
    onSuccess: () => {
      setMessage({ type: 'success', text: tn.sentSuccess });
      setSubject('');
      setBodyText('');
      setBodyHtml('');
      setShowConfirm(false);
      queryClient.invalidateQueries({ queryKey: ['newsletter-stats'] });
    },
    onError: (error: any) => {
      setMessage({ type: 'error', text: error?.response?.data?.detail || tn.sendFailed });
      setShowConfirm(false);
    },
  });

  const handleSend = () => {
    sendMutation.mutate({ subject, body_text: bodyText, body_html: bodyHtml });
  };

  const filteredSubscribers = subscribers?.filter(
    (sub: any) =>
      sub.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          {tn.communication}
        </p>
        <h1 className="text-2xl font-bold">{tn.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{tn.subtitle}</p>
      </div>

      <div className="space-y-8">
        {message && (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              message.type === 'success'
                ? 'bg-green-50 text-green-800 border border-green-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Compose Section */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">{tn.compose}</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">{tn.subject}</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={tn.subjectPlaceholder}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">{tn.bodyText}</label>
              <textarea
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder={tn.bodyTextPlaceholder}
                className="flex min-h-[120px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">{tn.bodyHtml}</label>
              <textarea
                value={bodyHtml}
                onChange={(e) => setBodyHtml(e.target.value)}
                placeholder={tn.bodyHtmlPlaceholder}
                className="flex min-h-[120px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>

            <button
              onClick={() => {
                if (!subject.trim() || !bodyText.trim()) {
                  setMessage({ type: 'error', text: tn.requiredFields });
                  return;
                }
                setShowConfirm(true);
              }}
              className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              disabled={sendMutation.isPending}
            >
              {sendMutation.isPending ? tn.sending : tn.sendToAll}
            </button>
          </div>
        </div>

        {/* Confirmation Dialog */}
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="rounded-xl border border-border bg-card p-6 w-full max-w-md shadow-lg">
              <h3 className="text-lg font-semibold mb-2">{tn.confirmTitle}</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {tn.confirmDescA}{' '}
                <span className="font-medium text-foreground">{stats?.total_subscribers ?? 0}</span>{' '}
                {tn.confirmDescB}
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowConfirm(false)}
                  className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-accent"
                >
                  {tn.cancel}
                </button>
                <button
                  onClick={handleSend}
                  className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  {tn.confirmSend}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Subscribers Section */}
        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">{tn.subscribers}</h2>
            <span className="text-sm text-muted-foreground">
              {statsLoading ? tn.loading : `${stats?.total_subscribers ?? 0} ${tn.totalSuffix}`}
            </span>
          </div>

          <div className="mb-4">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tn.searchPlaceholder}
              className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          {subscribersLoading ? (
            <p className="text-sm text-muted-foreground">{tn.loadingSubs}</p>
          ) : filteredSubscribers?.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tn.noSubs}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground">
                      {tn.email}
                    </th>
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground">
                      {tn.name}
                    </th>
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground">
                      {tn.status}
                    </th>
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground">
                      {tn.subscribedOn}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubscribers?.map((sub: any) => (
                    <tr key={sub.id} className="border-b border-border last:border-0">
                      <td className="py-3 px-4">{sub.email}</td>
                      <td className="py-3 px-4">{sub.full_name || '—'}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            sub.is_active
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {sub.is_active ? tn.active : tn.inactive}
                        </span>
                      </td>
                      <td className="py-3 px-4">{new Date(sub.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

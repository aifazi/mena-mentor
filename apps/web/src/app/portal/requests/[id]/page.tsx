'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/stores/auth-store';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  sender_id: string;
  content: string;
  sent_at: string;
  read_at: string | null;
}

interface Thread {
  id: string;
  lead_id: string | null;
  participants: { id: string; full_name: string; email: string }[];
}

export default function CustomerRequestChatPage() {
  const params = useParams();
  const leadId = params.id as string;
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const tc = t.customerPortal.chat;
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');

  const { data: threads } = useQuery({
    queryKey: ['customer', 'threads'],
    queryFn: () => api.get<Thread[]>('/messages/threads').then((r) => r.data),
  });

  const thread = threads?.find((th) => th.lead_id === leadId) ?? null;
  const threadId = thread?.id ?? null;

  const { data: messages, isLoading: messagesLoading } = useQuery({
    queryKey: ['thread-messages', threadId],
    queryFn: () => api.get<Message[]>(`/messages/threads/${threadId}/messages`).then((r) => r.data),
    enabled: !!threadId,
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      api.post(`/messages/threads/${threadId}/messages`, { content }),
    onSuccess: () => {
      setDraft('');
      queryClient.invalidateQueries({ queryKey: ['thread-messages', threadId] });
    },
  });

  const participantName = (senderId: string) =>
    thread?.participants.find((p) => p.id === senderId)?.full_name ?? tc.you;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !threadId || sendMutation.isPending) return;
    sendMutation.mutate(content);
  };

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto flex flex-col h-full">
      <Link
        href="/portal/requests"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-4"
      >
        &larr; {tc.back}
      </Link>

      <h1 className="font-display text-2xl font-semibold mb-4">{tc.title}</h1>

      {!thread ? (
        <div className="py-16 text-center text-sm text-muted-foreground border border-dashed border-border corner-cut">
          {tc.noThread}
        </div>
      ) : (
        <>
          <div className="flex-1 space-y-3 mb-4 min-h-[300px]">
            {messagesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-muted animate-pulse corner-cut" />
                ))}
              </div>
            ) : !messages || messages.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">{tc.empty}</p>
            ) : (
              messages.map((m) => {
                const isOwn = m.sender_id === user?.id;
                return (
                  <div
                    key={m.id}
                    className={cn('flex flex-col', isOwn ? 'items-end' : 'items-start')}
                  >
                    <div
                      className={cn(
                        'corner-cut px-4 py-2.5 max-w-[80%] text-sm',
                        isOwn
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-card border border-border text-foreground'
                      )}
                    >
                      {m.content}
                    </div>
                    <span className="text-2xs text-muted-foreground mt-1">
                      {isOwn ? tc.you : participantName(m.sender_id)} ·{' '}
                      {new Date(m.sent_at).toLocaleString(locale === 'ar' ? 'ar-AE' : 'en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-border pt-4"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={tc.placeholder}
              className="flex-1 h-11 px-4 corner-cut bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sendMutation.isPending}
              className="corner-cut inline-flex items-center justify-center bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {sendMutation.isPending ? tc.sending : tc.send}
            </button>
          </form>
        </>
      )}
    </div>
  );
}

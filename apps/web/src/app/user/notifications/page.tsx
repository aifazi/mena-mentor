'use client';

import { useEffect } from 'react';
import { cn } from '@/lib/utils';
import { useNotifications } from '@/stores/notification-store';
import { useI18n } from '@/i18n';

export default function UserNotificationsPage() {
  const {
    notifications,
    unreadCount,
    fetch: fetchNotifications,
    markRead,
    markAllRead,
    isLoading,
  } = useNotifications();
  const { t } = useI18n();
  const tn = t.userPortal.notifications;

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
            {t.userPortal.account}
          </p>
          <h1 className="text-2xl font-bold">{tn.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {unreadCount > 0 ? `${unreadCount} ${tn.unread}` : tn.allCaughtUp}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
          >
            {tn.markAllRead}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-muted/50 animate-pulse" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-20">
          <svg
            className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
            />
          </svg>
          <p className="text-sm text-muted-foreground">{tn.empty}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <button
              key={n.id}
              onClick={() => markRead(n.id)}
              className={cn(
                'w-full text-left rounded-xl border border-border bg-card p-5 transition-all hover:bg-muted/50',
                !n.read_at && 'border-amber-500/30'
              )}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium mb-1">{n.title}</div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{n.message}</p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  {!n.read_at && <span className="w-2 h-2 rounded-full bg-amber-500" />}
                  <span className="text-2xs text-muted-foreground">
                    {new Date(n.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

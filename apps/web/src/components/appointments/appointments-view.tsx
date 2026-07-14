'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';

interface Appointment {
  id: string;
  consultant_id: string;
  consultant_name?: string | null;
  customer_name?: string | null;
  service_type?: string | null;
  appointment_date: string; // YYYY-MM-DD
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  type?: string | null;
  status: string;
  notes?: string | null;
  meeting_url?: string | null;
}

const STATUS_CLASS: Record<string, string> = {
  booked: 'text-primary',
  pending: 'text-amber-500',
  completed: 'text-muted-foreground',
  cancelled: 'text-destructive',
};

function formatDayLabel(dateStr: string, locale: string) {
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString(locale === 'ar' ? 'ar-AE' : undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Shared appointments calendar/list view. Rendered inside both the
 * admin portal and the customer/consultant portal -- each just wraps
 * this component in its own page, rather than one page dynamically
 * importing another page (the previous pattern).
 */
export function AppointmentsView() {
  const { t, locale } = useI18n();
  const ta = t.appointments;
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const filterLabel = (s: string) => (ta.filters as Record<string, string>)[s] ?? s;
  const statusLabel = (s: string) => (ta.statusLabels as Record<string, string>)[s] ?? s;

  const { data, isLoading } = useQuery({
    queryKey: ['appointments'],
    queryFn: () => api.get<Appointment[]>('/appointments/'),
  });

  const appointments: Appointment[] = data?.data ?? [];

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return appointments;
    return appointments.filter((a) => a.status === statusFilter);
  }, [appointments, statusFilter]);

  const grouped = useMemo(() => {
    const groups: Record<string, Appointment[]> = {};
    for (const apt of filtered) {
      (groups[apt.appointment_date] ??= []).push(apt);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <p className="waypoint-label mb-1">{ta.main}</p>
          <h1 className="font-display text-2xl font-semibold">{ta.title}</h1>
          <p className="text-sm text-muted-foreground">
            {appointments.length} {ta.total}
          </p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {['all', 'booked', 'pending', 'completed', 'cancelled'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={cn(
                'corner-cut px-3 py-1.5 text-xs font-mono uppercase tracking-wide transition-colors border',
                statusFilter === s
                  ? 'bg-primary/10 text-primary border-primary/25'
                  : 'text-muted-foreground border-border hover:bg-muted'
              )}
            >
              {filterLabel(s)}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="corner-cut border border-border p-4">
              <Skeleton className="h-4 w-40 mb-2" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="py-16 text-center text-sm text-muted-foreground border border-dashed border-border corner-cut">
          {ta.empty}
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([date, dayAppointments]) => (
            <div key={date}>
              <div className="waypoint-label mb-3">{formatDayLabel(date, locale)}</div>
              <div className="space-y-2.5">
                {dayAppointments
                  .sort((a, b) => a.start_time.localeCompare(b.start_time))
                  .map((apt) => {
                    const statusClass = STATUS_CLASS[apt.status] ?? 'text-muted-foreground';
                    const person = apt.customer_name || apt.consultant_name || ta.appointment;
                    return (
                      <div
                        key={apt.id}
                        className="corner-cut border border-border bg-card p-4 flex items-center justify-between gap-4 hover:border-primary/25 transition-colors"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="font-mono text-xs text-muted-foreground shrink-0 w-24">
                            {apt.start_time} \u2013 {apt.end_time}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{person}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {apt.service_type ?? apt.type ?? ta.consultation}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {apt.meeting_url && apt.status === 'booked' && (
                            <a
                              href={apt.meeting_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="corner-cut flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-primary/10 text-primary border border-primary/25 hover:bg-primary/20 transition-colors"
                            >
                              <svg
                                className="w-3.5 h-3.5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2}
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
                                />
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                                />
                              </svg>
                              Join
                            </a>
                          )}
                          <div className={cn('status-tag shrink-0', statusClass)}>
                            {statusLabel(apt.status)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

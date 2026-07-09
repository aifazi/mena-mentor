'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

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
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  booked: { label: 'Confirmed', className: 'text-primary' },
  pending: { label: 'Pending', className: 'text-amber-500' },
  completed: { label: 'Completed', className: 'text-muted-foreground' },
  cancelled: { label: 'Cancelled', className: 'text-destructive' },
};

function formatDayLabel(dateStr: string) {
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

/**
 * Shared appointments calendar/list view. Rendered inside both the
 * admin portal and the customer/consultant portal -- each just wraps
 * this component in its own page, rather than one page dynamically
 * importing another page (the previous pattern).
 */
export function AppointmentsView() {
  const [statusFilter, setStatusFilter] = useState<string>('all');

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
          <p className="waypoint-label mb-1">Main</p>
          <h1 className="font-display text-2xl font-semibold">Appointments</h1>
          <p className="text-sm text-muted-foreground">{appointments.length} total</p>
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
              {s}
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
          No appointments found.
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([date, dayAppointments]) => (
            <div key={date}>
              <div className="waypoint-label mb-3">{formatDayLabel(date)}</div>
              <div className="space-y-2.5">
                {dayAppointments
                  .sort((a, b) => a.start_time.localeCompare(b.start_time))
                  .map((apt) => {
                    const meta = STATUS_META[apt.status] ?? { label: apt.status, className: 'text-muted-foreground' };
                    const person = apt.customer_name || apt.consultant_name || 'Appointment';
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
                              {apt.service_type ?? apt.type ?? 'Consultation'}
                            </p>
                          </div>
                        </div>
                        <div className={cn('status-tag shrink-0', meta.className)}>{meta.label}</div>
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

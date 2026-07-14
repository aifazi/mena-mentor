'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';
import { useAuth } from '@/stores/auth-store';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

const FIELD_MAP: Record<string, string> = {
  revenue: 'revenue_today',
  leads: 'new_leads_today',
  appointments: 'appointments_today',
  tasks: 'open_tasks',
  tickets: 'open_tickets',
};

const STAT_META = [
  {
    key: 'revenue',
    labelKey: 'revenue',
    icon: '💰',
    color: 'hsl(var(--primary))',
    bg: 'hsl(var(--primary) / 0.1)',
    format: (v: number) => `AED ${v.toLocaleString()}`,
  },
  {
    key: 'leads',
    labelKey: 'newLeads',
    icon: '📋',
    color: 'hsl(var(--muted-foreground))',
    bg: 'hsl(var(--muted-foreground) / 0.08)',
    format: (v: number) => String(v),
  },
  {
    key: 'tickets',
    labelKey: 'openTickets',
    icon: '🎫',
    color: 'hsl(var(--primary))',
    bg: 'hsl(var(--primary) / 0.1)',
    format: (v: number) => String(v),
  },
  {
    key: 'appointments',
    labelKey: 'appointmentsToday',
    icon: '📅',
    color: 'hsl(var(--muted-foreground))',
    bg: 'hsl(var(--muted-foreground) / 0.08)',
    format: (v: number) => String(v),
  },
  {
    key: 'tasks',
    labelKey: 'openTasks',
    icon: '✅',
    color: 'hsl(var(--muted-foreground))',
    bg: 'hsl(var(--muted-foreground) / 0.08)',
    format: (v: number) => String(v),
  },
] as const;

export default function AdminPortalDashboard() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSuperAdmin = user?.roles?.includes('super_admin');
  const td = t.adminPortal.dashboard;
  const STAT_CARDS = STAT_META.map((c) => ({ ...c, label: td[c.labelKey as keyof typeof td] }));
  const stageLabel = (s: string) =>
    (t.statuses.leadStages as Record<string, string>)[s] ?? s?.replace('_', ' ');

  const { data: rawStats, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => api.get('/admin/dashboard').then((r) => r.data),
    staleTime: 30000,
  });

  const stats = rawStats
    ? Object.fromEntries(
        Object.entries(FIELD_MAP).map(([key, field]) => [
          key,
          (rawStats as Record<string, any>)[field] ?? 0,
        ])
      )
    : undefined;

  const { data: leads } = useQuery({
    queryKey: ['admin-leads'],
    queryFn: () => api.get('/leads/').then((r) => r.data),
    staleTime: 15000,
  });

  const { data: appointments } = useQuery({
    queryKey: ['admin-appointments'],
    queryFn: () => api.get('/appointments/').then((r) => r.data),
    staleTime: 15000,
  });

  const { data: mockDataStatus, refetch: refetchMockStatus } = useQuery({
    queryKey: ['mock-data-status'],
    queryFn: () => api.get('/admin/mock-data').then((r) => r.data),
    enabled: isSuperAdmin,
    staleTime: 30000,
  });

  const seedMutation = useMutation({
    mutationFn: () => api.post('/admin/mock-data/seed'),
    onSuccess: () => {
      refetchMockStatus();
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => api.post('/admin/mock-data/clear'),
    onSuccess: () => {
      refetchMockStatus();
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
  });

  const today = new Date().toLocaleDateString(locale === 'ar' ? 'ar-AE' : 'en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <motion.div
      className="p-6 lg:p-10 max-w-7xl mx-auto"
      variants={container}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div variants={item} className="mb-10">
        <p className="waypoint-label mb-1.5">{td.overview}</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{td.title}</h1>
        <p className="text-sm text-muted-foreground mt-1.5">{today}</p>
      </motion.div>

      {/* Stat Cards */}
      <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {STAT_CARDS.map((card) => (
          <motion.div
            key={card.key}
            className="portal-card relative p-6 overflow-hidden"
            whileHover={{ y: -3 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <div
              className="absolute top-0 left-0 right-0 h-[3px]"
              style={{ background: card.color }}
            />
            <div className="flex items-start justify-between mb-3">
              <span className="waypoint-label leading-tight">{card.label}</span>
              <span
                className="corner-cut w-8 h-8 flex items-center justify-center text-sm shrink-0"
                style={{ background: card.bg }}
              >
                {card.icon}
              </span>
            </div>
            {isLoading ? (
              <div className="h-8 w-20 bg-muted animate-pulse corner-cut" />
            ) : (
              <motion.div
                className="font-display text-2xl font-semibold tracking-tight"
                style={{ color: card.color }}
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.15, type: 'spring', stiffness: 200 }}
              >
                {card.format(stats?.[card.key] ?? 0)}
              </motion.div>
            )}
          </motion.div>
        ))}
      </motion.div>

      <motion.div variants={item} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Leads */}
        <div className="portal-card overflow-hidden">
          <div className="px-6 py-4 border-b border-border flex items-center justify-between">
            <span className="waypoint-label">{td.recentLeads}</span>
            <Link
              href="/admin-portal/leads"
              className="text-xs text-primary hover:opacity-70 transition-opacity font-medium"
            >
              {td.viewAll} →
            </Link>
          </div>
          <div className="p-4">
            {leads?.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">{td.noLeads}</p>
            ) : (
              <div>
                {(leads || []).slice(0, 5).map((lead: any, i: number) => (
                  <motion.div
                    key={lead.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center justify-between px-2 py-3 corner-cut hover:bg-muted/60 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {lead.contact_name || td.anonymous}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {lead.business_activity || lead.source}
                      </p>
                    </div>
                    <span
                      className={`status-tag capitalize ${
                        lead.stage === 'new_lead'
                          ? 'text-muted-foreground'
                          : lead.stage === 'won'
                            ? 'text-primary'
                            : 'text-muted-foreground'
                      }`}
                    >
                      {stageLabel(lead.stage)}
                    </span>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Appointments */}
        <div className="portal-card overflow-hidden">
          <div className="px-6 py-4 border-b border-border flex items-center justify-between">
            <span className="waypoint-label">{td.upcomingAppointments}</span>
            <Link
              href="/admin-portal/appointments"
              className="text-xs text-primary hover:opacity-70 transition-opacity font-medium"
            >
              {td.viewAll} →
            </Link>
          </div>
          <div className="p-4">
            {!appointments || appointments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">{td.noAppointments}</p>
            ) : (
              <div>
                {appointments.slice(0, 5).map((apt: any, i: number) => (
                  <motion.div
                    key={apt.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center justify-between px-2 py-3 corner-cut hover:bg-muted/60 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {apt.consultant_name || td.unassigned}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {apt.service_type || apt.type}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-mono font-medium">
                        {apt.start_time?.slice(0, 5)} - {apt.end_time?.slice(0, 5)}
                      </p>
                      <p className="text-xs text-muted-foreground">{apt.appointment_date}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {isSuperAdmin && (
        <motion.div variants={item} className="mt-8">
          <div className="portal-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold tracking-tight">Mock Data</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {mockDataStatus?.has_mock_data
                    ? 'Mock data is currently loaded in the system.'
                    : 'No mock data loaded. Seed to populate demo entities.'}
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    seedMutation.mutate();
                  }}
                  disabled={seedMutation.isPending || mockDataStatus?.has_mock_data}
                  className="btn-primary text-sm px-5 py-2 disabled:opacity-40"
                >
                  {seedMutation.isPending ? 'Seeding...' : 'Enable'}
                </button>
                <button
                  onClick={() => {
                    clearMutation.mutate();
                  }}
                  disabled={clearMutation.isPending || !mockDataStatus?.has_mock_data}
                  className="btn-secondary text-sm px-5 py-2 disabled:opacity-40"
                >
                  {clearMutation.isPending ? 'Clearing...' : 'Disable'}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}

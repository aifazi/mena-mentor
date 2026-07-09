'use client';

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

const STAT_CARDS = [
  { key: 'revenue', label: 'Revenue (Today)', icon: '💰', color: 'hsl(var(--primary))', bg: 'hsl(var(--primary) / 0.1)', format: (v: number) => `AED ${v.toLocaleString()}` },
  { key: 'leads', label: 'New Leads', icon: '📋', color: 'hsl(var(--muted-foreground))', bg: 'hsl(var(--muted-foreground) / 0.08)', format: (v: number) => String(v) },
  { key: 'appointments', label: 'Appointments Today', icon: '📅', color: 'hsl(var(--primary))', bg: 'hsl(var(--primary) / 0.1)', format: (v: number) => String(v) },
  { key: 'tasks', label: 'Open Tasks', icon: '✅', color: 'hsl(var(--muted-foreground))', bg: 'hsl(var(--muted-foreground) / 0.08)', format: (v: number) => String(v) },
];

export default function AdminPortalDashboard() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => api.get('/admin/dashboard/stats').then((r) => r.data),
    staleTime: 30000,
  });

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

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <motion.div
      className="p-6 lg:p-10 max-w-7xl mx-auto"
      variants={container}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div variants={item} className="mb-10">
        <p className="waypoint-label mb-1.5">Overview</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Admin Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1.5">{today}</p>
      </motion.div>

      {/* Stat Cards */}
      <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {STAT_CARDS.map((card) => (
          <motion.div
            key={card.key}
            className="portal-card relative p-6 overflow-hidden"
            whileHover={{ y: -3 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <div className="absolute top-0 left-0 right-0 h-[3px]" style={{ background: card.color }} />
            <div className="flex items-start justify-between mb-3">
              <span className="waypoint-label leading-tight">{card.label}</span>
              <span className="corner-cut w-8 h-8 flex items-center justify-center text-sm shrink-0" style={{ background: card.bg }}>{card.icon}</span>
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
            <span className="waypoint-label">Recent Leads</span>
            <a href="/admin-portal/leads" className="text-xs text-primary hover:opacity-70 transition-opacity font-medium">View all →</a>
          </div>
          <div className="p-4">
            {leads?.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No leads yet</p>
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
                      <p className="text-sm font-medium text-foreground">{lead.contact_name || 'Anonymous'}</p>
                      <p className="text-xs text-muted-foreground">{lead.business_activity || lead.source}</p>
                    </div>
                    <span className={`status-tag capitalize ${
                      lead.stage === 'new_lead' ? 'text-muted-foreground' :
                      lead.stage === 'won' ? 'text-primary' :
                      'text-muted-foreground'
                    }`}>
                      {lead.stage?.replace('_', ' ')}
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
            <span className="waypoint-label">Upcoming Appointments</span>
            <a href="/admin-portal/appointments" className="text-xs text-primary hover:opacity-70 transition-opacity font-medium">View all →</a>
          </div>
          <div className="p-4">
            {(!appointments || appointments.length === 0) ? (
              <p className="text-sm text-muted-foreground text-center py-8">No upcoming appointments</p>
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
                      <p className="text-sm font-medium text-foreground">{apt.consultant_name || 'Unassigned'}</p>
                      <p className="text-xs text-muted-foreground">{apt.service_type || apt.type}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-mono font-medium">{apt.start_time?.slice(0, 5)} - {apt.end_time?.slice(0, 5)}</p>
                      <p className="text-xs text-muted-foreground">{apt.appointment_date}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

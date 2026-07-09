'use client';

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useAuth } from '@/stores/auth-store';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

export default function CustomerPortalDashboard() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const td = t.customerPortal.dashboard;
  const docStatusLabel = (s: string) =>
    (t.statuses.docStatus as Record<string, string>)[s] ?? t.statuses.docStatus.uploaded;

  const { data: documents, isLoading: docsLoading } = useQuery({
    queryKey: ['customer-documents'],
    queryFn: () => api.get('/documents/').then((r) => r.data),
    staleTime: 30000,
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ['customer-invoices'],
    queryFn: () => api.get('/invoices/').then((r) => r.data),
    staleTime: 30000,
  });

  const { data: appointments } = useQuery({
    queryKey: ['customer-appointments'],
    queryFn: () => api.get('/appointments/').then((r) => r.data),
    staleTime: 30000,
  });

  const today = new Date().toLocaleDateString(locale === 'ar' ? 'ar-AE' : 'en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const stats = [
    {
      label: td.documents,
      value: documents?.length,
      loading: docsLoading,
      accent: 'hsl(var(--primary))',
      bg: 'hsl(var(--primary) / 0.1)',
    },
    {
      label: td.invoices,
      value: invoices?.length,
      loading: invoicesLoading,
      accent: 'hsl(var(--muted-foreground))',
      bg: 'hsl(var(--muted-foreground) / 0.08)',
    },
    {
      label: td.appointments,
      value: appointments?.length,
      loading: false,
      accent: 'hsl(var(--primary))',
      bg: 'hsl(var(--primary) / 0.1)',
    },
  ];

  return (
    <motion.div
      className="p-6 lg:p-10 max-w-7xl mx-auto"
      variants={container}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div variants={item} className="mb-10">
        <p className="waypoint-label mb-1.5">{td.welcomeBack}</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {user?.full_name || 'Customer'}
        </h1>
        <p className="text-sm text-muted-foreground mt-1.5">{today}</p>
      </motion.div>

      {/* Quick Stats */}
      <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {stats.map((s) => (
          <motion.div
            key={s.label}
            className="portal-card p-6"
            whileHover={{ y: -3 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="waypoint-label">{s.label}</span>
              <span
                className="corner-cut w-8 h-8 flex items-center justify-center"
                style={{ background: s.bg }}
              >
                <span
                  className="w-1.5 h-1.5"
                  style={{ background: s.accent, transform: 'rotate(45deg)' }}
                />
              </span>
            </div>
            {s.loading ? (
              <div className="h-8 w-14 bg-muted animate-pulse corner-cut" />
            ) : (
              <motion.div
                className="font-display text-3xl font-semibold tracking-tight"
                style={{ color: s.accent }}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.15, type: 'spring', stiffness: 200 }}
              >
                {s.value ?? 0}
              </motion.div>
            )}
          </motion.div>
        ))}
      </motion.div>

      {/* Recent Documents */}
      <motion.div variants={item} className="portal-card mb-6 overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <span className="waypoint-label">{td.recentDocuments}</span>
          <a
            href="/portal/documents"
            className="text-xs text-primary hover:opacity-70 transition-opacity font-medium"
          >
            {td.viewAll} →
          </a>
        </div>
        <div className="p-4">
          {!documents || documents.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{td.noDocuments}</p>
          ) : (
            <div>
              {documents.slice(0, 5).map((doc: any, i: number) => (
                <motion.div
                  key={doc.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between px-2 py-3 corner-cut hover:bg-muted/60 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="corner-cut w-9 h-9 flex items-center justify-center text-sm bg-primary/10">
                      📄
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {doc.file_name || doc.document_type}
                      </p>
                      <p className="text-xs text-muted-foreground">{doc.document_type}</p>
                    </div>
                  </div>
                  <span
                    className={`status-tag ${
                      doc.status === 'approved'
                        ? 'text-primary'
                        : doc.status === 'pending'
                          ? 'text-amber-500'
                          : 'text-muted-foreground'
                    }`}
                  >
                    {doc.status ? docStatusLabel(doc.status) : t.statuses.docStatus.uploaded}
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </motion.div>

      {/* Upcoming Appointments */}
      <motion.div variants={item} className="portal-card overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <span className="waypoint-label">{td.upcomingAppointments}</span>
          <a
            href="/portal/appointments"
            className="text-xs text-primary hover:opacity-70 transition-opacity font-medium"
          >
            {td.bookNew} →
          </a>
        </div>
        <div className="p-4">
          {!appointments || appointments.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{td.noAppointments}</p>
          ) : (
            <div>
              {appointments.slice(0, 3).map((apt: any, i: number) => (
                <motion.div
                  key={apt.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between px-2 py-3 corner-cut hover:bg-muted/60 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {apt.consultant_name || td.consultant}
                    </p>
                    <p className="text-xs text-muted-foreground">{apt.service_type || apt.type}</p>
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
      </motion.div>
    </motion.div>
  );
}

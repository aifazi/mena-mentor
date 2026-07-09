'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';

interface LeadDetail {
  id: string;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  business_activity?: string | null;
  nationality?: string | null;
  preferred_emirate?: string | null;
  budget_range?: string | null;
  timeline?: string | null;
  number_of_shareholders?: number | null;
  number_of_employees?: number | null;
  visa_required?: string | null;
  office_requirement?: string | null;
  stage: string;
  source: string;
  score: number;
  assigned_consultant_id?: string | null;
  created_at: string;
}

const stageColors: Record<string, string> = {
  new_lead: 'text-muted-foreground',
  assigned: 'text-amber-500',
  contacted: 'text-primary',
  qualified: 'text-primary',
  proposal_sent: 'text-primary',
  negotiation: 'text-amber-500',
  won: 'text-primary',
  lost: 'text-destructive',
};

export default function AdminLeadDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const { t, locale } = useI18n();
  const tl = t.adminPortal.leadDetail;
  const stageLabel = (s: string) =>
    (t.statuses.leadStages as Record<string, string>)[s] ?? s.replace(/_/g, ' ');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'lead', id],
    queryFn: () => api.get<LeadDetail>(`/leads/${id}`).then((r) => r.data),
  });

  const dash = tl.notProvided;
  const fmtDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString(locale === 'ar' ? 'ar-AE' : 'en-US') : dash;

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      <Link
        href="/admin-portal/leads"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-6"
      >
        &larr; {tl.back}
      </Link>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : isError || !data ? (
        <div className="py-16 text-center">
          <h1 className="text-xl font-bold mb-2">{tl.notFound}</h1>
          <p className="text-sm text-muted-foreground">{tl.notFoundDesc}</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold">
                {data.contact_name || tl.notProvided}
              </h1>
              <p className="text-sm text-muted-foreground">{data.contact_email || dash}</p>
            </div>
            <Badge className={stageColors[data.stage] ?? ''}>{stageLabel(data.stage)}</Badge>
          </div>

          {/* Contact Information */}
          <div className="corner-cut border border-border bg-card p-6">
            <h2 className="waypoint-label mb-4">{tl.contactInfo}</h2>
            <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
              <Row label={tl.name} value={data.contact_name || dash} />
              <Row label={tl.email} value={data.contact_email || dash} />
              <Row label={tl.phone} value={data.contact_phone || dash} />
              <Row label={tl.source} value={data.source || dash} />
              <Row
                label={tl.assignedTo}
                value={
                  data.assigned_consultant_id
                    ? data.assigned_consultant_id.slice(0, 8)
                    : tl.unassigned
                }
              />
              <Row label={tl.created} value={fmtDate(data.created_at)} />
            </dl>
          </div>

          {/* Business Details */}
          <div className="corner-cut border border-border bg-card p-6">
            <h2 className="waypoint-label mb-4">{tl.businessDetails}</h2>
            <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
              <Row label={tl.businessActivity} value={data.business_activity || dash} />
              <Row label={tl.nationality} value={data.nationality || dash} />
              <Row label={tl.preferredEmirate} value={data.preferred_emirate || dash} />
              <Row label={tl.budgetRange} value={data.budget_range || dash} />
              <Row label={tl.timeline} value={data.timeline || dash} />
              <Row label={tl.visaRequired} value={data.visa_required || dash} />
              <Row label={tl.officeRequirement} value={data.office_requirement || dash} />
              <Row
                label={tl.shareholders}
                value={data.number_of_shareholders?.toString() ?? dash}
              />
              <Row label={tl.employees} value={data.number_of_employees?.toString() ?? dash} />
              <Row label={tl.score} value={data.score?.toString() ?? dash} />
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/50 pb-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-end">{value}</dd>
    </div>
  );
}

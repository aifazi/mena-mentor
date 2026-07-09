'use client';

import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';

interface Lead {
  id: string;
  contact_name: string;
  contact_email: string;
  business_activity?: string;
  stage: string;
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

export default function PortalRequestsPage() {
  const router = useRouter();
  const { t } = useI18n();
  const tr = t.customerPortal.requests;
  const stageLabel = (s: string) =>
    (t.statuses.leadStages as Record<string, string>)[s] ?? s.replace(/_/g, ' ');

  const { data: leadsData, isLoading } = useQuery({
    queryKey: ['customer', 'leads'],
    queryFn: () => api.get('/leads/'),
  });

  const leads: Lead[] = leadsData?.data?.leads ?? leadsData?.data ?? [];

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="waypoint-label mb-1">{tr.main}</p>
        <h1 className="font-display text-2xl font-semibold">{tr.title}</h1>
        <p className="text-sm text-muted-foreground">
          {leads.length} {tr.totalRequests}
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="corner-cut border border-border p-4">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-6 w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : leads.length === 0 ? (
        <div className="py-12 text-center text-sm text-muted-foreground">{tr.empty}</div>
      ) : (
        <div className="space-y-3">
          {leads.map((lead) => (
            <div
              key={lead.id}
              className="corner-cut border border-border bg-card p-4 hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-foreground">{lead.contact_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {lead.business_activity ?? tr.businessSetupRequest}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(lead.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={stageColors[lead.stage] ?? ''}>{stageLabel(lead.stage)}</Badge>
                  <button
                    onClick={() => router.push(`/portal/requests/${lead.id}`)}
                    className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                  >
                    {tr.chat}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

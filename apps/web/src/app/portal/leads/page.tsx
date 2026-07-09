'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

export default function ConsultantLeadsPage() {
  const { t } = useI18n();
  const tl = t.customerPortal.leads;
  const stageLabel = (s: string) =>
    (t.statuses.leadStages as Record<string, string>)[s] ?? s?.replace('_', ' ');
  const { data: leads, isLoading } = useQuery({
    queryKey: ['consultant-leads'],
    queryFn: () => api.get('/leads/?mine=true').then((r) => r.data),
    staleTime: 15000,
  });

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          {tl.main}
        </p>
        <h1 className="text-2xl font-bold">{tl.title}</h1>
      </div>
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {(leads || []).map((lead: any) => (
            <div key={lead.id} className="p-4 rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{lead.contact_name || tl.anonymous}</p>
                  <p className="text-sm text-muted-foreground">
                    {lead.contact_email || lead.source}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                    lead.stage === 'new_lead'
                      ? 'bg-blue-100 text-blue-700 border-blue-200'
                      : lead.stage === 'won'
                        ? 'bg-green-100 text-green-700 border-green-200'
                        : 'bg-muted text-muted-foreground border-border'
                  }`}
                >
                  {stageLabel(lead.stage)}
                </span>
              </div>
            </div>
          ))}
          {(!leads || leads.length === 0) && (
            <p className="text-center text-muted-foreground py-12">{tl.empty}</p>
          )}
        </div>
      )}
    </div>
  );
}

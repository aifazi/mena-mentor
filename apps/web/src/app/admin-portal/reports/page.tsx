'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useI18n } from '@/i18n';

export default function AdminReportsPage() {
  const { t } = useI18n();
  const tr = t.adminPortal.reports;
  const { data: leadReport, isLoading } = useQuery({
    queryKey: ['lead-report'],
    queryFn: () => api.get('/reports/lead-report').then((r) => r.data),
  });

  const { data: revenueReport } = useQuery({
    queryKey: ['revenue-report'],
    queryFn: () => api.get('/reports/revenue-report').then((r) => r.data),
  });

  const { data: consultantPerf } = useQuery({
    queryKey: ['consultant-performance'],
    queryFn: () => api.get('/reports/consultant-performance').then((r) => r.data),
  });

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          {tr.management}
        </p>
        <h1 className="text-2xl font-bold">{tr.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{tr.subtitle}</p>
      </div>

      <Tabs defaultValue="leads">
        <TabsList className="mb-6">
          <TabsTrigger value="leads">{tr.tabs.leads}</TabsTrigger>
          <TabsTrigger value="revenue">{tr.tabs.revenue}</TabsTrigger>
          <TabsTrigger value="consultants">{tr.tabs.consultants}</TabsTrigger>
        </TabsList>

        <TabsContent value="leads">
          {isLoading ? (
            <div className="grid sm:grid-cols-3 gap-4 mb-6">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : !leadReport ? (
            <p className="text-sm text-muted-foreground text-center py-12">{tr.noLeadData}</p>
          ) : (
            <>
              <div className="grid sm:grid-cols-3 gap-4 mb-6">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-normal text-muted-foreground">
                      {tr.totalLeads}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{leadReport.total_leads ?? 0}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-normal text-muted-foreground">
                      {tr.converted}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{leadReport.converted_leads ?? 0}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-normal text-muted-foreground">
                      {tr.conversionRate}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-green-500">
                      {((leadReport.conversion_rate ?? 0) * 100).toFixed(1)}%
                    </div>
                  </CardContent>
                </Card>
              </div>

              {leadReport.by_stage && (
                <Card>
                  <CardHeader>
                    <CardTitle>{tr.leadsByStage}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {Object.entries(leadReport.by_stage).map(([stage, count]: [string, any]) => (
                        <div key={stage}>
                          <div className="flex justify-between text-xs text-muted-foreground mb-1">
                            <span className="capitalize">{stage}</span>
                            <span>{count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-border overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-all"
                              style={{ width: `${(count / leadReport.total_leads) * 100}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {leadReport.by_source && (
                <Card className="mt-4">
                  <CardHeader>
                    <CardTitle>{tr.leadsBySource}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {Object.entries(leadReport.by_source).map(
                        ([source, data]: [string, any]) => (
                          <div
                            key={source}
                            className="p-4 rounded-xl border border-border bg-card text-center"
                          >
                            <div className="text-sm font-semibold capitalize">{source}</div>
                            <div className="text-2xl font-bold text-primary">{data.count}</div>
                          </div>
                        )
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="revenue">
          {!revenueReport ? (
            <p className="text-sm text-muted-foreground text-center py-12">{tr.noRevenueData}</p>
          ) : (
            <div className="grid sm:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-normal text-muted-foreground">
                    {tr.totalRevenue}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">
                    AED {((revenueReport as any).total_revenue ?? 0).toLocaleString()}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="consultants">
          {!consultantPerf ? (
            <p className="text-sm text-muted-foreground text-center py-12">{tr.noConsultantData}</p>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{tr.consultantPerformance}</CardTitle>
              </CardHeader>
              <CardContent>
                {(consultantPerf as any).consultants?.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">{tr.noData}</p>
                ) : (
                  <div className="space-y-3">
                    {(consultantPerf as any).consultants?.map((c: any, i: number) => (
                      <div
                        key={i}
                        className="flex items-center justify-between py-2.5 border-b border-border/50 last:border-0"
                      >
                        <div className="text-sm font-medium">{c.name || `Consultant ${i + 1}`}</div>
                        <div className="text-sm text-muted-foreground">
                          {c.leads_processed ?? 0} {tr.leadsWord} · {c.conversions ?? 0}{' '}
                          {tr.conversionsWord}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

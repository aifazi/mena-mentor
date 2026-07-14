'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';

interface Lead {
  id: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  business_activity?: string;
  stage: string;
  assigned_consultant_id?: string;
  assigned_consultant_name?: string;
  created_at: string;
}

interface Consultant {
  id: string;
  full_name: string;
  email: string;
}

interface Team {
  id: string;
  name: string;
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

export default function AdminLeadsPage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const tl = t.adminPortal.leads;
  const stageLabel = (s: string) =>
    (t.statuses.leadStages as Record<string, string>)[s] ?? s.replace(/_/g, ' ');
  const stageOptions = [
    { value: 'all', label: tl.allStages },
    ...Object.entries(t.statuses.leadStages).map(([value, label]) => ({ value, label })),
  ];
  const queryClient = useQueryClient();
  const [stageFilter, setStageFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [assignModalLead, setAssignModalLead] = useState<Lead | null>(null);
  const [selectedConsultant, setSelectedConsultant] = useState('');

  const { data: leadsData, isLoading: leadsLoading } = useQuery({
    queryKey: ['admin', 'leads', stageFilter, teamFilter],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (stageFilter !== 'all') params.stage = stageFilter;
      if (teamFilter !== 'all') params.assigned_team_id = teamFilter;
      return api.get('/leads/', { params });
    },
  });

  const { data: consultantsData } = useQuery({
    queryKey: ['admin', 'consultants'],
    queryFn: async () => {
      const [consultants, seniors] = await Promise.all([
        api.get('/admin/users', { params: { role: 'consultant' } }),
        api.get('/admin/users', { params: { role: 'senior_consultant' } }),
      ]);
      return {
        data: {
          users: [
            ...(consultants.data?.users ?? []),
            ...(seniors.data?.users ?? []),
          ],
        },
      };
    },
  });

  const { data: teamsData } = useQuery({
    queryKey: ['admin', 'teams'],
    queryFn: () => api.get('/admin/teams').then((r) => r.data),
    staleTime: 30000,
  });

  const assignMutation = useMutation({
    mutationFn: ({ leadId, userId }: { leadId: string; userId: string }) =>
      api.put(`/leads/${leadId}/assign`, { consultant_id: userId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'leads'] });
      setAssignModalLead(null);
      setSelectedConsultant('');
    },
  });

  const leads: Lead[] = leadsData?.data?.leads ?? leadsData?.data ?? [];
  const consultants: Consultant[] = consultantsData?.data?.users ?? consultantsData?.data ?? [];
  const teamsArr: Team[] = teamsData?.teams ?? teamsData ?? [];
  const consultantNameById: Record<string, string> = Object.fromEntries(
    consultants.map((c) => [c.id, c.full_name])
  );

  const filteredLeads = leads.filter(
    (l) =>
      l.contact_name?.toLowerCase().includes(search.toLowerCase()) ||
      l.contact_email?.toLowerCase().includes(search.toLowerCase())
  );

  const totalCount = leadsData?.data?.total ?? filteredLeads.length;

  const handleAssign = () => {
    if (!assignModalLead || !selectedConsultant) return;
    assignMutation.mutate({ leadId: assignModalLead.id, userId: selectedConsultant });
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="waypoint-label mb-1">{tl.sales}</p>
          <h1 className="font-display text-2xl font-semibold">{tl.title}</h1>
          <p className="text-sm text-muted-foreground">
            {totalCount} {tl.totalLeads}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder={tl.filterByStage} />
            </SelectTrigger>
            <SelectContent>
              {stageOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={teamFilter} onValueChange={setTeamFilter}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="All Teams" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Teams</SelectItem>
              {teamsArr.map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  {team.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input
            type="text"
            placeholder={tl.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex h-10 w-full corner-cut border border-border bg-background px-3 py-2 text-sm sm:w-64"
          />
        </div>
      </div>

      {leadsLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-20" />
            </div>
          ))}
        </div>
      ) : (
        <div className="corner-cut border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="pb-3 pt-4 px-4 text-left font-medium text-muted-foreground">
                    {tl.name}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tl.email}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tl.phone}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tl.businessActivity}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tl.stage}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tl.assignedTo}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tl.date}
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    {tl.actions}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="py-3 px-4 text-foreground">{lead.contact_name}</td>
                    <td className="py-3 text-muted-foreground">{lead.contact_email}</td>
                    <td className="py-3 text-muted-foreground">{lead.contact_phone ?? '—'}</td>
                    <td className="py-3 text-muted-foreground">{lead.business_activity ?? '—'}</td>
                    <td className="py-3">
                      <Badge className={stageColors[lead.stage] ?? ''}>
                        {stageLabel(lead.stage)}
                      </Badge>
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {lead.assigned_consultant_id
                        ? consultantNameById[lead.assigned_consultant_id] ??
                          lead.assigned_consultant_id
                        : tl.unassigned}
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {new Date(lead.created_at).toLocaleDateString(
                        locale === 'ar' ? 'ar-AE' : 'en-US'
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        {!lead.assigned_consultant_id && (
                          <button
                            onClick={() => setAssignModalLead(lead)}
                            className="corner-cut inline-flex items-center justify-center bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                          >
                            {tl.assign}
                          </button>
                        )}
                        <button
                          onClick={() => router.push(`/admin-portal/leads/${lead.id}`)}
                          className="corner-cut inline-flex items-center justify-center border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                        >
                          {tl.view}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredLeads.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-sm text-muted-foreground">
                      {tl.noLeads}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog
        open={!!assignModalLead}
        onOpenChange={(open) => {
          if (!open) {
            setAssignModalLead(null);
            setSelectedConsultant('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tl.assignTitle}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              {tl.assignToA}{' '}
              <span className="font-medium text-foreground">{assignModalLead?.contact_name}</span>{' '}
              {tl.assignToB}
            </p>
            <Select value={selectedConsultant} onValueChange={setSelectedConsultant}>
              <SelectTrigger>
                <SelectValue placeholder={tl.selectConsultant} />
              </SelectTrigger>
              <SelectContent portal={false}>
                {consultants.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <button
              onClick={() => {
                setAssignModalLead(null);
                setSelectedConsultant('');
              }}
              className="corner-cut inline-flex items-center justify-center border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              {tl.cancel}
            </button>
            <button
              onClick={handleAssign}
              disabled={!selectedConsultant || assignMutation.isPending}
              className="corner-cut inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {assignMutation.isPending ? tl.assigning : tl.assign}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

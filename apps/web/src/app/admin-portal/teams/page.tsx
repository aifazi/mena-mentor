'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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

interface Team {
  id: string;
  name: string;
  description?: string;
  lead_id?: string;
  lead_name?: string;
  member_count: number;
}

interface Employee {
  id: string;
  employee_code: string;
  full_name: string;
  email?: string;
  phone?: string;
}

export default function AdminTeamsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<'create' | 'edit' | 'detail' | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailTeam, setDetailTeam] = useState<any>(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    lead_id: '',
    member_ids: [] as string[],
  });

  const { data: teamsData, isLoading } = useQuery({
    queryKey: ['admin', 'teams'],
    queryFn: () => api.get('/admin/teams'),
  });

  const { data: employeesData } = useQuery({
    queryKey: ['admin', 'employees', 'all'],
    queryFn: () => api.get('/admin/employees', { params: { limit: 500 } }),
  });

  const teams: Team[] = teamsData?.data ?? [];
  const employees: Employee[] = employeesData?.data?.employees ?? [];

  const saveMutation = useMutation({
    mutationFn: (data: any) => {
      if (editId) return api.put(`/admin/teams/${editId}`, data);
      return api.post('/admin/teams', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'teams'] });
      setModal(null);
      setEditId(null);
      setForm({ name: '', description: '', lead_id: '', member_ids: [] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/teams/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'teams'] }),
  });

  const openEdit = (team: any) => {
    setEditId(team.id);
    setForm({
      name: team.name,
      description: team.description ?? '',
      lead_id: team.lead_id ?? '',
      member_ids: team.members?.map((m: any) => m.id) ?? [],
    });
    setModal('edit');
  };

  const openDetail = async (teamId: string) => {
    const res = await api.get(`/admin/teams/${teamId}`);
    setDetailTeam(res.data);
    setModal('detail');
  };

  const handleSave = () => {
    saveMutation.mutate({
      name: form.name,
      description: form.description || null,
      lead_id: form.lead_id || null,
      member_ids: form.member_ids,
    });
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="waypoint-label mb-1">People</p>
          <h1 className="font-display text-2xl font-semibold">Teams</h1>
          <p className="text-sm text-muted-foreground">{teams.length} teams</p>
        </div>
        <button
          onClick={() => {
            setEditId(null);
            setForm({ name: '', description: '', lead_id: '', member_ids: [] });
            setModal('create');
          }}
          className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          + Create Team
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((team) => (
            <div
              key={team.id}
              className="corner-cut border border-border bg-card p-5 hover:shadow-sm transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-lg">{team.name}</h3>
                  {team.description && (
                    <p className="text-sm text-muted-foreground mt-1">{team.description}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                <span>{team.member_count} members</span>
                {team.lead_name && <span>Lead: {team.lead_name}</span>}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openDetail(team.id)}
                  className="corner-cut border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                >
                  View
                </button>
                <button
                  onClick={() => openEdit(team)}
                  className="corner-cut border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    if (confirm('Delete this team?')) deleteMutation.mutate(team.id);
                  }}
                  className="corner-cut border border-destructive/30 text-destructive px-3 py-1.5 text-xs font-medium hover:bg-destructive/5 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {teams.length === 0 && (
            <div className="col-span-full text-center py-12 text-sm text-muted-foreground">
              No teams created yet
            </div>
          )}
        </div>
      )}

      <Dialog
        open={modal === 'create' || modal === 'edit'}
        onOpenChange={(o) => {
          if (!o) {
            setModal(null);
            setEditId(null);
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit Team' : 'Create Team'}</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Team Name *</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={2}
                className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm resize-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Team Lead</label>
              <Select value={form.lead_id} onValueChange={(v) => setForm({ ...form, lead_id: v })}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select team lead" />
                </SelectTrigger>
                <SelectContent portal={false}>
                  <SelectItem value="">None</SelectItem>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.full_name} ({e.employee_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Members</label>
              <div className="mt-1 border border-border corner-cut p-2 max-h-40 overflow-y-auto space-y-1">
                {employees.map((e) => (
                  <label
                    key={e.id}
                    className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/50 px-2 py-1 rounded"
                  >
                    <input
                      type="checkbox"
                      checked={form.member_ids.includes(e.id)}
                      onChange={() =>
                        setForm({
                          ...form,
                          member_ids: form.member_ids.includes(e.id)
                            ? form.member_ids.filter((id) => id !== e.id)
                            : [...form.member_ids, e.id],
                        })
                      }
                    />
                    <span>{e.full_name}</span>
                    <span className="text-xs text-muted-foreground ml-auto">{e.employee_code}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => {
                setModal(null);
                setEditId(null);
              }}
              className="corner-cut border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!form.name || saveMutation.isPending}
              className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {saveMutation.isPending ? 'Saving...' : editId ? 'Update' : 'Create'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={modal === 'detail'}
        onOpenChange={(o) => {
          if (!o) {
            setModal(null);
            setDetailTeam(null);
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{detailTeam?.name}</DialogTitle>
          </DialogHeader>
          {detailTeam && (
            <div className="py-4">
              {detailTeam.description && (
                <p className="text-sm text-muted-foreground mb-4">{detailTeam.description}</p>
              )}
              <div className="flex items-center gap-4 text-sm mb-4">
                <span className="text-muted-foreground">{detailTeam.member_count} members</span>
                {detailTeam.lead_name && (
                  <span>
                    Lead: <span className="font-medium">{detailTeam.lead_name}</span>
                  </span>
                )}
              </div>
              <h4 className="text-sm font-semibold mb-2">Members</h4>
              <div className="space-y-2">
                {detailTeam.members?.map((m: any) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between text-sm border-b border-border pb-2 last:border-0"
                  >
                    <span className="font-medium">{m.full_name}</span>
                    <span className="text-xs text-muted-foreground font-mono">
                      {m.employee_code}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <button
              onClick={() => {
                setModal(null);
                setDetailTeam(null);
              }}
              className="corner-cut border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              Close
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

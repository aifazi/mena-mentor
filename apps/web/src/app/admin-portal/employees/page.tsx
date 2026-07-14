'use client';

import { useState } from 'react';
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

interface Department {
  id: string;
  name: string;
  description?: string;
  head_name?: string;
  employee_count: number;
}
interface Designation {
  id: string;
  title: string;
  department_id: string;
  department_name?: string;
  grade: number;
}
interface Employee {
  id: string;
  employee_code: string;
  full_name: string;
  email?: string;
  phone?: string;
  department_id?: string;
  department_name?: string;
  designation_id?: string;
  designation_title?: string;
  reporting_to_id?: string;
  reporting_to_name?: string;
  employment_type: string;
  joining_date?: string;
  status: string;
  nationality?: string;
  passport_number?: string;
  visa_status?: string;
  salary?: number;
  currency: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  bank_name?: string;
  bank_account?: string;
}

const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'intern', 'freelance'];
const STATUSES = ['active', 'resigned', 'terminated', 'suspended', 'on_leave'];

const emptyEmployee = {
  full_name: '',
  email: '',
  phone: '',
  user_id: '',
  department_id: '',
  designation_id: '',
  reporting_to_id: '',
  employment_type: 'full_time',
  joining_date: '',
  status: 'active',
  salary: undefined as number | undefined,
  currency: 'AED',
  nationality: '',
  passport_number: '',
  visa_status: '',
  bank_name: '',
  bank_account: '',
  bank_routing: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  emergency_contact_relation: '',
  passport_expiry: '',
  visa_expiry: '',
};

export default function AdminEmployeesPage() {
  const { t, locale } = useI18n();
  const tl = (t.adminPortal as Record<string, any>).employees ?? {};
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<any>({ ...emptyEmployee });
  const [tab, setTab] = useState<'employees' | 'departments' | 'designations'>('employees');
  const [deptForm, setDeptForm] = useState({ name: '', description: '', head_id: '' });
  const [desigForm, setDesigForm] = useState({
    title: '',
    department_id: '',
    grade: 0,
    description: '',
  });

  const { data: empsData, isLoading } = useQuery({
    queryKey: ['admin', 'employees', statusFilter, deptFilter, search],
    queryFn: () =>
      api.get('/admin/employees', {
        params: {
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          ...(deptFilter !== 'all' ? { department_id: deptFilter } : {}),
          ...(search ? { search } : {}),
        },
      }),
  });

  const { data: deptsData } = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: () => api.get('/admin/departments'),
  });

  const { data: desigsData } = useQuery({
    queryKey: ['admin', 'designations'],
    queryFn: () => api.get('/admin/designations'),
  });

  const { data: allEmps } = useQuery({
    queryKey: ['admin', 'employees', 'all'],
    queryFn: () => api.get('/admin/employees', { params: { limit: 500 } }),
  });

  const departments: Department[] = deptsData?.data ?? [];
  const designations: Designation[] = desigsData?.data ?? [];
  const employees: Employee[] = empsData?.data?.employees ?? [];
  const allEmployees: Employee[] = allEmps?.data?.employees ?? [];
  const total = empsData?.data?.total ?? 0;

  const saveMutation = useMutation({
    mutationFn: (data: any) => {
      if (editId) return api.put(`/admin/employees/${editId}`, data);
      return api.post('/admin/employees', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'employees'] });
      setModal(null);
      setEditId(null);
      setForm({ ...emptyEmployee });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/employees/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'employees'] }),
  });

  const deptMutation = useMutation({
    mutationFn: (data: any) => {
      if (data.id) return api.put(`/admin/departments/${data.id}`, data);
      return api.post('/admin/departments', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'departments'] });
      setDeptForm({ name: '', description: '', head_id: '' });
    },
  });

  const desigMutation = useMutation({
    mutationFn: (data: any) => {
      if (data.id) return api.put(`/admin/designations/${data.id}`, data);
      return api.post('/admin/designations', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'designations'] });
      setDesigForm({ title: '', department_id: '', grade: 0, description: '' });
    },
  });

  const openEdit = (emp: Employee) => {
    setEditId(emp.id);
    setForm({
      full_name: emp.full_name,
      email: emp.email ?? '',
      phone: emp.phone ?? '',
      user_id: '',
      department_id: emp.department_id ?? '',
      designation_id: emp.designation_id ?? '',
      reporting_to_id: emp.reporting_to_id ?? '',
      employment_type: emp.employment_type,
      joining_date: emp.joining_date ?? '',
      status: emp.status,
      salary: emp.salary,
      currency: emp.currency,
      nationality: emp.nationality ?? '',
      passport_number: emp.passport_number ?? '',
      visa_status: emp.visa_status ?? '',
      bank_name: emp.bank_name ?? '',
      bank_account: emp.bank_account ?? '',
      bank_routing: '',
      emergency_contact_name: emp.emergency_contact_name ?? '',
      emergency_contact_phone: emp.emergency_contact_phone ?? '',
      emergency_contact_relation: '',
      passport_expiry: '',
      visa_expiry: '',
    });
    setModal('edit');
  };

  const handleSave = () => {
    const payload: any = { ...form };
    if (!payload.user_id) delete payload.user_id;
    if (!payload.department_id) payload.department_id = null;
    if (!payload.designation_id) payload.designation_id = null;
    if (!payload.reporting_to_id) payload.reporting_to_id = null;
    if (!payload.salary) delete payload.salary;
    if (!payload.joining_date) delete payload.joining_date;
    saveMutation.mutate(payload);
  };

  const statusBadge = (s: string) => {
    const colors: Record<string, string> = {
      active: 'text-primary',
      resigned: 'text-destructive',
      terminated: 'text-destructive',
      suspended: 'text-amber-500',
      on_leave: 'text-amber-500',
    };
    return <Badge className={colors[s] ?? ''}>{s.replace(/_/g, ' ')}</Badge>;
  };

  const empTypeLabel = (t: string) =>
    ({
      full_time: 'Full Time',
      part_time: 'Part Time',
      contract: 'Contract',
      intern: 'Intern',
      freelance: 'Freelance',
    })[t] ?? t;

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="waypoint-label mb-1">HR</p>
        <h1 className="font-display text-2xl font-semibold">{tl.title || 'Employees'}</h1>
      </div>

      <div className="flex gap-1 mb-6 border-b border-border">
        {(['employees', 'departments', 'designations'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          >
            {t === 'employees'
              ? tl.title || 'Employees'
              : t === 'departments'
                ? 'Departments'
                : 'Designations'}
          </button>
        ))}
      </div>

      {tab === 'employees' && (
        <>
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">{total} employees</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                placeholder="Search name, email, code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex h-10 w-full corner-cut border border-border bg-background px-3 py-2 text-sm sm:w-64"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={deptFilter} onValueChange={setDeptFilter}>
                <SelectTrigger className="w-full sm:w-44">
                  <SelectValue placeholder="Department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                onClick={() => {
                  setEditId(null);
                  setForm({ ...emptyEmployee });
                  setModal('create');
                }}
                className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors"
              >
                + Add Employee
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <div className="corner-cut border border-border bg-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="pb-3 pt-4 px-4 text-left font-medium text-muted-foreground">
                        Code
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Name
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Email
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Department
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Designation
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Type
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Status
                      </th>
                      <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => (
                      <tr
                        key={emp.id}
                        className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-xs text-muted-foreground">
                          {emp.employee_code}
                        </td>
                        <td className="py-3 font-medium">{emp.full_name}</td>
                        <td className="py-3 text-muted-foreground">{emp.email ?? '—'}</td>
                        <td className="py-3 text-muted-foreground">{emp.department_name ?? '—'}</td>
                        <td className="py-3 text-muted-foreground">
                          {emp.designation_title ?? '—'}
                        </td>
                        <td className="py-3 text-muted-foreground">
                          {empTypeLabel(emp.employment_type)}
                        </td>
                        <td className="py-3">{statusBadge(emp.status)}</td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEdit(emp)}
                              className="corner-cut border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                if (confirm('Delete this employee?')) deleteMutation.mutate(emp.id);
                              }}
                              className="corner-cut border border-destructive/30 text-destructive px-3 py-1.5 text-xs font-medium hover:bg-destructive/5 transition-colors"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {employees.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-sm text-muted-foreground">
                          No employees found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <Dialog
            open={!!modal}
            onOpenChange={(o) => {
              if (!o) {
                setModal(null);
                setEditId(null);
              }
            }}
          >
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editId ? 'Edit Employee' : 'Add Employee'}</DialogTitle>
              </DialogHeader>
              <div className="py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">Full Name *</label>
                  <input
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Email</label>
                  <input
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Department</label>
                  <Select
                    value={form.department_id}
                    onValueChange={(v) => setForm({ ...form, department_id: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent portal={false}>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Designation</label>
                  <Select
                    value={form.designation_id}
                    onValueChange={(v) => setForm({ ...form, designation_id: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select designation" />
                    </SelectTrigger>
                    <SelectContent portal={false}>
                      {designations.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Employment Type
                  </label>
                  <Select
                    value={form.employment_type}
                    onValueChange={(v) => setForm({ ...form, employment_type: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent portal={false}>
                      {EMPLOYMENT_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {empTypeLabel(t)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Status</label>
                  <Select
                    value={form.status}
                    onValueChange={(v) => setForm({ ...form, status: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent portal={false}>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Joining Date</label>
                  <input
                    type="date"
                    value={form.joining_date}
                    onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Reports To</label>
                  <Select
                    value={form.reporting_to_id}
                    onValueChange={(v) => setForm({ ...form, reporting_to_id: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select manager" />
                    </SelectTrigger>
                    <SelectContent portal={false}>
                      <SelectItem value="">None</SelectItem>
                      {allEmployees
                        .filter((e) => e.id !== editId)
                        .map((e) => (
                          <SelectItem key={e.id} value={e.id}>
                            {e.full_name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Salary</label>
                  <input
                    type="number"
                    value={form.salary ?? ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        salary: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Currency</label>
                  <input
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Nationality</label>
                  <input
                    value={form.nationality}
                    onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Passport Number
                  </label>
                  <input
                    value={form.passport_number}
                    onChange={(e) => setForm({ ...form, passport_number: e.target.value })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="border-t border-border pt-4 mt-2">
                <h3 className="text-sm font-semibold mb-3">Emergency Contact</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Name</label>
                    <input
                      value={form.emergency_contact_name}
                      onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
                      className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Phone</label>
                    <input
                      value={form.emergency_contact_phone}
                      onChange={(e) =>
                        setForm({ ...form, emergency_contact_phone: e.target.value })
                      }
                      className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-4 mt-2">
                <h3 className="text-sm font-semibold mb-3">Bank Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Bank Name</label>
                    <input
                      value={form.bank_name}
                      onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                      className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Account Number
                    </label>
                    <input
                      value={form.bank_account}
                      onChange={(e) => setForm({ ...form, bank_account: e.target.value })}
                      className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                    />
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
                  disabled={!form.full_name || saveMutation.isPending}
                  className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {saveMutation.isPending ? 'Saving...' : editId ? 'Update' : 'Create'}
                </button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}

      {tab === 'departments' && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{departments.length} departments</p>
            <button
              onClick={() => setDeptForm({ name: '', description: '', head_id: '' })}
              className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors"
              // Open a simple inline form
            >
              + Add Department
            </button>
          </div>

          {/* Simple inline department creation */}
          <div className="corner-cut border border-border bg-card p-4 mb-4">
            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <label className="text-xs font-medium text-muted-foreground">Name</label>
                <input
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="flex-[2]">
                <label className="text-xs font-medium text-muted-foreground">Description</label>
                <input
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="flex-1">
                <label className="text-xs font-medium text-muted-foreground">Head</label>
                <Select
                  value={deptForm.head_id}
                  onValueChange={(v) => setDeptForm({ ...deptForm, head_id: v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {allEmployees.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <button
                onClick={() => deptMutation.mutate(deptForm)}
                disabled={!deptForm.name}
                className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>

          <div className="corner-cut border border-border bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="pb-3 pt-4 px-4 text-left font-medium text-muted-foreground">
                    Name
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    Description
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Head</th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    Employees
                  </th>
                </tr>
              </thead>
              <tbody>
                {departments.map((d) => (
                  <tr
                    key={d.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-medium">{d.name}</td>
                    <td className="py-3 text-muted-foreground">{d.description ?? '—'}</td>
                    <td className="py-3 text-muted-foreground">{d.head_name ?? '—'}</td>
                    <td className="py-3">{d.employee_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'designations' && (
        <div>
          <div className="mb-4">
            <div className="corner-cut border border-border bg-card p-4">
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <label className="text-xs font-medium text-muted-foreground">Title</label>
                  <input
                    value={desigForm.title}
                    onChange={(e) => setDesigForm({ ...desigForm, title: e.target.value })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs font-medium text-muted-foreground">Department</label>
                  <Select
                    value={desigForm.department_id}
                    onValueChange={(v) => setDesigForm({ ...desigForm, department_id: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="w-20">
                  <label className="text-xs font-medium text-muted-foreground">Grade</label>
                  <input
                    type="number"
                    value={desigForm.grade}
                    onChange={(e) => setDesigForm({ ...desigForm, grade: Number(e.target.value) })}
                    className="corner-cut mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <button
                  onClick={() => desigMutation.mutate(desigForm)}
                  disabled={!desigForm.title || !desigForm.department_id}
                  className="corner-cut bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </div>
          </div>

          <div className="corner-cut border border-border bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="pb-3 pt-4 px-4 text-left font-medium text-muted-foreground">
                    Title
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">
                    Department
                  </th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Grade</th>
                </tr>
              </thead>
              <tbody>
                {designations.map((d) => (
                  <tr
                    key={d.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-medium">{d.title}</td>
                    <td className="py-3 text-muted-foreground">{d.department_name ?? '—'}</td>
                    <td className="py-3">{d.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

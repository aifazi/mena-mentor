// Shared role/permission helpers mirroring the backend catalog.

export type RoleName =
  | 'super_admin'
  | 'admin'
  | 'senior_consultant'
  | 'consultant'
  | 'customer'
  | 'user';

// Highest-precedence first — used to pick the portal/landing route.
export const ROLE_PRECEDENCE: RoleName[] = [
  'super_admin',
  'admin',
  'senior_consultant',
  'consultant',
  'customer',
  'user',
];

export function primaryRole(roles?: string[] | null, fallback: string = 'user'): string {
  const list = (roles || []).filter(Boolean);
  if (list.length === 0) return fallback;
  for (const r of ROLE_PRECEDENCE) {
    if (list.includes(r)) return r;
  }
  return list[0];
}

export const PORTAL_ROUTES: Record<string, string> = {
  admin: '/admin-portal',
  super_admin: '/admin-portal',
  consultant: '/portal',
  senior_consultant: '/portal',
  customer: '/portal',
  user: '/user',
};

// Mirrors app/core/permissions.PERMISSION_GROUPS (backend).
export const PERMISSION_GROUPS: Record<string, Record<string, string>> = {
  dashboard: { 'dashboard:view': 'View dashboard' },
  users: {
    'users:view': 'View users',
    'users:manage': 'Create / edit / deactivate users',
    'roles:manage': 'Create / edit / delete roles',
  },
  employees: {
    'employees:view': 'View employees',
    'employees:manage': 'Create / edit / deactivate employees',
  },
  teams: {
    'teams:view': 'View teams and members',
    'teams:manage': 'Create / edit / delete teams',
    'teams:assign': 'Assign leads / tasks to teams',
  },
  leads: { 'leads:view': 'View leads', 'leads:manage': 'Assign and progress leads' },
  reports: { 'reports:view': 'View reports' },
  newsletter: { 'newsletter:manage': 'Compose and send newsletters' },
  mail: { 'mail:view': 'View mail portal' },
  appointments: {
    'appointments:view': 'View appointments',
    'appointments:manage': 'Book / reschedule / cancel appointments',
  },
  documents: {
    'documents:view': 'View documents',
    'documents:manage': 'Upload / review / approve documents',
  },
  applications: {
    'applications:view': 'View applications',
    'applications:manage': 'Create / progress applications',
  },
  customers: {
    'customers:view': 'View customers',
    'customers:manage': 'Create / edit customers',
  },
  invoices: {
    'invoices:view': 'View invoices',
    'invoices:manage': 'Issue / record invoice payments',
  },
  tickets: {
    'tickets:view': 'View tickets',
    'tickets:manage': 'Create / respond / resolve tickets',
    'tickets:assign': 'Assign tickets to staff',
  },
  tasks: { 'tasks:view': 'View tasks', 'tasks:manage': 'Create / complete tasks' },
};

export const PERMISSION_GROUP_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  users: 'Users',
  employees: 'Employees',
  teams: 'Teams',
  leads: 'Leads',
  reports: 'Reports',
  newsletter: 'Newsletter',
  mail: 'Mail',
  appointments: 'Appointments',
  documents: 'Documents',
  applications: 'Applications',
  customers: 'Customers',
  invoices: 'Invoices',
  tickets: 'Tickets',
  tasks: 'Tasks',
};

export const ALL_ROLES: RoleName[] = [
  'super_admin',
  'admin',
  'senior_consultant',
  'consultant',
  'customer',
];

 'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '@/stores/auth-store';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { useModuleNav, type ModuleData } from '@/hooks/use-module-nav';

const NAV_KEY_BY_HREF: Record<string, string> = {
  '/admin-portal': 'dashboard',
  '/admin-portal/customers': 'customers',
  '/admin-portal/leads': 'leads',
  '/admin-portal/employees': 'employees',
  '/admin-portal/teams': 'teams',
  '/admin-portal/tickets': 'tickets',
  '/admin-portal/users': 'usersRoles',
  '/admin-portal/roles': 'roles',
  '/admin-portal/reports': 'reports',
  '/admin-portal/newsletter': 'newsletter',
  '/admin-portal/mail': 'mailPortal',
  '/admin-portal/appointments': 'appointments',
  '/admin-portal/leaves': 'leaves',
  '/admin-portal/leave-types': 'leaveTypes',
  '/admin-portal/requests': 'companyRequests',
  '/admin-portal/request-types': 'requestTypes',
  '/admin-portal/forms': 'forms',
  '/admin-portal/organisation': 'organisation',
  '/admin-portal/organisation/modules': 'orgModules',
  '/admin-portal/organisation/members': 'orgMembers',
  '/portal/tickets': 'tickets',
  '/portal': 'dashboard',
  '/portal/leave': 'leave',
  '/portal/requests': 'companyRequests',
  '/portal/documents': 'documents',
  '/portal/invoices': 'invoices',
  '/portal/esign': 'esign',
  '/portal/appointments': 'appointments',
  '/portal/leads': 'assignedLeads',
  '/portal/forms': 'forms',
  '/user': 'dashboard',
  '/user/profile': 'profile',
  '/user/settings': 'settings',
  '/user/notifications': 'notifications',
};

interface NavLink {
  label: string;
  href: string;
  icon: string;
  group?: string;
  permission?: string;
}

const ADMIN_NAV: NavLink[] = [
  {
    label: 'Dashboard',
    href: '/admin-portal',
    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    group: 'OVERVIEW',
    permission: 'dashboard:view',
  },
  {
    label: 'Customers',
    href: '/admin-portal/customers',
    icon: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z',
    group: 'SALES',
    permission: 'customers:view',
  },
  {
    label: 'Leads',
    href: '/admin-portal/leads',
    icon: 'M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z',
    group: 'SALES',
    permission: 'leads:view',
  },
  {
    label: 'Employees',
    href: '/admin-portal/employees',
    icon: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z',
    group: 'PEOPLE',
    permission: 'employees:view',
  },
  {
    label: 'Teams',
    href: '/admin-portal/teams',
    icon: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z',
    group: 'PEOPLE',
    permission: 'teams:view',
  },
  {
    label: 'Leave Management',
    href: '/admin-portal/leaves',
    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    group: 'PEOPLE',
    permission: 'leave:view',
  },
  {
    label: 'Leave Types',
    href: '/admin-portal/leave-types',
    icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
    group: 'PEOPLE',
    permission: 'leave:manage',
  },
  {
    label: 'Users & Roles',
    href: '/admin-portal/users',
    icon: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z',
    group: 'MANAGEMENT',
    permission: 'users:view',
  },
  {
    label: 'Roles & Permissions',
    href: '/admin-portal/roles',
    icon: 'M9 12.75a3 3 0 100-6 3 3 0 000 6zM21 12.75a3 3 0 100-6 3 3 0 000 6zM3 12.75a3 3 0 100-6 3 3 0 000 6zM15 12.75a3 3 0 100-6 3 3 0 000 6zM9 18.75a3 3 0 100-6 3 3 0 000 6zM21 18.75a3 3 0 100-6 3 3 0 000 6zM3 18.75a3 3 0 100-6 3 3 0 000 6zM15 18.75a3 3 0 100-6 3 3 0 000 6z',
    group: 'MANAGEMENT',
    permission: 'roles:manage',
  },
  {
    label: 'Organisation',
    href: '/admin-portal/organisation',
    icon: 'M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z',
    group: 'MANAGEMENT',
    permission: 'organization:view',
  },
  {
    label: 'Company Requests',
    href: '/admin-portal/requests',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z',
    group: 'OPERATIONS',
    permission: 'requests:view',
  },
  {
    label: 'Request Types',
    href: '/admin-portal/request-types',
    icon: 'M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75',
    group: 'OPERATIONS',
    permission: 'requests:manage',
  },
  {
    label: 'Forms',
    href: '/admin-portal/forms',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z',
    group: 'OPERATIONS',
    permission: 'forms:view',
  },
  {
    label: 'Reports',
    href: '/admin-portal/reports',
    icon: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z',
    group: 'MANAGEMENT',
    permission: 'reports:view',
  },
  {
    label: 'Newsletter',
    href: '/admin-portal/newsletter',
    icon: 'M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75',
    group: 'COMMUNICATION',
    permission: 'newsletter:manage',
  },
  {
    label: 'Tickets',
    href: '/admin-portal/tickets',
    icon: 'M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z',
    group: 'OPERATIONS',
    permission: 'tickets:view',
  },
  {
    label: 'Mail Portal',
    href: '/admin-portal/mail',
    icon: 'M21.75 9v.906a2.25 2.25 0 01-1.183 1.981l-6.478 3.488M2.25 9v.906a2.25 2.25 0 001.183 1.981l6.478 3.488m8.839 2.51l-4.66-2.51m0 0l-1.023-.55a2.25 2.25 0 00-2.134 0l-1.022.55m0 0l-4.661 2.51m16.5 1.615a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V8.844a2.25 2.25 0 011.183-1.98l7.5-4.04a2.25 2.25 0 012.134 0l7.5 4.04a2.25 2.25 0 011.183 1.98V19.5z',
    group: 'COMMUNICATION',
    permission: 'mail:view',
  },
  {
    label: 'Tickets',
    href: '/portal/tickets',
    icon: 'M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z',
    group: 'SUPPORT',
    permission: 'tickets:view',
  },
  {
    label: 'Appointments',
    href: '/portal/appointments',
    icon: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5',
    group: 'SUPPORT',
    permission: 'appointments:view',
  },
];

const CUSTOMER_NAV: NavLink[] = [
  {
    label: 'Dashboard',
    href: '/portal',
    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    group: 'MAIN',
    permission: 'dashboard:view',
  },
  {
    label: 'Tickets',
    href: '/portal/tickets',
    icon: 'M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z',
    group: 'MAIN',
    permission: 'tickets:view',
  },
  {
    label: 'Leave',
    href: '/portal/leave',
    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    group: 'MAIN',
    permission: 'leave:view',
  },
  {
    label: 'My Requests',
    href: '/portal/requests',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z',
    group: 'MAIN',
    permission: 'applications:view',
  },
  {
    label: 'Forms',
    href: '/portal/forms',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z',
    group: 'MAIN',
    permission: 'forms:view',
  },
  {
    label: 'Documents',
    href: '/portal/documents',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z',
    group: 'BUSINESS',
    permission: 'documents:view',
  },
  {
    label: 'Invoices',
    href: '/portal/invoices',
    icon: 'M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z',
    group: 'BUSINESS',
    permission: 'invoices:view',
  },
  {
    label: 'E-Sign',
    href: '/portal/esign',
    icon: 'M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10',
    group: 'BUSINESS',
  },
  {
    label: 'Appointments',
    href: '/portal/appointments',
    icon: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5',
    group: 'SUPPORT',
    permission: 'appointments:view',
  },
];

const CONSULTANT_NAV: NavLink[] = [
  {
    label: 'Dashboard',
    href: '/portal',
    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    group: 'MAIN',
    permission: 'dashboard:view',
  },
  {
    label: 'Assigned Leads',
    href: '/portal/leads',
    icon: 'M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z',
    group: 'MAIN',
    permission: 'leads:view',
  },
  {
    label: 'Appointments',
    href: '/portal/appointments',
    icon: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5',
    group: 'SUPPORT',
    permission: 'appointments:view',
  },
];

const USER_NAV: NavLink[] = [
  {
    label: 'Dashboard',
    href: '/user',
    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    group: 'MAIN',
    permission: 'dashboard:view',
  },
  {
    label: 'Profile',
    href: '/user/profile',
    icon: 'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z',
    group: 'ACCOUNT',
  },
  {
    label: 'Settings',
    href: '/user/settings',
    icon: 'M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
    group: 'ACCOUNT',
  },
  {
    label: 'Notifications',
    href: '/user/notifications',
    icon: 'M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0',
    group: 'ACCOUNT',
  },
];

const ROLE_META: Record<
  string,
  { color: string; bg: string; border: string; label: string; elevated?: boolean }
> = {
  admin: {
    color: 'hsl(var(--primary))',
    bg: 'hsl(var(--primary) / 0.1)',
    border: 'hsl(var(--primary) / 0.28)',
    label: 'Admin',
    elevated: true,
  },
  super_admin: {
    color: 'hsl(var(--primary))',
    bg: 'hsl(var(--primary) / 0.14)',
    border: 'hsl(var(--primary) / 0.32)',
    label: 'Super Admin',
    elevated: true,
  },
  consultant: {
    color: 'hsl(var(--muted-foreground))',
    bg: 'hsl(var(--muted-foreground) / 0.1)',
    border: 'hsl(var(--muted-foreground) / 0.25)',
    label: 'Consultant',
  },
  senior_consultant: {
    color: 'hsl(var(--primary))',
    bg: 'hsl(var(--primary) / 0.1)',
    border: 'hsl(var(--primary) / 0.28)',
    label: 'Senior Consultant',
    elevated: true,
  },
  org_admin: {
    color: 'hsl(var(--primary))',
    bg: 'hsl(var(--primary) / 0.1)',
    border: 'hsl(var(--primary) / 0.28)',
    label: 'Org Admin',
    elevated: true,
  },
  customer: {
    color: 'hsl(var(--muted-foreground))',
    bg: 'hsl(var(--muted-foreground) / 0.1)',
    border: 'hsl(var(--muted-foreground) / 0.25)',
    label: 'Customer',
  },
  user: {
    color: 'hsl(var(--muted-foreground))',
    bg: 'hsl(var(--muted-foreground) / 0.1)',
    border: 'hsl(var(--muted-foreground) / 0.25)',
    label: 'User',
  },
};

  const GROUP_LABELS: Record<string, string> = {
    overview: 'Overview',
    OVERVIEW: 'Overview',
    sales: 'Sales',
    SALES: 'Sales',
    people: 'People',
    PEOPLE: 'People',
    management: 'Management',
    MANAGEMENT: 'Management',
    communication: 'Communication',
    COMMUNICATION: 'Communication',
    operations: 'Operations',
    OPERATIONS: 'Operations',
    main: 'Main',
    MAIN: 'Main',
    business: 'Business',
    BUSINESS: 'Business',
    support: 'Support',
    SUPPORT: 'Support',
    account: 'Account',
    ACCOUNT: 'Account',
  };

/** Resolve which nav set + label to show, primarily from the user's
 * actual role. The `portal` prop is only used as a fallback for
 * roles we don't recognise -- previously this was reversed, which
 * meant a consultant landing on /portal (which hardcodes
 * portal="customer") silently saw the customer nav instead of
 * their own. */
function resolvePortal(role: string, portalProp?: PortalShellProps['portal']) {
  const r = role;
  if (r === 'admin' || r === 'super_admin' || r === 'org_admin') return 'admin' as const;
  if (r === 'consultant' || r === 'senior_consultant') return 'consultant' as const;
  if (r === 'customer') return 'customer' as const;
  if (portalProp) return portalProp;
  return 'user' as const;
}

function resolvePortalFromRoles(roles?: string[]): 'admin' | 'consultant' | 'customer' | 'user' {
  const list = roles || [];
  if (list.includes('admin') || list.includes('super_admin') || list.includes('org_admin'))
    return 'admin';
  if (list.includes('consultant') || list.includes('senior_consultant')) return 'consultant';
  if (list.includes('customer')) return 'customer';
  return 'user';
}

interface PortalShellProps {
  children: React.ReactNode;
  portal?: 'admin' | 'customer' | 'consultant' | 'user';
}

export function PortalShell({ children, portal }: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, isLoading, isAuthenticated } = useAuth();
  const { t } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navLabel = (href: string, fallback: string) => {
    const key = NAV_KEY_BY_HREF[href];
    return key ? ((t.portal.nav as Record<string, string>)[key] ?? fallback) : fallback;
  };
  const roleLabel = (r: string, fallback: string) =>
    (t.portal.roles as Record<string, string>)[r] ?? fallback;

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const { modules, loading: modulesLoading, getNavForPortal } = useModuleNav();

  const role = user?.role?.toLowerCase() ?? 'user';
  const meta = ROLE_META[role] || ROLE_META.user;
  const initials = user?.full_name
    ? user.full_name
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '??';

  const resolved = user?.roles?.length
    ? resolvePortalFromRoles(user.roles)
    : resolvePortal(role, portal);
  const portalPrefix =
    resolved === 'admin' ? 'admin-portal' : resolved === 'user' ? 'user' : 'portal';

  const NAV_BY_PORTAL: Record<typeof resolved, { nav: NavLink[]; label: string }> = {
    admin: { nav: ADMIN_NAV, label: t.portal.portals.admin },
    consultant: { nav: CONSULTANT_NAV, label: t.portal.portals.consultant },
    customer: { nav: CUSTOMER_NAV, label: t.portal.portals.customer },
    user: { nav: USER_NAV, label: t.portal.portals.user },
  };
  const { nav: fallbackNav, label: portalLabel } = NAV_BY_PORTAL[resolved];

  const moduleNav = useMemo(() => {
    if (modules.length === 0) return null;
    return getNavForPortal(portalPrefix);
  }, [modules, portalPrefix, getNavForPortal]);

  const userPerms = user?.permissions ?? [];
  const navItems = moduleNav ?? fallbackNav;
  const visibleNav = navItems.filter(
    (item) => !item.permission || userPerms.includes(item.permission)
  );

  const grouped = visibleNav.reduce(
    (acc, item) => {
      const g = item.group || 'MAIN';
      if (!acc[g]) acc[g] = [];
      acc[g].push(item);
      return acc;
    },
    {} as Record<string, NavLink[]>
  );

  if (isLoading) {
    return (
      <div className="portal-shell flex min-h-screen items-center justify-center">
        <motion.div
          className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full"
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
        />
      </div>
    );
  }

  if (!isAuthenticated || !user) return null;

  const activeHref = (href: string) => {
    const isRoot = href === '/admin-portal' || href === '/portal' || href === '/user';
    return pathname === href || (!isRoot && pathname.startsWith(href + '/'));
  };

  return (
    <div className="portal-shell fixed inset-0 flex flex-col z-50">
      {/* Desktop header */}
      <header className="hidden lg:flex h-14 items-center justify-between px-5 border-b border-border bg-card/90 backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="corner-cut w-7 h-7 bg-primary flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-primary-foreground" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2 L21 12 L12 22 L3 12 Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  fill="none"
                />
                <path d="M12 6.5 L17 12 L12 17.5 L7 12 Z" fill="currentColor" />
              </svg>
            </div>
            <span className="font-display font-semibold text-sm tracking-tight">MENA MENTOR</span>
          </div>
          <span className="text-xs text-muted-foreground/50">/</span>
          <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
            {portalLabel}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/profile"
            className="corner-cut flex items-center gap-2 pl-2 pr-3 py-1.5 hover:bg-muted transition-colors"
          >
            <div
              className="corner-cut flex items-center justify-center text-[10px] font-mono font-medium"
              style={{
                background: meta.bg,
                border: `1px solid ${meta.border}`,
                color: meta.color,
                width: 26,
                height: 26,
              }}
            >
              {initials}
            </div>
            <span className="text-xs font-medium text-foreground/80">{user.full_name}</span>
          </Link>
          <button
            onClick={() => logout()}
            className="corner-cut text-xs text-muted-foreground hover:text-destructive transition-colors px-2 py-1.5 hover:bg-destructive/5"
          >
            {t.portal.signOut}
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Mobile backdrop */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-40 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSidebarOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Sidebar */}
        <aside
          className={cn(
            'fixed top-0 bottom-0 left-0 z-50 w-56 flex flex-col border-r border-border bg-card',
            'transition-transform duration-300 ease-out lg:relative lg:translate-x-0',
            sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
          )}
        >
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-2 px-4 h-14 border-b border-border">
            <div className="corner-cut w-7 h-7 bg-primary flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-primary-foreground" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2 L21 12 L12 22 L3 12 Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  fill="none"
                />
                <path d="M12 6.5 L17 12 L12 17.5 L7 12 Z" fill="currentColor" />
              </svg>
            </div>
            <span className="font-display font-semibold text-sm">MENA MENTOR</span>
          </div>

          {/* User card */}
          <div className="px-3 py-3 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div
                className="corner-cut w-8 h-8 flex items-center justify-center text-[10px] font-mono font-medium shrink-0"
                style={{
                  background: meta.bg,
                  border: `1px solid ${meta.border}`,
                  color: meta.color,
                }}
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate text-foreground">
                  {user.full_name}
                </div>
                <div className="status-tag mt-1" style={{ color: meta.color }}>
                  {roleLabel(role, meta.label)}
                </div>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5">
            {Object.entries(grouped).map(([groupName, items], groupIdx) => (
              <div key={groupName}>
                <div className="px-2 pt-2.5 pb-1 text-[10px] font-semibold tracking-widest text-muted-foreground/60 uppercase select-none first:pt-0">
                  {(t.portal.groups as Record<string, string>)[groupName] ||
                    GROUP_LABELS[groupName] ||
                    groupName}
                </div>
                {items.map((item, idx) => {
                  const isActive = activeHref(item.href);
                  return (
                    <motion.div
                      key={item.href}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: (groupIdx * 2 + idx) * 0.03 }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={cn(
                          'relative flex items-center gap-2 pl-2.5 pr-2.5 py-1.5 border-l-2 text-sm transition-colors',
                          isActive
                            ? 'border-primary text-foreground font-medium bg-primary/5'
                            : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/70'
                        )}
                      >
                        <svg
                          className="w-4 h-4 shrink-0"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={1.6}
                          style={isActive ? { color: 'hsl(var(--primary))' } : undefined}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                        </svg>
                        <span className="truncate">{navLabel(item.href, item.label)}</span>
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Footer */}
          <div className="border-t border-border px-2.5 py-2 space-y-0.5">
            <Link
              href="/profile"
              className="flex items-center gap-2 px-2.5 py-1.5 corner-cut text-sm text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors"
              onClick={() => setSidebarOpen(false)}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.6}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                />
              </svg>
              <span>{t.portal.profile}</span>
            </Link>
            <button
              onClick={() => logout()}
              className="flex items-center gap-2 px-2.5 py-1.5 corner-cut text-sm text-destructive hover:bg-destructive/10 transition-colors w-full"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.6}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9"
                />
              </svg>
              <span>{t.portal.signOut}</span>
            </button>
          </div>
        </aside>

        {/* Mobile hamburger */}
        {!sidebarOpen && (
          <button
            onClick={() => setSidebarOpen(true)}
            className="corner-cut fixed bottom-5 left-5 z-30 lg:hidden w-12 h-12 bg-primary text-primary-foreground flex items-center justify-center shadow-lg active:scale-95 transition-transform"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            </svg>
          </button>
        )}

        {/* Main content */}
        <main className="flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

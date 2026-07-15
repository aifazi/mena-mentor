'use client';

import { api } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';

interface Member {
  id: string;
  email: string;
  full_name: string;
  role: string;
  roles: string[];
  status: string;
  email_verified: boolean;
}

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
};

const roleBadgeColors: Record<string, string> = {
  super_admin: 'bg-purple-100 text-purple-800',
  admin: 'bg-red-100 text-red-800',
  senior_consultant: 'bg-blue-100 text-blue-800',
  consultant: 'bg-green-100 text-green-800',
  customer: 'bg-gray-100 text-gray-800',
  employee: 'bg-amber-100 text-amber-800',
};

export default function OrganisationMembersPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['organisation', 'members'],
    queryFn: () => api.get('/organizations/members').then((r) => r.data),
  });

  const members: Member[] = data ?? [];

  if (isLoading) {
    return (
      <div className="p-6 lg:p-8 max-w-4xl mx-auto">
        <div className="h-8 w-48 bg-muted animate-pulse rounded-lg mb-6" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="p-6 lg:p-8 max-w-5xl mx-auto"
      variants={container}
      initial="hidden"
      animate="show"
    >
      <motion.div variants={item} className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          MANAGEMENT
        </p>
        <h1 className="text-2xl font-bold">Organisation Members</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {members.length} member{members.length !== 1 ? 's' : ''}
        </p>
      </motion.div>

      {members.length === 0 ? (
        <motion.div variants={item} className="portal-card p-8 text-center">
          <p className="text-muted-foreground">No members found.</p>
        </motion.div>
      ) : (
        <motion.div variants={item} className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="pb-3 pt-4 px-4 text-left font-medium text-muted-foreground">Name</th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Email</th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Role</th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Status</th>
                  <th className="pb-3 pt-4 text-left font-medium text-muted-foreground">Verified</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr
                    key={m.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-medium">{m.full_name}</td>
                    <td className="py-3 text-muted-foreground">{m.email}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1">
                        {m.roles.map((r) => (
                          <span
                            key={r}
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${roleBadgeColors[r] ?? 'bg-gray-100 text-gray-800'}`}
                          >
                            {r.replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                          m.status === 'active'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                          m.email_verified
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {m.email_verified ? 'Yes' : 'No'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}

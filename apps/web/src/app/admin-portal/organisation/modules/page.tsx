'use client';

import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/stores/auth-store';
import { motion } from 'framer-motion';

interface Module {
  id: string;
  key: string;
  name: string;
  description?: string;
  icon?: string;
  enabled: boolean;
}

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
};

export default function OrganisationModulesPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isSuperAdmin = user?.roles?.includes('super_admin');

  const { data, isLoading } = useQuery({
    queryKey: ['organisation', 'modules'],
    queryFn: () => api.get('/organizations/modules').then((r) => r.data),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ module_id, enabled }: { module_id: string; enabled: boolean }) =>
      api.put('/organizations/modules', { module_id, enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organisation', 'modules'] });
    },
  });

  const modules: Module[] = data ?? [];

  if (isLoading) {
    return (
      <div className="p-6 lg:p-8 max-w-4xl mx-auto">
        <div className="h-8 w-48 bg-muted animate-pulse rounded-lg mb-6" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-20 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="p-6 lg:p-8 max-w-4xl mx-auto"
      variants={container}
      initial="hidden"
      animate="show"
    >
      <motion.div variants={item} className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          MANAGEMENT
        </p>
        <h1 className="text-2xl font-bold">Organisation Modules</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {isSuperAdmin ? 'Enable or disable modules for your organization.' : 'View modules enabled for your organization.'}
        </p>
      </motion.div>

      {modules.length === 0 ? (
        <motion.div variants={item} className="portal-card p-8 text-center">
          <p className="text-muted-foreground">No modules available.</p>
        </motion.div>
      ) : (
        <motion.div variants={container} className="space-y-3">
          {modules.map((mod) => (
            <motion.div
              key={mod.id}
              variants={item}
              className="portal-card p-5 flex items-center justify-between"
            >
              <div className="flex-1 min-w-0 mr-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{mod.name}</span>
                  <span className="text-[10px] font-mono text-muted-foreground uppercase">
                    {mod.key}
                  </span>
                </div>
                {mod.description && (
                  <p className="text-xs text-muted-foreground mt-1">{mod.description}</p>
                )}
              </div>
              {isSuperAdmin ? (
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mod.enabled}
                    onChange={() =>
                      toggleMutation.mutate({ module_id: mod.id, enabled: !mod.enabled })
                    }
                    disabled={toggleMutation.isPending}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5.5 bg-muted-foreground/30 rounded-full peer peer-checked:bg-primary peer-disabled:opacity-50 after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:after:translate-x-[18px]" />
                </label>
              ) : (
                <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${mod.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                  {mod.enabled ? 'Enabled' : 'Disabled'}
                </span>
              )}
            </motion.div>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}

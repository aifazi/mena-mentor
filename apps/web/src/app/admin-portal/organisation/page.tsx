'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/stores/auth-store';
import { motion } from 'framer-motion';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
};

export default function OrganisationPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['organisation', 'my'],
    queryFn: () => api.get('/organizations/my').then((r) => r.data),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: any) => api.put('/organizations/my', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organisation', 'my'] });
      setEditing(false);
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 lg:p-8 max-w-4xl mx-auto">
        <div className="h-8 w-48 bg-muted animate-pulse rounded-lg mb-6" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const org = data;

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
        <h1 className="text-2xl font-bold">Organisation</h1>
      </motion.div>

      {!org ? (
        <motion.div variants={item} className="portal-card p-8 text-center">
          <p className="text-muted-foreground">
            You are not associated with any organization.
          </p>
        </motion.div>
      ) : (
        <>
          {/* Stats */}
          <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: 'hsl(var(--primary))' }}>
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">Status</p>
              <p className="text-lg font-bold mt-1 capitalize">{org.status}</p>
            </div>
            <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: '#3b82f6' }}>
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">Members</p>
              <p className="text-lg font-bold mt-1">{org.member_count}</p>
            </div>
            <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: '#22c55e' }}>
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">Employees</p>
              <p className="text-lg font-bold mt-1">{org.employee_count}</p>
            </div>
            <div className="portal-card p-4 border-l-[3px]" style={{ borderLeftColor: '#eab308' }}>
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">Slug</p>
              <p className="text-lg font-bold mt-1 font-mono text-sm">{org.slug}</p>
            </div>
          </motion.div>

          {/* Details Card */}
          <motion.div variants={item} className="portal-card p-6">
            <div className="flex items-center justify-between mb-6">
              <p className="text-[10px] font-mono tracking-[2px] text-muted-foreground uppercase">
                Organization Details
              </p>
              <button
                onClick={() => {
                  if (!editing) {
                    setName(org.name);
                    setEditing(true);
                  } else {
                    setEditing(false);
                  }
                }}
                className="text-xs text-primary hover:opacity-70"
              >
                {editing ? 'Cancel' : 'Edit'}
              </button>
            </div>

            {editing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => updateMutation.mutate({ name })}
                    disabled={!name.trim() || updateMutation.isPending}
                    className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-medium">{org.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Slug</span>
                  <span className="font-mono text-xs">{org.slug}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Logo URL</span>
                  <span className="text-right max-w-[300px] truncate">{org.logo_url || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span>{org.created_at ? new Date(org.created_at).toLocaleDateString() : '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Updated</span>
                  <span>{org.updated_at ? new Date(org.updated_at).toLocaleDateString() : '—'}</span>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </motion.div>
  );
}

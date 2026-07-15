'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

interface FeatureFlag {
  module_key: string;
  module_name: string;
  enabled: boolean;
  config: Record<string, unknown>;
}

export default function OrgFeatureFlagsPage() {
  const params = useParams();
  const { t } = useI18n();
  const orgId = params.orgId as string;
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editConfig, setEditConfig] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchFlags = () => {
    setLoading(true);
    api.get(`/admin/organizations/${orgId}/feature-flags`)
      .then((res) => setFlags(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchFlags(); }, [orgId]);

  const handleSaveConfig = async (moduleKey: string) => {
    setSaving(true);
    try {
      const config = editConfig ? JSON.parse(editConfig) : {};
      await api.put(`/admin/organizations/${orgId}/feature-flags/${moduleKey}`, { config });
      setEditingKey(null);
      setEditConfig('');
      fetchFlags();
    } catch (e) {
      alert('Invalid JSON config. Please check your syntax.');
    }
    setSaving(false);
  };

  const openEdit = (flag: FeatureFlag) => {
    setEditingKey(flag.module_key);
    setEditConfig(JSON.stringify(flag.config || {}, null, 2));
  };

  if (loading) {
    return <div className="p-6 max-w-4xl mx-auto text-center text-muted-foreground py-12">{t.common?.loading || 'Loading...'}</div>;
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Feature Flags</h1>
      {flags.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
          No enabled modules with feature flags.
        </div>
      ) : (
        <div className="space-y-4">
          {flags.map((flag) => (
            <div key={flag.module_key} className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-sm">{flag.module_name}</h3>
                  <p className="text-xs text-muted-foreground font-mono">{flag.module_key}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${flag.enabled ? 'bg-green-500/10 text-green-600' : 'bg-red-500/10 text-red-600'}`}>
                  {flag.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              {editingKey === flag.module_key ? (
                <div className="space-y-3">
                  <textarea
                    value={editConfig}
                    onChange={(e) => setEditConfig(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono min-h-[120px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                    placeholder='{}'
                  />
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditingKey(null)} className="px-3 py-1.5 rounded-full text-xs border border-border hover:bg-muted transition-colors">
                      Cancel
                    </button>
                    <button onClick={() => handleSaveConfig(flag.module_key)} disabled={saving} className="bg-primary text-primary-foreground px-3 py-1.5 rounded-full text-xs font-medium hover:bg-primary/90 disabled:opacity-50">
                      {saving ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <pre className="text-xs bg-muted/50 rounded-lg p-3 overflow-x-auto max-h-32">
                    {JSON.stringify(flag.config || {}, null, 2) || '{ }'}
                  </pre>
                  <button onClick={() => openEdit(flag)} className="text-xs text-primary hover:underline">
                    Edit Config
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

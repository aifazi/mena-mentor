'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

interface Stage {
  id: string;
  organization_id: string;
  entity_type: string;
  key: string;
  label: string;
  order: number;
  color: string | null;
  is_terminal: boolean;
  is_default: boolean;
  created_at: string | null;
}

const ENTITY_TYPES = ['lead', 'deal', 'ticket', 'project'];

export default function PipelineStagesPage() {
  const { t } = useI18n();
  const [stages, setStages] = useState<Stage[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [entityType, setEntityType] = useState('lead');
  const [key, setKey] = useState('');
  const [label, setLabel] = useState('');
  const [order, setOrder] = useState(0);
  const [color, setColor] = useState('#6366f1');
  const [isTerminal, setIsTerminal] = useState(false);
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchStages = () => {
    setLoading(true);
    const params = entityFilter ? `?entity_type=${entityFilter}` : '';
    api.get(`/admin/pipeline-stages${params}`).then((res) => setStages(res.data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { fetchStages(); }, [entityFilter]);

  const resetForm = () => {
    setEditId(null);
    setEntityType('lead');
    setKey('');
    setLabel('');
    setOrder(0);
    setColor('#6366f1');
    setIsTerminal(false);
    setIsDefault(false);
  };

  const openEdit = (s: Stage) => {
    setEditId(s.id);
    setEntityType(s.entity_type);
    setKey(s.key);
    setLabel(s.label);
    setOrder(s.order);
    setColor(s.color || '#6366f1');
    setIsTerminal(s.is_terminal);
    setIsDefault(s.is_default);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!key.trim() || !label.trim()) return;
    setSaving(true);
    const payload = { entity_type: entityType, key: key.trim(), label: label.trim(), order, color, is_terminal: isTerminal, is_default: isDefault };
    try {
      if (editId) {
        await api.put(`/admin/pipeline-stages/${editId}`, payload);
      } else {
        await api.post('/admin/pipeline-stages', { ...payload, organization_id: '00000000-0000-0000-0000-000000000000' });
      }
      setShowModal(false);
      resetForm();
      fetchStages();
    } catch {}
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this pipeline stage?')) return;
    try { await api.delete(`/admin/pipeline-stages/${id}`); fetchStages(); } catch {}
  };

  const groupedStages = stages.reduce<Record<string, Stage[]>>((acc, s) => {
    if (!acc[s.entity_type]) acc[s.entity_type] = [];
    acc[s.entity_type].push(s);
    return acc;
  }, {});

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Pipeline Stages</h1>
        <button onClick={() => { resetForm(); setShowModal(true); }} className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 transition-all">
          + Add Stage
        </button>
      </div>

      <div className="flex gap-2 mb-6">
        <button onClick={() => setEntityFilter('')} className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${!entityFilter ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted'}`}>All</button>
        {ENTITY_TYPES.map((et) => (
          <button key={et} onClick={() => setEntityFilter(et)} className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${entityFilter === et ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted'}`}>{et}</button>
        ))}
      </div>

      {loading ? (
        <div className="text-center text-muted-foreground py-12">{t.common?.loading || 'Loading...'}</div>
      ) : stages.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">No pipeline stages defined.</div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedStages).map(([et, entityStages]) => (
            <div key={et} className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/30">
                <h3 className="font-semibold text-sm capitalize">{et} Stages</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                      <th className="text-left p-4 font-medium">Key</th>
                      <th className="text-left p-4 font-medium">Label</th>
                      <th className="text-left p-4 font-medium">Order</th>
                      <th className="text-left p-4 font-medium">Color</th>
                      <th className="text-left p-4 font-medium">Default</th>
                      <th className="text-left p-4 font-medium">Terminal</th>
                      <th className="text-right p-4 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entityStages.sort((a, b) => a.order - b.order).map((s) => (
                      <tr key={s.id} className="border-b border-border/50">
                        <td className="p-4 font-mono text-xs">{s.key}</td>
                        <td className="p-4 font-medium">{s.label}</td>
                        <td className="p-4">{s.order}</td>
                        <td className="p-4">
                          <span className="inline-flex items-center gap-1.5 text-xs">
                            <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: s.color || '#6366f1' }} />
                            {s.color}
                          </span>
                        </td>
                        <td className="p-4">{s.is_default ? <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600">Default</span> : '-'}</td>
                        <td className="p-4">{s.is_terminal ? <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">Terminal</span> : '-'}</td>
                        <td className="p-4 text-right">
                          <button onClick={() => openEdit(s)} className="text-xs text-primary hover:underline mr-3">Edit</button>
                          <button onClick={() => handleDelete(s.id)} className="text-xs text-red-600 hover:underline">Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-card rounded-xl border border-border p-6 w-full max-w-lg">
            <h2 className="text-lg font-bold mb-4">{editId ? 'Edit Pipeline Stage' : 'Add Pipeline Stage'}</h2>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Entity Type</label>
                <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm">
                  {ENTITY_TYPES.map((et) => <option key={et} value={et}>{et}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Key</label>
                <input type="text" value={key} onChange={(e) => setKey(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" placeholder="e.g. new_lead" disabled={!!editId} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Label</label>
                <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" placeholder="e.g. New Lead" />
              </div>
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground mb-1 block">Order</label>
                  <input type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground mb-1 block">Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-10 h-9 rounded-lg border border-border cursor-pointer" />
                    <input type="text" value={color} onChange={(e) => setColor(e.target.value)} className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono" />
                  </div>
                </div>
              </div>
              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="rounded border-border" />
                  <span className="text-xs text-muted-foreground">Default stage</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isTerminal} onChange={(e) => setIsTerminal(e.target.checked)} className="rounded border-border" />
                  <span className="text-xs text-muted-foreground">Terminal (end state)</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-border">
              <button onClick={() => { setShowModal(false); resetForm(); }} className="px-4 py-2 rounded-full text-sm border border-border hover:bg-muted transition-colors">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Saving...' : editId ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

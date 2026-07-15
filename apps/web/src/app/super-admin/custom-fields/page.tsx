'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

interface FieldDef {
  id: string;
  entity_type: string;
  key: string;
  label: string;
  field_type: string;
  options: { label: string; value: string }[];
  required: boolean;
  visible_to: string;
  order: number;
  is_active: boolean;
  created_at: string | null;
}

const ENTITY_TYPES = ['customer', 'lead', 'application', 'ticket', 'employee', 'project'];
const FIELD_TYPES = ['text', 'number', 'boolean', 'select', 'multi_select', 'date'];
const VISIBLE_OPTIONS = ['all', 'admin', 'internal'];

export default function CustomFieldsPage() {
  const { t } = useI18n();
  const [fields, setFields] = useState<FieldDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [entityType, setEntityType] = useState('customer');
  const [key, setKey] = useState('');
  const [label, setLabel] = useState('');
  const [fieldType, setFieldType] = useState('text');
  const [options, setOptions] = useState('');
  const [required, setRequired] = useState(false);
  const [visibleTo, setVisibleTo] = useState('all');
  const [order, setOrder] = useState(0);
  const [saving, setSaving] = useState(false);

  const fetchFields = () => {
    setLoading(true);
    api.get('/admin/custom-fields').then((res) => setFields(res.data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { fetchFields(); }, []);

  const resetForm = () => {
    setEditId(null);
    setEntityType('customer');
    setKey('');
    setLabel('');
    setFieldType('text');
    setOptions('');
    setRequired(false);
    setVisibleTo('all');
    setOrder(0);
  };

  const openEdit = (f: FieldDef) => {
    setEditId(f.id);
    setEntityType(f.entity_type);
    setKey(f.key);
    setLabel(f.label);
    setFieldType(f.field_type);
    setOptions(Array.isArray(f.options) ? f.options.map((o) => o.value).join('\n') : '');
    setRequired(f.required);
    setVisibleTo(f.visible_to);
    setOrder(f.order);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!key.trim() || !label.trim()) return;
    setSaving(true);
    const parsedOptions = ['select', 'multi_select'].includes(fieldType) && options.trim()
      ? options.split('\n').filter(Boolean).map((v) => ({ label: v.trim(), value: v.trim().toLowerCase().replace(/\s+/g, '_') }))
      : [];
    const payload = { entity_type: entityType, key: key.trim(), label: label.trim(), field_type: fieldType, options: parsedOptions, required, visible_to: visibleTo, order };
    try {
      if (editId) {
        await api.put(`/admin/custom-fields/${editId}`, payload);
      } else {
        await api.post('/admin/custom-fields', payload);
      }
      setShowModal(false);
      resetForm();
      fetchFields();
    } catch {}
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this custom field? This will also remove all stored values.')) return;
    try { await api.delete(`/admin/custom-fields/${id}`); fetchFields(); } catch {}
  };

  const handleToggleActive = async (f: FieldDef) => {
    try { await api.put(`/admin/custom-fields/${f.id}`, { is_active: !f.is_active }); fetchFields(); } catch {}
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Custom Fields</h1>
        <button onClick={() => { resetForm(); setShowModal(true); }} className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-medium hover:bg-primary/90 transition-all">
          + Add Field
        </button>
      </div>

      {loading ? (
        <div className="text-center text-muted-foreground py-12">{t.common?.loading || 'Loading...'}</div>
      ) : fields.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
          No custom fields defined yet.
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                  <th className="text-left p-4 font-medium">Entity</th>
                  <th className="text-left p-4 font-medium">Key</th>
                  <th className="text-left p-4 font-medium">Label</th>
                  <th className="text-left p-4 font-medium">Type</th>
                  <th className="text-left p-4 font-medium">Required</th>
                  <th className="text-left p-4 font-medium">Order</th>
                  <th className="text-left p-4 font-medium">Active</th>
                  <th className="text-right p-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((f) => (
                  <tr key={f.id} className="border-b border-border/50">
                    <td className="p-4">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">{f.entity_type}</span>
                    </td>
                    <td className="p-4 font-mono text-xs">{f.key}</td>
                    <td className="p-4 font-medium">{f.label}</td>
                    <td className="p-4 text-muted-foreground">{f.field_type}</td>
                    <td className="p-4">{f.required ? 'Yes' : 'No'}</td>
                    <td className="p-4">{f.order}</td>
                    <td className="p-4">
                      <button onClick={() => handleToggleActive(f)} className={`text-xs px-2 py-0.5 rounded-full ${f.is_active ? 'bg-green-500/10 text-green-600' : 'bg-red-500/10 text-red-600'}`}>
                        {f.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="p-4 text-right">
                      <button onClick={() => openEdit(f)} className="text-xs text-primary hover:underline mr-3">Edit</button>
                      <button onClick={() => handleDelete(f.id)} className="text-xs text-red-600 hover:underline">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-card rounded-xl border border-border p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto">
            <h2 className="text-lg font-bold mb-4">{editId ? 'Edit Custom Field' : 'Add Custom Field'}</h2>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Entity Type</label>
                <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm">
                  {ENTITY_TYPES.map((et) => <option key={et} value={et}>{et}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Key (machine name)</label>
                <input type="text" value={key} onChange={(e) => setKey(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" placeholder="e.g. tax_id" disabled={!!editId} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Label</label>
                <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" placeholder="e.g. Tax ID Number" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Field Type</label>
                <select value={fieldType} onChange={(e) => setFieldType(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm">
                  {FIELD_TYPES.map((ft) => <option key={ft} value={ft}>{ft}</option>)}
                </select>
              </div>
              {['select', 'multi_select'].includes(fieldType) && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Options (one per line)</label>
                  <textarea value={options} onChange={(e) => setOptions(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm min-h-[80px]" placeholder="Option 1&#10;Option 2&#10;Option 3" />
                </div>
              )}
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground mb-1 block">Order</label>
                  <input type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground mb-1 block">Visible To</label>
                  <select value={visibleTo} onChange={(e) => setVisibleTo(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm">
                    {VISIBLE_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="rounded border-border" />
                    <span className="text-xs text-muted-foreground">Required</span>
                  </label>
                </div>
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

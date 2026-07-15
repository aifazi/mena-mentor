'use client';

import { useEffect, useState, useCallback } from 'react';
import { api } from '@/lib/api';

interface FieldDef {
  id: string;
  key: string;
  label: string;
  field_type: string;
  options: { label: string; value: string }[];
  required: boolean;
}

interface FieldValue {
  field_definition_id: string;
  field_key: string;
  field_label: string;
  field_type: string;
  value: unknown;
}

interface DynamicFieldsProps {
  entityType: string;
  entityId: string;
}

export function DynamicFields({ entityType, entityId }: DynamicFieldsProps) {
  const [defs, setDefs] = useState<FieldDef[]>([]);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [defRes, valRes] = await Promise.all([
        api.get(`/admin/custom-fields?entity_type=${entityType}`),
        api.get(`/admin/custom-fields/${entityType}/${entityId}/values`),
      ]);
      setDefs(defRes.data);
      const valMap: Record<string, unknown> = {};
      if (valRes.data?.values) {
        for (const v of valRes.data.values) {
          valMap[v.field_definition_id] = v.value;
        }
      }
      setValues(valMap);
    } catch {}
    setLoading(false);
  }, [entityType, entityId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleChange = (fieldId: string, val: unknown) => {
    setValues((prev) => ({ ...prev, [fieldId]: val }));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = Object.entries(values).map(([field_definition_id, value]) => ({ field_definition_id, value }));
      await api.put(`/admin/custom-fields/${entityType}/${entityId}/values`, { values: payload });
      setDirty(false);
    } catch {}
    setSaving(false);
  };

  if (loading) return null;
  if (defs.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-sm">Custom Fields</h3>
        {dirty && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-primary text-primary-foreground px-3 py-1 rounded-full text-xs font-medium hover:bg-primary/90 disabled:opacity-50 transition-all"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        )}
      </div>
      <div className="space-y-3">
        {defs.map((field) => {
          const val = values[field.id] ?? '';
          return (
            <div key={field.id}>
              <label className="text-xs text-muted-foreground mb-1 block">
                {field.label}
                {field.required && <span className="text-red-500 ml-0.5">*</span>}
              </label>
              {renderField(field, val, (v) => handleChange(field.id, v))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function renderField(field: FieldDef, value: unknown, onChange: (val: unknown) => void) {
  switch (field.field_type) {
    case 'text':
      return (
        <input
          type="text"
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      );
    case 'number':
      return (
        <input
          type="number"
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      );
    case 'boolean':
      return (
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            className="rounded border-border"
          />
          <span className="text-sm text-muted-foreground">{field.label}</span>
        </label>
      );
    case 'select': {
      const options = field.options || [];
      return (
        <select
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="">Select...</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      );
    }
    case 'multi_select': {
      const options = field.options || [];
      const selected = Array.isArray(value) ? value : [];
      return (
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => {
            const isSelected = selected.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  const next = isSelected
                    ? selected.filter((s: string) => s !== opt.value)
                    : [...selected, opt.value];
                  onChange(next);
                }}
                className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      );
    }
    case 'date':
      return (
        <input
          type="date"
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      );
    default:
      return (
        <input
          type="text"
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
        />
      );
  }
}

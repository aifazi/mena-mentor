'use client';

import { useState } from 'react';

interface EditableFieldProps {
  value: string;
  label: string;
  onSave: (value: string) => Promise<void>;
  type?: 'text' | 'textarea';
  placeholder?: string;
  canEdit?: boolean;
}

export function EditableField({ value, label, onSave, type = 'text', placeholder, canEdit = true }: EditableFieldProps) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(editValue);
      setEditing(false);
    } catch {}
    setSaving(false);
  };

  if (editing) {
    return (
      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">{label}</label>
        {type === 'textarea' ? (
          <textarea
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[80px]"
            placeholder={placeholder}
          />
        ) : (
          <input
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            placeholder={placeholder}
          />
        )}
        <div className="flex justify-end gap-2">
          <button
            onClick={() => { setEditing(false); setEditValue(value); }}
            className="px-3 py-1.5 rounded-full text-xs border border-border hover:bg-muted transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-primary text-primary-foreground px-3 py-1.5 rounded-full text-xs font-medium hover:bg-primary/90 disabled:opacity-50 transition-all"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-between items-center group">
      <div>
        <dt className="text-muted-foreground text-xs">{label}</dt>
        <dd className="text-sm">{value || '-'}</dd>
      </div>
      {canEdit && (
        <button
          onClick={() => { setEditValue(value); setEditing(true); }}
          className="text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity hover:underline"
        >
          Edit
        </button>
      )}
    </div>
  );
}

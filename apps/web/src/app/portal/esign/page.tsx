'use client';

import { useI18n } from '@/i18n';

export default function PortalEsignPage() {
  const { t } = useI18n();
  const te = t.customerPortal.esign;
  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          {te.business}
        </p>
        <h1 className="text-2xl font-bold">{te.title}</h1>
      </div>
      <div className="rounded-xl border border-border bg-card p-12 text-center">
        <p className="text-muted-foreground">{te.empty}</p>
      </div>
    </div>
  );
}

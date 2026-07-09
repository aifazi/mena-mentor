'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

export default function PortalDocumentsPage() {
  const { t } = useI18n();
  const td = t.customerPortal.documents;
  const docStatusLabel = (s: string) =>
    (t.statuses.docStatus as Record<string, string>)[s] ?? t.statuses.docStatus.uploaded;
  const { data: documents, isLoading } = useQuery({
    queryKey: ['customer-documents'],
    queryFn: () => api.get('/documents/').then((r) => r.data),
    staleTime: 15000,
  });

  const docs = documents || [];

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          {td.business}
        </p>
        <h1 className="text-2xl font-bold">{td.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{td.subtitle}</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <p className="text-muted-foreground">{td.empty}</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    {td.fileName}
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    {td.type}
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    {td.status}
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    {td.uploaded}
                  </th>
                </tr>
              </thead>
              <tbody>
                {docs.map((doc: any) => (
                  <tr
                    key={doc.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium">{doc.file_name || doc.document_type}</td>
                    <td className="px-4 py-3 text-muted-foreground">{doc.document_type}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                          doc.status === 'approved'
                            ? 'bg-green-100 text-green-800'
                            : doc.status === 'pending'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {doc.status ? docStatusLabel(doc.status) : t.statuses.docStatus.uploaded}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {doc.created_at ? new Date(doc.created_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

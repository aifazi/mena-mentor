'use client';

export default function PortalEsignPage() {
  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">Business</p>
        <h1 className="text-2xl font-bold">E-Signatures</h1>
      </div>
      <div className="rounded-xl border border-border bg-card p-12 text-center">
        <p className="text-muted-foreground">No documents pending your signature</p>
      </div>
    </div>
  );
}

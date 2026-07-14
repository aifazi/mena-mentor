'use client';

interface Milestone {
  key: string;
  label: string;
  order: number;
  weight: number;
  is_completed: boolean;
  completed_at?: string | null;
}

interface ProgressionData {
  overall_percentage: number;
  current_milestone_key: string;
  current_milestone_label: string;
  milestones: Milestone[];
}

export function ProgressionBar({ data }: { data: ProgressionData }) {
  const { overall_percentage, milestones, current_milestone_label } = data;

  if (!milestones?.length) return null;

  return (
    <div className="corner-cut border border-border bg-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-sm">Application Progress</h3>
        <span className="text-2xl font-bold font-mono text-primary">{overall_percentage}%</span>
      </div>

      <div className="w-full bg-muted rounded-full h-2.5 mb-6 overflow-hidden">
        <div
          className="bg-primary h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: `${overall_percentage}%` }}
        />
      </div>

      <div className="text-xs text-muted-foreground mb-4">
        Current: <span className="font-medium text-foreground">{current_milestone_label}</span>
      </div>

      <div className="space-y-0">
        {milestones.map((m, i) => (
          <div key={m.key} className="flex items-start gap-3 py-2 group">
            <div className="flex flex-col items-center">
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                  m.is_completed
                    ? 'bg-primary border-primary text-primary-foreground'
                    : 'border-muted-foreground/30 bg-background'
                }`}
              >
                {m.is_completed ? (
                  <svg
                    className="w-3 h-3"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                ) : (
                  <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/30" />
                )}
              </div>
              {i < milestones.length - 1 && (
                <div className={`w-0.5 h-6 ${m.is_completed ? 'bg-primary/40' : 'bg-muted'}`} />
              )}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div
                className={`text-sm ${m.is_completed ? 'text-foreground font-medium' : 'text-muted-foreground'}`}
              >
                {m.label}
              </div>
              {m.completed_at && (
                <div className="text-[10px] text-muted-foreground/60 mt-0.5">
                  {new Date(m.completed_at).toLocaleDateString()}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

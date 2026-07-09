import { cn } from '@/lib/utils';

interface AuthShellProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  className?: string;
}

export function AuthShell({ children, title, subtitle, className }: AuthShellProps) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative">
      {/* Background */}
      <div className="absolute inset-0 dot-pattern" />

      <div className={cn('relative z-10 w-full max-w-md', className)}>
        <div className="glass-card corner-cut-lg p-8">
          <div className="text-center mb-8">
            <div className="corner-cut w-12 h-12 bg-primary flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-primary-foreground" viewBox="0 0 24 24" fill="none">
                <path d="M12 2 L21 12 L12 22 L3 12 Z" stroke="currentColor" strokeWidth="1.4" fill="none" />
                <path d="M12 6.5 L17 12 L12 17.5 L7 12 Z" fill="currentColor" />
              </svg>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

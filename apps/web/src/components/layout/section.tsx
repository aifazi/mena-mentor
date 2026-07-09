import { cn } from '@/lib/utils';

interface SectionProps {
  children: React.ReactNode;
  className?: string;
  containerClass?: string;
  dark?: boolean;
}

export function Section({ children, className, containerClass, dark }: SectionProps) {
  return (
    <section className={cn('py-20 md:py-24 lg:py-32', dark && 'bg-muted/30', className)}>
      <div className={cn('w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8', containerClass)}>
        {children}
      </div>
    </section>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  className?: string;
}

export function SectionHeader({ title, subtitle, className }: SectionHeaderProps) {
  return (
    <div className={cn('text-center mb-12 md:mb-16', className)}>
      <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight mb-4">{title}</h2>
      {subtitle && <p className="text-muted-foreground max-w-lg mx-auto text-sm sm:text-base px-2">{subtitle}</p>}
    </div>
  );
}

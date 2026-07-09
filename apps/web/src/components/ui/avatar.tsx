import { cn } from '@/lib/utils';

interface AvatarProps {
  src?: string;
  alt?: string;
  fallback?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const sizeMap = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-lg',
};

function Avatar({ src, alt = '', fallback, className, size = 'md' }: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        className={cn('corner-cut object-cover', sizeMap[size], className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'corner-cut bg-primary flex items-center justify-center text-primary-foreground font-mono font-medium',
        sizeMap[size],
        className
      )}
    >
      {fallback || '?'}
    </div>
  );
}

export { Avatar };

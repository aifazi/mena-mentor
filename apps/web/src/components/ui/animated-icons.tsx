'use client';

import { cn } from '@/lib/utils';

/* ── Animated Checkmark ─────────────────────────────────────── */
export function AnimatedCheckmark({ className }: { className?: string }) {
  return (
    <svg className={cn('w-5 h-5', className)} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" className="stroke-primary" strokeWidth="2" 
        style={{ strokeDasharray: 63, strokeDashoffset: 0, opacity: 0.3 }} />
      <path d="M7 12l3 3 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        className="text-primary"
        style={{
          strokeDasharray: 20,
          strokeDashoffset: 20,
          animation: 'draw-check 0.6s ease forwards',
        }} />
      <style>{`@keyframes draw-check { to { stroke-dashoffset: 0; } }`}</style>
    </svg>
  );
}

/* ── Animated Building ──────────────────────────────────────── */
export function AnimatedBuilding({ className }: { className?: string }) {
  return (
    <svg className={cn('w-full h-full', className)} viewBox="0 0 120 120" fill="none">
      <rect x="20" y="40" width="80" height="65" rx="4" className="stroke-primary/40" strokeWidth="2" />
      <rect x="20" y="20" width="80" height="24" rx="4" className="fill-primary/10 stroke-primary/40" strokeWidth="2" />
      {/* Windows */}
      {[
        [32, 48], [52, 48], [72, 48],
        [32, 68], [52, 68], [72, 68],
      ].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="16" height="12" rx="2" className="fill-primary/20"
          style={{ animation: `window-glow 2.5s ease ${i * 0.3}s infinite` }} />
      ))}
      {/* Door */}
      <rect x="50" y="80" width="20" height="25" rx="2" className="fill-primary/30" />
      {/* Roof triangle */}
      <polygon points="60,8 12,24 108,24" className="fill-primary/15 stroke-primary/30" strokeWidth="2" />
      <style>{`@keyframes window-glow { 0%,100% { opacity: 0.3; } 50% { opacity: 0.8; } }`}</style>
    </svg>
  );
}

/* ── Animated Flow Arrow ────────────────────────────────────── */
export function AnimatedArrow({ className }: { className?: string }) {
  return (
    <svg className={cn('w-6 h-6', className)} viewBox="0 0 24 24" fill="none">
      <path d="M5 12h14M12 5l7 7-7 7" className="stroke-primary" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        style={{ strokeDasharray: 30, strokeDashoffset: 0, animation: 'arrow-dash 1.5s ease infinite' }} />
      <style>{`@keyframes arrow-dash { 0% { stroke-dashoffset: 30; } 30% { stroke-dashoffset: 0; } 70% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -30; } }`}</style>
    </svg>
  );
}

/* ── Animated Glow Ring ─────────────────────────────────────── */
export function AnimatedGlowRing({ className }: { className?: string }) {
  return (
    <svg className={cn('w-full h-full', className)} viewBox="0 0 100 100" fill="none">
      <circle cx="50" cy="50" r="45" className="stroke-primary/10" strokeWidth="1"
        style={{ animation: 'ring-pulse 3s ease-in-out infinite' }} />
      <circle cx="50" cy="50" r="35" className="stroke-primary/15" strokeWidth="1"
        style={{ animation: 'ring-pulse 3s ease-in-out 0.5s infinite' }} />
      <circle cx="50" cy="50" r="25" className="stroke-primary/20" strokeWidth="1"
        style={{ animation: 'ring-pulse 3s ease-in-out 1s infinite' }} />
      <style>{`@keyframes ring-pulse { 0%,100% { opacity: 0.3; transform: scale(1); } 50% { opacity: 0.8; transform: scale(1.05); } }`}</style>
    </svg>
  );
}

/* ── Animated Metric Bar ────────────────────────────────────── */
export function AnimatedMetricBar({ value = 75, className }: { value?: number; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Processing</span>
        <span>{value}%</span>
      </div>
      <div className="h-2 rounded-full bg-border overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-all duration-1000"
          style={{ width: `${value}%`, animation: 'bar-grow 1.5s ease-out forwards' }} />
      </div>
      <style>{`@keyframes bar-grow { from { width: 0; } }`}</style>
    </div>
  );
}

/* ── Animated Dashboard Preview ─────────────────────────────── */
export function AnimatedDashboardPreview({ className }: { className?: string }) {
  return (
    <svg className={cn('w-full', className)} viewBox="0 0 400 260" fill="none">
      {/* Card BG */}
      <rect x="0" y="0" width="400" height="260" rx="16" className="fill-card stroke-border/50" strokeWidth="1" />
      
      {/* Header dots */}
      <circle cx="20" cy="20" r="4" className="fill-red-500/50" />
      <circle cx="34" cy="20" r="4" className="fill-yellow-500/50" />
      <circle cx="48" cy="20" r="4" className="fill-green-500/50" />
      
      {/* Title */}
      <text x="20" y="50" className="fill-foreground" fontSize="13" fontWeight="600" fontFamily="IBM Plex Sans,sans-serif">Business Overview</text>
      <text x="20" y="64" className="fill-muted-foreground" fontSize="10" fontFamily="IBM Plex Sans,sans-serif">Last updated 2 min ago</text>
      
      {/* Metric cards */}
      <rect x="20" y="80" width="110" height="60" rx="10" className="fill-muted/50" />
      <text x="35" y="105" className="fill-muted-foreground" fontSize="9" fontFamily="IBM Plex Sans,sans-serif">Applications</text>
      <text x="35" y="125" className="fill-foreground" fontSize="20" fontWeight="700" fontFamily="IBM Plex Sans,sans-serif">12</text>
      <text x="60" y="125" className="fill-green-500" fontSize="10" fontFamily="IBM Plex Sans,sans-serif">+3</text>

      <rect x="145" y="80" width="110" height="60" rx="10" className="fill-muted/50" />
      <text x="160" y="105" className="fill-muted-foreground" fontSize="9" fontFamily="IBM Plex Sans,sans-serif">Active</text>
      <text x="160" y="125" className="fill-foreground" fontSize="20" fontWeight="700" fontFamily="IBM Plex Sans,sans-serif">8</text>
      <text x="185" y="125" className="fill-green-500" fontSize="10" fontFamily="IBM Plex Sans,sans-serif">92%</text>

      <rect x="270" y="80" width="110" height="60" rx="10" className="fill-muted/50" />
      <text x="285" y="105" className="fill-muted-foreground" fontSize="9" fontFamily="IBM Plex Sans,sans-serif">Pending</text>
      <text x="285" y="125" className="fill-foreground" fontSize="20" fontWeight="700" fontFamily="IBM Plex Sans,sans-serif">4</text>
      <text x="310" y="125" className="fill-yellow-500" fontSize="10" fontFamily="IBM Plex Sans,sans-serif">Review</text>

      {/* Progress section */}
      <text x="20" y="170" className="fill-foreground" fontSize="11" fontWeight="600" fontFamily="IBM Plex Sans,sans-serif">Application #1084</text>
      <rect x="20" y="180" width="360" height="4" rx="2" className="fill-border">
        <animate attributeName="opacity" values="0.5;1;0.5" dur="2s" repeatCount="indefinite" />
      </rect>
      <rect x="20" y="180" width="240" height="4" rx="2" className="fill-primary"
        style={{ animation: 'progress-fill 2s ease-out forwards' }} />
      
      {/* Status items */}
      {[
        { label: 'Document Review', status: 'done', y: 195 },
        { label: 'Authority Submission', status: 'done', y: 212 },
        { label: 'License Processing', status: 'active', y: 229 },
      ].map((item) => (
        <g key={item.label}>
          <circle cx="25" cy={item.y + 3} r="4" 
            className={cn(item.status === 'done' ? 'fill-green-500' : 'fill-primary')} 
            style={item.status === 'active' ? { animation: 'status-pulse 1.5s ease infinite' } : {}} />
          <text x="36" y={item.y + 6} className="fill-muted-foreground" fontSize="10" fontFamily="IBM Plex Sans,sans-serif">{item.label}</text>
        </g>
      ))}

      {/* Bottom action bar */}
      <rect x="280" y="228" width="100" height="20" rx="10" className="fill-primary/20" />
      <text x="295" y="242" className="fill-primary" fontSize="9" fontWeight="600" fontFamily="IBM Plex Sans,sans-serif">View All →</text>

      <style>{`
        @keyframes progress-fill { from { width: 0; } to { width: 240; } }
        @keyframes status-pulse { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }
      `}</style>
    </svg>
  );
}

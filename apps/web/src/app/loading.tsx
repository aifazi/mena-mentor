export default function Loading() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background dot-pattern">
      <div className="relative flex flex-col items-center gap-8">
        <div className="relative w-20 h-20">
          <div
            className="absolute inset-0 rounded-full border-2 border-primary/10"
            style={{ animation: 'loading-ring 2s ease-in-out infinite' }}
          />
          <div
            className="absolute inset-2 rounded-full border-2 border-primary/20"
            style={{ animation: 'loading-ring 2s ease-in-out 0.3s infinite' }}
          />
          <div
            className="absolute inset-4 rounded-full border-2 border-primary/30"
            style={{ animation: 'loading-ring 2s ease-in-out 0.6s infinite' }}
          />
          <div
            className="absolute inset-6 rounded-full bg-primary/20"
            style={{ animation: 'loading-pulse 1.5s ease-in-out infinite' }}
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full bg-primary"
            style={{ animation: 'loading-dot 1.2s ease-in-out infinite' }}
          />
          <span
            className="w-2 h-2 rounded-full bg-primary"
            style={{ animation: 'loading-dot 1.2s ease-in-out 0.2s infinite' }}
          />
          <span
            className="w-2 h-2 rounded-full bg-primary"
            style={{ animation: 'loading-dot 1.2s ease-in-out 0.4s infinite' }}
          />
        </div>
      </div>
      <style>{`
        @keyframes loading-ring {
          0%, 100% { opacity: 0.2; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.08); }
        }
        @keyframes loading-pulse {
          0%, 100% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.15); }
        }
        @keyframes loading-dot {
          0%, 80%, 100% { opacity: 0.2; transform: translateY(0); }
          40% { opacity: 1; transform: translateY(-4px); }
        }
      `}</style>
    </div>
  );
}

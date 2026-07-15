import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background dot-pattern px-4">
      <div className="flex flex-col items-center text-center max-w-md">
        <svg className="w-64 h-64 mb-8" viewBox="0 0 200 200" fill="none">
          {/* Grid lines */}
          <line
            x1="20"
            y1="100"
            x2="180"
            y2="100"
            className="stroke-primary/10"
            strokeWidth="0.5"
            strokeDasharray="4 4"
          />
          <line
            x1="100"
            y1="20"
            x2="100"
            y2="180"
            className="stroke-primary/10"
            strokeWidth="0.5"
            strokeDasharray="4 4"
          />
          {/* Compass circle */}
          <circle
            cx="100"
            cy="100"
            r="65"
            className="stroke-primary/20"
            strokeWidth="1.5"
            style={{ animation: 'compass-ring 4s ease-in-out infinite' }}
          />
          <circle
            cx="100"
            cy="100"
            r="55"
            className="stroke-primary/15"
            strokeWidth="1"
            style={{ animation: 'compass-ring 4s ease-in-out 0.5s infinite' }}
          />
          <circle
            cx="100"
            cy="100"
            r="45"
            className="stroke-primary/10"
            strokeWidth="0.5"
            style={{ animation: 'compass-ring 4s ease-in-out 1s infinite' }}
          />
          {/* Compass needle */}
          <polygon
            points="100,40 106,95 94,95"
            className="fill-primary/60"
            style={{ animation: 'needle-n 2s ease-in-out infinite' }}
          />
          <polygon
            points="100,160 106,105 94,105"
            className="fill-primary/30"
            style={{ animation: 'needle-s 2s ease-in-out infinite' }}
          />
          {/* Center dot */}
          <circle
            cx="100"
            cy="100"
            r="5"
            className="fill-primary"
            style={{ animation: 'center-pulse 2s ease-in-out infinite' }}
          />
          {/* Direction markers */}
          <text
            x="100"
            y="22"
            textAnchor="middle"
            className="fill-primary/60 text-[10px] font-semibold"
            style={{ animation: 'label-fade 3s ease-in-out infinite' }}
          >
            N
          </text>
          <text
            x="100"
            y="184"
            textAnchor="middle"
            className="fill-primary/40 text-[10px] font-semibold"
            style={{ animation: 'label-fade 3s ease-in-out 0.5s infinite' }}
          >
            S
          </text>
          <text
            x="178"
            y="104"
            textAnchor="middle"
            className="fill-primary/40 text-[10px] font-semibold"
            style={{ animation: 'label-fade 3s ease-in-out 1s infinite' }}
          >
            E
          </text>
          <text
            x="22"
            y="104"
            textAnchor="middle"
            className="fill-primary/40 text-[10px] font-semibold"
            style={{ animation: 'label-fade 3s ease-in-out 1.5s infinite' }}
          >
            W
          </text>
          {/* Dashed path */}
          <path
            d="M100,100 Q130,60 160,80 Q170,90 165,110"
            className="stroke-primary/30"
            strokeWidth="1.5"
            strokeDasharray="6 4"
            fill="none"
            style={{ animation: 'dash-path 3s linear infinite' }}
          />
          {/* Pin / destination */}
          <circle
            cx="165"
            cy="110"
            r="4"
            className="fill-destructive"
            style={{ animation: 'pin-bounce 2s ease-in-out infinite' }}
          />
          <circle
            cx="165"
            cy="110"
            r="7"
            className="fill-destructive/20"
            style={{ animation: 'pin-ring 2s ease-in-out infinite' }}
          />
        </svg>

        <h1 className="font-display text-7xl sm:text-8xl font-bold gradient-text mb-4">404</h1>
        <p className="text-muted-foreground text-base sm:text-lg mb-8 leading-relaxed">
          Looks like you&apos;ve wandered off the map. This page doesn&apos;t exist or has been
          moved.
        </p>
        <Link
          href="/"
          className="corner-cut-lg relative bg-primary text-primary-foreground px-8 py-3 text-sm font-medium hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
        >
          Back Home
        </Link>
      </div>
      <style>{`
        @keyframes compass-ring {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.7; }
        }
        @keyframes needle-n {
          0%, 100% { transform: rotate(-8deg); transform-origin: 100px 100px; }
          50% { transform: rotate(8deg); transform-origin: 100px 100px; }
        }
        @keyframes needle-s {
          0%, 100% { transform: rotate(8deg); transform-origin: 100px 100px; }
          50% { transform: rotate(-8deg); transform-origin: 100px 100px; }
        }
        @keyframes center-pulse {
          0%, 100% { r: 5; opacity: 0.6; }
          50% { r: 7; opacity: 1; }
        }
        @keyframes label-fade {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.8; }
        }
        @keyframes dash-path {
          0% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: -100; }
        }
        @keyframes pin-bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        @keyframes pin-ring {
          0%, 100% { transform: scale(1); opacity: 0.3; }
          50% { transform: scale(1.5); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

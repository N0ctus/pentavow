import React from 'react';

export type PixelIconName =
  | 'coin'
  | 'gem'
  | 'feather'
  | 'heart'
  | 'sword'
  | 'shield'
  | 'scroll'
  | 'map'
  | 'classes'
  | 'sparkle'
  | 'trophy'
  | 'settings'
  | 'book'
  | 'users'
  | 'castle'
  | 'cloud'
  | 'user'
  | 'soundOn'
  | 'soundOff'
  | 'zap'
  | 'flag'
  | 'bag'
  | 'compass';

interface PixelUiIconProps {
  name: PixelIconName;
  className?: string;
}

/**
 * Crisp 12x12 / 16x16 nearest-neighbor pixel-art SVG UI icons matching Pentavow's 16-bit sprites.
 */
export const PixelUiIcon: React.FC<PixelUiIconProps> = ({ name, className = 'w-3.5 h-3.5' }) => {
  const shared = {
    viewBox: '0 0 12 12',
    shapeRendering: 'crispEdges' as const,
    className: `inline-block shrink-0 pixel-art ${className}`,
    'aria-hidden': true,
  };

  switch (name) {
    case 'coin':
      return (
        <svg {...shared}>
          <rect x="3" y="1" width="6" height="10" fill="#d97706" />
          <rect x="1" y="3" width="10" height="6" fill="#d97706" />
          <rect x="2" y="2" width="8" height="8" fill="#fbbf24" />
          <rect x="4" y="2" width="4" height="1" fill="#fef3c7" />
          <rect x="5" y="3" width="2" height="6" fill="#fef08a" />
          <rect x="8" y="4" width="1" height="4" fill="#b45309" />
        </svg>
      );
    case 'gem':
      return (
        <svg {...shared}>
          <rect x="4" y="1" width="4" height="2" fill="#67e8f9" />
          <rect x="2" y="3" width="8" height="3" fill="#22d3ee" />
          <rect x="2" y="6" width="8" height="2" fill="#06b6d4" />
          <rect x="4" y="8" width="4" height="2" fill="#0891b2" />
          <rect x="5" y="10" width="2" height="1" fill="#164e63" />
          <rect x="3" y="3" width="2" height="2" fill="#ecfeff" />
          <rect x="7" y="4" width="1" height="3" fill="#cffafe" />
        </svg>
      );
    case 'feather':
      return (
        <svg {...shared}>
          <rect x="8" y="1" width="3" height="2" fill="#fde68a" />
          <rect x="6" y="2" width="4" height="3" fill="#fbbf24" />
          <rect x="4" y="4" width="4" height="3" fill="#f59e0b" />
          <rect x="3" y="6" width="3" height="2" fill="#d97706" />
          <rect x="2" y="8" width="2" height="2" fill="#fef3c7" />
          <rect x="1" y="10" width="2" height="1" fill="#b45309" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...shared}>
          <rect x="2" y="2" width="3" height="2" fill="#f43f5e" />
          <rect x="7" y="2" width="3" height="2" fill="#f43f5e" />
          <rect x="1" y="3" width="10" height="4" fill="#e11d48" />
          <rect x="2" y="7" width="8" height="2" fill="#be123c" />
          <rect x="4" y="9" width="4" height="1" fill="#9f1239" />
          <rect x="5" y="10" width="2" height="1" fill="#881337" />
          <rect x="2" y="3" width="2" height="2" fill="#fda4af" />
        </svg>
      );
    case 'sword':
      return (
        <svg {...shared}>
          <rect x="9" y="1" width="2" height="2" fill="#e2e8f0" />
          <rect x="7" y="2" width="3" height="3" fill="#cbd5e1" />
          <rect x="5" y="4" width="3" height="3" fill="#94a3b8" />
          <rect x="3" y="6" width="3" height="2" fill="#cbd5e1" />
          <rect x="2" y="5" width="2" height="2" fill="#fbbf24" />
          <rect x="5" y="8" width="2" height="2" fill="#fbbf24" />
          <rect x="1" y="9" width="2" height="2" fill="#92400e" />
          <rect x="9" y="1" width="1" height="1" fill="#ffffff" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...shared}>
          <rect x="2" y="1" width="8" height="2" fill="#fbbf24" />
          <rect x="2" y="3" width="8" height="4" fill="#334155" />
          <rect x="3" y="3" width="6" height="4" fill="#475569" />
          <rect x="3" y="7" width="6" height="2" fill="#f59e0b" />
          <rect x="4" y="9" width="4" height="1" fill="#d97706" />
          <rect x="5" y="10" width="2" height="1" fill="#b45309" />
          <rect x="5" y="4" width="2" height="3" fill="#fbbf24" />
        </svg>
      );
    case 'scroll':
      return (
        <svg {...shared}>
          <rect x="2" y="1" width="8" height="2" fill="#d97706" />
          <rect x="3" y="2" width="6" height="8" fill="#fef3c7" />
          <rect x="4" y="4" width="4" height="1" fill="#92400e" />
          <rect x="4" y="6" width="4" height="1" fill="#92400e" />
          <rect x="4" y="8" width="3" height="1" fill="#b45309" />
          <rect x="2" y="9" width="8" height="2" fill="#b45309" />
        </svg>
      );
    case 'map':
      return (
        <svg {...shared}>
          <rect x="1" y="2" width="3" height="8" fill="#fde68a" />
          <rect x="4" y="1" width="4" height="8" fill="#f59e0b" />
          <rect x="8" y="2" width="3" height="8" fill="#d97706" />
          <rect x="2" y="4" width="2" height="3" fill="#10b981" />
          <rect x="5" y="3" width="2" height="3" fill="#38bdf8" />
          <rect x="9" y="5" width="1" height="2" fill="#ef4444" />
        </svg>
      );
    case 'classes':
      return (
        <svg {...shared}>
          <rect x="2" y="2" width="2" height="3" fill="#fde68a" />
          <rect x="5" y="1" width="2" height="4" fill="#fbbf24" />
          <rect x="8" y="2" width="2" height="3" fill="#fde68a" />
          <rect x="2" y="5" width="8" height="3" fill="#f59e0b" />
          <rect x="3" y="8" width="6" height="2" fill="#a855f7" />
          <rect x="5" y="6" width="2" height="1" fill="#38bdf8" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg {...shared}>
          <rect x="5" y="1" width="2" height="10" fill="#fbbf24" />
          <rect x="1" y="5" width="10" height="2" fill="#fbbf24" />
          <rect x="4" y="4" width="4" height="4" fill="#fef08a" />
          <rect x="5" y="5" width="2" height="2" fill="#ffffff" />
          <rect x="2" y="2" width="1" height="1" fill="#fde68a" />
          <rect x="9" y="9" width="1" height="1" fill="#fde68a" />
        </svg>
      );
    case 'trophy':
      return (
        <svg {...shared}>
          <rect x="2" y="1" width="8" height="2" fill="#fbbf24" />
          <rect x="1" y="2" width="1" height="3" fill="#d97706" />
          <rect x="10" y="2" width="1" height="3" fill="#d97706" />
          <rect x="3" y="3" width="6" height="3" fill="#f59e0b" />
          <rect x="4" y="6" width="4" height="2" fill="#d97706" />
          <rect x="5" y="8" width="2" height="2" fill="#b45309" />
          <rect x="3" y="10" width="6" height="1" fill="#fbbf24" />
          <rect x="4" y="2" width="2" height="2" fill="#fef3c7" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...shared}>
          <rect x="5" y="1" width="2" height="10" fill="#94a3b8" />
          <rect x="1" y="5" width="10" height="2" fill="#94a3b8" />
          <rect x="3" y="3" width="6" height="6" fill="#cbd5e1" />
          <rect x="4" y="4" width="4" height="4" fill="#0f172a" />
          <rect x="5" y="5" width="2" height="2" fill="#64748b" />
        </svg>
      );
    case 'book':
      return (
        <svg {...shared}>
          <rect x="2" y="1" width="8" height="10" fill="#b45309" />
          <rect x="3" y="2" width="6" height="8" fill="#fbbf24" />
          <rect x="4" y="3" width="4" height="2" fill="#fef3c7" />
          <rect x="4" y="6" width="4" height="1" fill="#92400e" />
          <rect x="2" y="1" width="1" height="10" fill="#78350f" />
        </svg>
      );
    case 'users':
      return (
        <svg {...shared}>
          <rect x="2" y="2" width="3" height="3" fill="#67e8f9" />
          <rect x="7" y="2" width="3" height="3" fill="#38bdf8" />
          <rect x="1" y="6" width="5" height="4" fill="#22d3ee" />
          <rect x="6" y="6" width="5" height="4" fill="#0284c7" />
        </svg>
      );
    case 'castle':
      return (
        <svg {...shared}>
          <rect x="1" y="2" width="2" height="2" fill="#c084fc" />
          <rect x="5" y="2" width="2" height="2" fill="#c084fc" />
          <rect x="9" y="2" width="2" height="2" fill="#c084fc" />
          <rect x="2" y="4" width="8" height="7" fill="#7e22ce" />
          <rect x="3" y="4" width="6" height="2" fill="#a855f7" />
          <rect x="5" y="7" width="2" height="4" fill="#0f172a" />
        </svg>
      );
    case 'cloud':
      return (
        <svg {...shared}>
          <rect x="4" y="2" width="4" height="2" fill="#6ee7b7" />
          <rect x="2" y="4" width="8" height="4" fill="#10b981" />
          <rect x="1" y="6" width="10" height="3" fill="#34d399" />
          <rect x="4" y="4" width="2" height="1" fill="#ecfdf5" />
        </svg>
      );
    case 'user':
      return (
        <svg {...shared}>
          <rect x="4" y="1" width="4" height="4" fill="#67e8f9" />
          <rect x="2" y="6" width="8" height="5" fill="#06b6d4" />
          <rect x="4" y="2" width="2" height="1" fill="#cffafe" />
        </svg>
      );
    case 'soundOn':
      return (
        <svg {...shared}>
          <rect x="1" y="4" width="3" height="4" fill="#38bdf8" />
          <rect x="4" y="3" width="2" height="6" fill="#22d3ee" />
          <rect x="6" y="2" width="1" height="8" fill="#67e8f9" />
          <rect x="8" y="4" width="1" height="4" fill="#a5f3fc" />
          <rect x="10" y="3" width="1" height="6" fill="#67e8f9" />
        </svg>
      );
    case 'soundOff':
      return (
        <svg {...shared}>
          <rect x="1" y="4" width="3" height="4" fill="#64748b" />
          <rect x="4" y="3" width="2" height="6" fill="#475569" />
          <rect x="8" y="4" width="1" height="1" fill="#f43f5e" />
          <rect x="10" y="4" width="1" height="1" fill="#f43f5e" />
          <rect x="9" y="5" width="1" height="2" fill="#f43f5e" />
          <rect x="8" y="7" width="1" height="1" fill="#f43f5e" />
          <rect x="10" y="7" width="1" height="1" fill="#f43f5e" />
        </svg>
      );
    case 'zap':
      return (
        <svg {...shared}>
          <rect x="6" y="1" width="3" height="2" fill="#fef08a" />
          <rect x="4" y="3" width="4" height="2" fill="#fbbf24" />
          <rect x="2" y="5" width="8" height="2" fill="#f59e0b" />
          <rect x="4" y="7" width="4" height="2" fill="#fbbf24" />
          <rect x="3" y="9" width="3" height="2" fill="#d97706" />
        </svg>
      );
    case 'flag':
      return (
        <svg {...shared}>
          <rect x="2" y="1" width="1" height="10" fill="#cbd5e1" />
          <rect x="3" y="2" width="7" height="4" fill="#f43f5e" />
          <rect x="5" y="3" width="4" height="2" fill="#fda4af" />
          <rect x="1" y="10" width="3" height="1" fill="#94a3b8" />
        </svg>
      );
    case 'bag':
      return (
        <svg {...shared}>
          <rect x="4" y="1" width="4" height="2" fill="#fde68a" />
          <rect x="2" y="3" width="8" height="8" fill="#d97706" />
          <rect x="3" y="4" width="6" height="6" fill="#f59e0b" />
          <rect x="5" y="5" width="2" height="2" fill="#fef3c7" />
        </svg>
      );
    case 'compass':
      return (
        <svg {...shared}>
          <rect x="3" y="1" width="6" height="10" fill="#fbbf24" />
          <rect x="1" y="3" width="10" height="6" fill="#fbbf24" />
          <rect x="2" y="2" width="8" height="8" fill="#0f172a" />
          <rect x="5" y="3" width="2" height="3" fill="#ef4444" />
          <rect x="5" y="6" width="2" height="3" fill="#38bdf8" />
        </svg>
      );
  }
};

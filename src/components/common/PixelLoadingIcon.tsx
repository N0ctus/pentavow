import React from 'react';

interface PixelLoadingIconProps {
  size?: number;
  label?: string;
  sublabel?: string;
  className?: string;
}

/**
 * 16-Bit Pixel-Art Pentavow Astral Sword & Five-Vow Gem Loader
 * Drawn on a hard-edged 16x16 pixel grid with stepped retro animation.
 */
export const PixelLoadingIcon: React.FC<PixelLoadingIconProps> = ({
  size = 56,
  label = 'LOADING...',
  sublabel,
  className = '',
}) => (
  <div className={`flex flex-col items-center justify-center select-none ${className}`}>
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      {/* Orbiting 5-Element Pixel Motes (stepped 8-frame pixel rotation) */}
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        shapeRendering="crispEdges"
        className="absolute inset-0 pixel-art animate-pixel-orbit pointer-events-none"
      >
        {/* Top Light (Gold) */}
        <rect x="11" y="1" width="2" height="2" fill="#fde047" />
        {/* Right Water (Cyan) */}
        <rect x="21" y="10" width="2" height="2" fill="#38bdf8" />
        {/* Bottom-Right Wind (Emerald) */}
        <rect x="17" y="20" width="2" height="2" fill="#34d399" />
        {/* Bottom-Left Fire (Crimson) */}
        <rect x="5" y="20" width="2" height="2" fill="#fb7185" />
        {/* Left Dark (Violet) */}
        <rect x="1" y="10" width="2" height="2" fill="#c084fc" />
      </svg>

      {/* Core 16x16 Pixel Astral Sword & Diamond Emblem (Stepped Bob) */}
      <svg
        viewBox="0 0 16 16"
        width={Math.round(size * 0.72)}
        height={Math.round(size * 0.72)}
        shapeRendering="crispEdges"
        className="pixel-art animate-pixel-bob"
      >
        {/* Dark 1px Pixel Ink Outline */}
        <rect x="7" y="1" width="2" height="1" fill="#04070f" />
        <rect x="6" y="2" width="1" height="4" fill="#04070f" />
        <rect x="9" y="2" width="1" height="4" fill="#04070f" />
        <rect x="4" y="6" width="8" height="4" fill="#04070f" />
        <rect x="5" y="10" width="6" height="2" fill="#04070f" />
        <rect x="6" y="12" width="4" height="2" fill="#04070f" />
        <rect x="7" y="14" width="2" height="1" fill="#04070f" />

        {/* Blade Tip & Steel Edge */}
        <rect x="7" y="2" width="2" height="1" fill="#e0f2fe" />
        <rect x="7" y="3" width="1" height="3" fill="#bae6fd" />
        <rect x="8" y="3" width="1" height="3" fill="#38bdf8" />

        {/* Golden Guard / Winged Cross */}
        <rect x="4" y="7" width="8" height="1" fill="#f59e0b" />
        <rect x="5" y="6" width="6" height="1" fill="#fde68a" />
        <rect x="3" y="7" width="1" height="2" fill="#b45309" />
        <rect x="12" y="7" width="1" height="2" fill="#b45309" />

        {/* Glowing Cyan Five-Vow Core Crystal */}
        <rect x="6" y="8" width="4" height="3" fill="#0ea5e9" />
        <rect x="7" y="8" width="2" height="2" fill="#67e8f9" />
        <rect x="7" y="8" width="1" height="1" fill="#ffffff" />
        <rect x="6" y="11" width="4" height="1" fill="#0369a1" />

        {/* Hilt & Pommel */}
        <rect x="7" y="12" width="2" height="1" fill="#f59e0b" />
        <rect x="7" y="13" width="2" height="1" fill="#fde047" />
      </svg>
    </div>

    {label && (
      <span className="font-pixel text-sm sm:text-base text-amber-300 tracking-wider uppercase mt-1.5 animate-pulse">
        {label}
      </span>
    )}
    {sublabel && (
      <span className="font-pixel text-xs text-slate-400 mt-0.5 text-center">
        {sublabel}
      </span>
    )}
  </div>
);

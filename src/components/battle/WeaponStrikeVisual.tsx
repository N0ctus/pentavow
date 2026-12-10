import React from 'react';
import { ElementType } from '../../types/game';
import { AnimatedWeaponIcon } from '../common/AnimatedWeaponIcon';

export interface WeaponStrikeData {
  id: string;
  weaponIcon: string;
  animatedIcon?: string;
  animFrames?: number;
  weaponName: string;
  element: ElementType;
  x: number;
  y: number;
  isUltimate?: boolean;
  isCrit?: boolean;
  angleOffset?: number;
}

export const WeaponStrikeVisual: React.FC<{ strike: WeaponStrikeData; centered?: boolean }> = ({
  strike,
  centered = true
}) => {
  const isUlt = !!strike.isUltimate;
  const size = isUlt ? 64 : 48;

  return (
    <div
      className="absolute pointer-events-none z-40 -translate-x-1/2 -translate-y-1/2"
      style={{
        left: centered ? '50%' : `${strike.x}%`,
        top: centered ? '50%' : `${strike.y}%`
      }}
    >
      {/* Crisp Sword / Weapon Sprite Appearance Only (No Heavy SVG/Blur Effects) */}
      <div
        className={isUlt ? 'animate-weapon-ult-slash' : 'animate-weapon-slash'}
        style={{
          transformOrigin: 'center center'
        }}
      >
        <AnimatedWeaponIcon
          icon={strike.weaponIcon}
          animatedIcon={strike.animatedIcon}
          animFrames={strike.animFrames}
          alt={strike.weaponName}
          frameDurationSec={0.09}
          className="select-none"
          style={{
            width: `${size}px`,
            height: `${size}px`,
            imageRendering: 'pixelated'
          }}
        />
      </div>
    </div>
  );
};

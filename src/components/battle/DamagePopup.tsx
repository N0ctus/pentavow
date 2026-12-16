import React from 'react';
import { DamagePopupItem } from '../../types/game';
import { getElementColor } from '../../utils/combatUtils';

interface DamagePopupProps {
  popups: DamagePopupItem[];
  damageTextMode?: 'ALL' | 'CRITS_ONLY' | 'CONDENSED';
}

export const DamagePopup: React.FC<DamagePopupProps> = ({ popups, damageTextMode = 'ALL' }) => {
  const filteredPopups = popups.filter(p => {
    if (damageTextMode === 'CRITS_ONLY') {
      return p.type === 'crit' || p.type === 'heal' || p.type === 'guard';
    }
    return true;
  });

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-40">
      {filteredPopups.map((p, idx) => {
        let textColor = '#ffffff';
        let prefix = '';
        let isLarge = false;

        if (p.type === 'crit') {
          textColor = '#facc15';
          prefix = 'CRIT! ';
          isLarge = true;
        } else if (p.type === 'weakness') {
          textColor = '#f59e0b';
          prefix = 'WEAK! ';
          isLarge = true;
        } else if (p.type === 'resist') {
          textColor = '#94a3b8';
          prefix = 'RESIST ';
        } else if (p.type === 'heal') {
          textColor = '#34d399';
          prefix = '+';
          isLarge = true;
        } else if (p.type === 'guard') {
          textColor = '#38bdf8';
          isLarge = true;
        } else if (p.type === 'shield') {
          textColor = '#38bdf8';
          if (typeof p.value === 'number') {
            prefix = 'SHIELD +';
          }
          isLarge = String(p.value).includes('GUARD');
        } else if (p.type === 'buff') {
          textColor = '#60a5fa';
        } else if (p.type === 'miss') {
          textColor = '#94a3b8';
        } else if (p.element) {
          textColor = getElementColor(p.element);
        }

        let displayValue = p.value;
        if (typeof p.value === 'number') {
          if (damageTextMode === 'CONDENSED' && p.value >= 1000) {
            displayValue = `${(p.value / 1000).toFixed(1)}k`;
          } else {
            displayValue = p.value.toLocaleString();
          }
        }

        // Interpolate X anchor from 0% at x=5 (left-aligned) to -100% at x=95 (right-aligned)
        // so numbers NEVER clip past the left/right edges on 320px-390px phone screens.
        const clampedX = Math.max(5, Math.min(95, p.x));
        const clampedY = Math.max(22, Math.min(78, p.y));
        const translateX = -Math.round(((clampedX - 5) / 90) * 100);
        // Stagger rapid simultaneous popups vertically so multi-hit numbers remain legible
        const staggerY = (idx % 4) * -14;

        return (
          <div
            key={p.id}
            className="absolute pointer-events-none select-none max-w-[90%]"
            style={{
              left: `${clampedX}%`,
              top: `${clampedY}%`,
              transform: `translate(${translateX}%, calc(-50% + ${staggerY}px))`,
            }}
          >
            <div
              className={`font-fighter-damage font-black animate-float-up whitespace-nowrap flex items-center uppercase leading-none ${
                isLarge
                  ? 'text-[clamp(12px,3.6vw,20px)] [@media(max-height:500px)]:text-[13px]'
                  : damageTextMode === 'CONDENSED'
                  ? 'text-[clamp(10px,2.8vw,14px)] [@media(max-height:500px)]:text-[11px]'
                  : 'text-[clamp(11px,3.1vw,17px)] [@media(max-height:500px)]:text-[12px]'
              }`}
              style={{
                color: textColor,
                textShadow: '1.5px 2px 0 #020617, -1px -1px 0 #020617, 0 2px 5px rgba(0,0,0,0.95)',
                WebkitTextStroke: isLarge ? '0.8px #020617' : '0.6px #020617'
              }}
            >
              {p.element && (
                <span className="font-pixel text-[7.5px] sm:text-[8.5px] not-italic uppercase mr-1 px-1 py-0.2 bg-slate-950/85 border border-current/45 font-bold tracking-wider">
                  {p.element}
                </span>
              )}
              <span>{prefix}{displayValue}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

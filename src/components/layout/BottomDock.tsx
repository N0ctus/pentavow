import React from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { Swords, Shield, Heart } from 'lucide-react';
import { PixelUiIcon } from '../common/PixelUiIcon';
import { getElementColor, getElementalMultiplier } from '../../utils/combatUtils';
import { WEAPON_MAP } from '../../data/weapons';
import { soundManager } from '../../utils/audioManager';
import { AnimatedWeaponIcon } from '../common/AnimatedWeaponIcon';

interface BottomDockProps {
  onTriggerSkill?: (weaponId: string) => void;
  playerCombatantCooldowns?: Record<string, number>;
  playerCombatantEther?: Record<string, number>;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  onTriggerSkill,
  playerCombatantCooldowns = {},
  playerCombatantEther = {}
}) => {
  const store = useGameStore();
  const isBattle = store.view === 'BATTLE';

  // If in Overworld: show the 4 Navigation Tabs
  if (!isBattle) {
    return (
      <nav className="landscape-compact-nav h-[66px] sm:h-20 w-full pixel-panel border-x-0 border-b-0 px-1.5 sm:px-2 flex items-center justify-around select-none z-30 shrink-0">
        <div className="w-full max-w-xl mx-auto flex items-center justify-around gap-1.5">
          <button
            onClick={() => {
              soundManager.playClick();
              if (store.activeTab === 'MAP') {
                window.dispatchEvent(new CustomEvent('open-world-atlas'));
              } else {
                gameActions.setActiveTab('MAP');
              }
            }}
            className={`flex flex-col items-center justify-center flex-1 min-w-0 min-h-[48px] [@media(max-height:500px)]:min-h-[40px] py-1 px-1 whitespace-nowrap cursor-pointer ${
              store.activeTab === 'MAP'
                ? 'pixel-btn-cyan font-black'
                : 'pixel-btn-slate text-slate-300 hover:brightness-110 font-bold'
            }`}
          >
            <PixelUiIcon name="map" className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 sm:mb-1" />
            <span className="font-pixel text-[10.5px] sm:text-[11px] leading-none flex items-center gap-0.5">
              {store.activeTab === 'MAP' && <span className="pixel-cursor text-[9px]">▶</span>}
              <span>{store.activeTab === 'MAP' ? 'Atlas' : 'Map'}</span>
            </span>
          </button>

          <button
            onClick={() => {
              soundManager.playClick();
              gameActions.setActiveTab('EQUIP');
              gameActions.completeNoviceStep(2);
            }}
            className={`flex flex-col items-center justify-center flex-1 min-w-0 min-h-[48px] [@media(max-height:500px)]:min-h-[40px] py-1 px-1 whitespace-nowrap cursor-pointer ${
              store.activeTab === 'EQUIP'
                ? 'pixel-btn-gold font-black'
                : 'pixel-btn-slate text-slate-300 hover:brightness-110 font-bold'
            }`}
          >
            <PixelUiIcon name="shield" className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 sm:mb-1" />
            <span className="font-pixel text-[10.5px] sm:text-[11px] leading-none flex items-center gap-0.5">
              {store.activeTab === 'EQUIP' && <span className="pixel-cursor text-[9px]">▶</span>}
              <span>Equip</span>
            </span>
          </button>

          <button
            onClick={() => {
              soundManager.playClick();
              gameActions.setActiveTab('JOBS');
              gameActions.completeNoviceStep(5);
            }}
            className={`flex flex-col items-center justify-center flex-1 min-w-0 min-h-[48px] [@media(max-height:500px)]:min-h-[40px] py-1 px-1 whitespace-nowrap cursor-pointer ${
              store.activeTab === 'JOBS'
                ? 'pixel-btn-gold font-black'
                : 'pixel-btn-slate text-slate-300 hover:brightness-110 font-bold'
            }`}
          >
            <PixelUiIcon name="classes" className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 sm:mb-1" />
            <span className="font-pixel text-[10.5px] sm:text-[11px] leading-none flex items-center gap-0.5">
              {store.activeTab === 'JOBS' && <span className="pixel-cursor text-[9px]">▶</span>}
              <span>Classes</span>
            </span>
          </button>

          <button
            onClick={() => {
              soundManager.playClick();
              gameActions.setActiveTab('SUMMON');
            }}
            className={`flex flex-col items-center justify-center flex-1 min-w-0 min-h-[48px] [@media(max-height:500px)]:min-h-[40px] py-1 px-1 relative whitespace-nowrap cursor-pointer ${
              store.activeTab === 'SUMMON'
                ? 'pixel-btn-gold font-black'
                : 'pixel-btn-slate text-amber-300 hover:brightness-110 font-bold'
            }`}
          >
            <PixelUiIcon name="sparkle" className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 sm:mb-1" />
            <span className="font-pixel text-[10.5px] sm:text-[11px] leading-none min-[400px]:hidden flex items-center gap-0.5">
              {store.activeTab === 'SUMMON' && <span className="pixel-cursor text-[9px]">▶</span>}
              <span>Summon</span>
            </span>
            <span className="font-pixel text-[10.5px] sm:text-[11px] leading-none hidden min-[400px]:flex items-center gap-0.5">
              {store.activeTab === 'SUMMON' && <span className="pixel-cursor text-[9px]">▶</span>}
              <span>Astral Summon</span>
            </span>
            {store.player.tesseraShards >= 100 && (
              <span className="absolute top-1 right-1.5 w-2 h-2 bg-amber-300 border border-slate-950 animate-ping" />
            )}
          </button>
        </div>
      </nav>
    );
  }

  // If in Battle: Show 5-Slot Weapon Hotbar + Utility controls
  const equippedWeapons = store.player.equippedWeaponIds
    .map(id => WEAPON_MAP[id])
    .filter(Boolean);

  const activeBattle = store.activeBattleId ? store.battles[store.activeBattleId] : null;
  const enemyElement = activeBattle?.enemyElement || activeBattle?.enemy?.element;

  return (
    <div className="landscape-compact-battle-dock h-[166px] sm:h-40 w-full pixel-panel border-x-0 border-b-0 px-2 py-1.5 flex flex-col justify-between select-none z-30 shrink-0">
      <div className="w-full max-w-2xl mx-auto flex flex-col justify-between h-full">
        {/* Top Utility Bar: Auto-Battle Toggle & Flee Button */}
        <div className="flex items-center justify-between px-1 sm:px-2 pt-0.5 [@media(max-height:500px)]:pt-0 gap-2">
        <div className="flex items-center space-x-2 min-w-0">
          <button
            onClick={() => gameActions.toggleAutoBattle()}
            className={`min-h-[30px] [@media(max-height:500px)]:min-h-[24px] px-3 [@media(max-height:500px)]:px-2 py-1 [@media(max-height:500px)]:py-0.5 font-pixel text-[10px] font-bold flex items-center space-x-1.5 shrink-0 touch-manipulation ${
              store.autoBattle
                ? 'pixel-btn-gold'
                : 'pixel-btn-slate text-slate-300'
            }`}
          >
            <PixelUiIcon name="zap" className="w-3 h-3" />
            <span>AUTO: {store.autoBattle ? 'ON' : 'OFF'}</span>
          </button>
          <span className="text-[10px] text-slate-400 font-medium truncate hidden sm:inline">
            {store.autoBattle ? 'Auto-striking every 2.0s' : '⚡ Tap cards or boss to strike!'}
          </span>
          <span className="text-[9px] text-slate-400 font-medium truncate sm:hidden">
            {store.autoBattle ? 'Auto 2.0s' : 'Tap cards/boss'}
          </span>
        </div>

        <button
          onClick={() => gameActions.fleeBattle()}
          className="min-h-[30px] [@media(max-height:500px)]:min-h-[24px] px-3 [@media(max-height:500px)]:px-2 py-1 [@media(max-height:500px)]:py-0.5 font-pixel text-[10px] font-bold pixel-btn-rose flex items-center space-x-1 shrink-0 touch-manipulation"
        >
          <PixelUiIcon name="flag" className="w-3 h-3" />
          <span>Flee</span>
        </button>
      </div>

      {/* 5-Slot Weapon Hotbar */}
      <div className="grid grid-cols-5 gap-1 sm:gap-1.5 items-stretch pb-1 px-0.5 sm:px-1">
        {Array.from({ length: 5 }).map((_, slotIdx) => {
          const weapon = equippedWeapons[slotIdx];
          if (!weapon) {
            if (slotIdx === 0 && equippedWeapons.length === 0) {
              return (
                <button
                  key="unarmed-basic-slot"
                  onClick={() => onTriggerSkill && onTriggerSkill('__unarmed__')}
                  className="landscape-compact-slot relative h-24 self-stretch pixel-socket border-amber-400/80 hover:brightness-110 flex flex-col items-center justify-between p-1 transition-all active:scale-95"
                >
                  <div className="w-full flex items-center justify-between text-[7px]">
                    <span className="font-black px-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      BASIC
                    </span>
                    <span className="text-emerald-400 font-bold">UNARMED</span>
                  </div>
                  <div className="flex flex-col items-center justify-center my-auto text-center">
                    <Swords className="w-6 h-6 mb-0.5 text-amber-300" />
                    <span className="text-[8.5px] font-black text-slate-100 leading-tight">
                      Basic Strike
                    </span>
                  </div>
                  <span className="text-[7px] text-emerald-400 font-mono font-bold">READY</span>
                </button>
              );
            }
            return (
              <div
                key={`empty-slot-${slotIdx}`}
                className="landscape-compact-slot h-24 pixel-socket opacity-75 flex flex-col items-center justify-center text-slate-500"
              >
                <span className="font-pixel text-[10px] font-bold">Slot {slotIdx + 1}</span>
                <span className="text-[8px] text-slate-600">Farm Mobs</span>
              </div>
            );
          }

          const cd = playerCombatantCooldowns[weapon.id] || 0;
          const ether = Math.min(100, playerCombatantEther[weapon.id] || 0);
          const isReadyUlt = ether >= 100;
          const isOnCooldown = cd > 0;
          const isReady = !isOnCooldown && !isReadyUlt;
          const elemColor = getElementColor(weapon.element);
          const isMainWeapon = slotIdx === 0;

          // Check if this weapon has an elemental advantage against the current enemy
          const isWeaknessAdvantage = enemyElement ? getElementalMultiplier(weapon.element, enemyElement) > 1.2 : false;

          // Role badge info (HEAL, DEF, DMG)
          const isHeal = weapon.effectType === 'HEAL';
          const isDef = weapon.effectType === 'BUFF_DEF';

          return (
            <button
              key={weapon.id}
              disabled={isOnCooldown && !isReadyUlt}
              onClick={() => onTriggerSkill && onTriggerSkill(weapon.id)}
              className={`landscape-compact-slot relative h-24 self-stretch flex flex-col items-center justify-between p-1 overflow-hidden ${
                isReadyUlt
                  ? 'pixel-panel-gold animate-pulse'
                  : isReady
                  ? 'pixel-socket hover:brightness-110 active:translate-y-[1px]'
                  : 'pixel-socket opacity-80'
              }`}
              style={{
                borderColor: isReadyUlt ? '#fbbf24' : isReady ? elemColor : '#334155',
                boxShadow: isReadyUlt
                  ? '0 0 16px rgba(245, 158, 11, 0.75)'
                  : isReady
                  ? `0 0 10px ${elemColor}44`
                  : undefined
              }}
            >
              {/* Cooldown pixel scrim overlay */}
              {isOnCooldown && !isReadyUlt && (
                <div className="absolute inset-0 pixel-scrim flex flex-col items-center justify-center z-20">
                  <span className="font-pixel text-sm font-bold text-white drop-shadow-[1px_1px_0_#000]">
                    {cd.toFixed(1)}s
                  </span>
                  <span className="font-pixel text-[7px] text-slate-300 uppercase tracking-widest mt-0.5">COOLDOWN</span>
                </div>
              )}

              {/* Slot Header: Element + Role Badge + Slot marker */}
              <div className="w-full flex items-center justify-between gap-0.5 text-[8px] z-10 shrink-0 min-w-0">
                <div className="flex items-center space-x-0.5 min-w-0">
                  <span
                    className="font-black px-1 py-0.2 rounded text-[6.5px] sm:text-[7px] uppercase tracking-wide border shadow-sm truncate"
                    style={{
                      backgroundColor: `${elemColor}22`,
                      color: elemColor,
                      borderColor: `${elemColor}60`
                    }}
                  >
                    {weapon.element}
                  </span>
                  <span className="hidden sm:inline-block font-mono text-[7px] font-black text-amber-300 bg-slate-950/80 border border-slate-700 px-1 rounded ml-0.5 shrink-0">
                    [{slotIdx + 1}]
                  </span>
                </div>

                {/* Role / Weakness Indicator */}
                {isWeaknessAdvantage ? (
                  <span className="text-[6px] font-black text-amber-300 bg-amber-950/90 border border-amber-400/80 px-1 rounded shadow animate-pulse shrink-0">
                    ⚡1.5x
                  </span>
                ) : isHeal ? (
                  <span className="text-[6px] font-black text-emerald-300 bg-emerald-950/80 border border-emerald-500/60 px-0.5 rounded flex items-center shrink-0">
                    <Heart className="w-1.5 h-1.5 text-emerald-400 fill-emerald-400 mr-0.5" />
                    HEAL
                  </span>
                ) : isDef ? (
                  <span className="text-[6px] font-black text-sky-300 bg-sky-950/80 border border-sky-500/60 px-0.5 rounded flex items-center shrink-0">
                    <Shield className="w-1.5 h-1.5 text-sky-400 mr-0.5" />
                    DEF
                  </span>
                ) : (
                  <span className="text-[7px] font-bold text-amber-400 shrink-0">
                    {weapon.rarity}★
                  </span>
                )}
              </div>

              {/* Weapon Icon & Skill Name */}
              <div className="relative flex flex-col items-center justify-center my-auto text-center w-full z-10 min-h-0">
                {isMainWeapon && (
                  <span className="absolute -top-0.5 left-0 text-[5.5px] font-black uppercase text-amber-300 bg-amber-950/90 border border-amber-500/50 px-1 rounded leading-tight z-20">
                    MAIN
                  </span>
                )}
                {weapon.icon || weapon.animatedIcon ? (
                  <AnimatedWeaponIcon
                    weapon={weapon}
                    className="w-7 h-7 [@media(max-height:500px)]:w-5 [@media(max-height:500px)]:h-5 mb-0.5 filter drop-shadow-[0_0_6px_rgba(255,255,255,0.4)]"
                  />
                ) : (
                  <Swords
                    className="w-5 h-5 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4 mb-0.5 transition-transform"
                    style={{ color: isReadyUlt ? '#fbbf24' : elemColor }}
                  />
                )}
                <span
                  className={`font-pixel text-[8px] [@media(max-height:500px)]:text-[7px] font-bold w-full leading-[1.05] line-clamp-1 sm:line-clamp-2 overflow-hidden break-words px-0.5 ${
                    isReadyUlt ? 'text-amber-200' : 'text-slate-100'
                  }`}
                >
                  {isReadyUlt ? weapon.ultimateSkillName : weapon.activeSkillName}
                </span>
              </div>

              {/* Pixel Ether Gauge Fill Bar & Ready Status */}
              <div className="w-full mt-auto z-10">
                <div className="w-full h-2 pixel-bar-track overflow-hidden relative">
                  <div
                    className={`h-full transition-all duration-200 ${
                      isReadyUlt
                        ? 'pixel-bar-fill-warn animate-pulse'
                        : 'pixel-bar-fill-ether'
                    }`}
                    style={{ width: `${ether}%` }}
                  />
                  {isReadyUlt && (
                    <span className="absolute inset-0 flex items-center justify-center font-pixel text-[7px] font-black text-slate-950 uppercase tracking-wider">
                      ⚡ ULTIMATE
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between text-[7px] text-slate-400 font-mono mt-0.5">
                  <span className={isReady ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                    {isReady ? 'READY' : 'ETH'}
                  </span>
                  <span>{Math.floor(ether)}%</span>
                </div>
              </div>
            </button>
          );
        })}
        </div>
      </div>
    </div>
  );
};

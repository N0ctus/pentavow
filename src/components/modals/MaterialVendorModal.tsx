import React, { useState } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { CRAFTING_MATERIALS, MaterialItem } from '../../data/materials';
import { soundManager } from '../../utils/audioManager';
import { Gem, Hammer, ShoppingBag, Sparkles, X } from 'lucide-react';
import { ModalSceneBackdrop } from '../common/ModalSceneBackdrop';

interface MaterialVendorModalProps {
  onClose: () => void;
  onGoToForge?: () => void;
}

const RARITY_STYLES: Record<1 | 2 | 3 | 4 | 5, { badge: string; border: string; tierLabel: string }> = {
  1: {
    badge: 'text-emerald-300 bg-emerald-950/90 border-emerald-500/40',
    border: 'border-emerald-500/35 hover:border-emerald-400/65',
    tierLabel: 'Tier I • +1 to +3',
  },
  2: {
    badge: 'text-amber-300 bg-amber-950/90 border-amber-500/40',
    border: 'border-amber-500/35 hover:border-amber-400/65',
    tierLabel: 'Tier II • +4 to +6',
  },
  3: {
    badge: 'text-cyan-300 bg-cyan-950/90 border-cyan-500/40',
    border: 'border-cyan-500/35 hover:border-cyan-400/65',
    tierLabel: 'Tier III • +7 to +9',
  },
  4: {
    badge: 'text-purple-200 bg-purple-950/90 border-purple-400/60',
    border: 'border-purple-500/45 hover:border-purple-400/80',
    tierLabel: 'Tier IV • +9 to +10 Masterwork',
  },
  5: {
    badge: 'text-amber-200 bg-gradient-to-r from-rose-950 to-amber-950 border-rose-400/75',
    border: 'border-rose-400/70 hover:border-amber-300 shadow-[0_0_16px_rgba(244,63,94,0.2)]',
    tierLabel: 'Tier V Mythic • +11 to +15 Over-Forge (Boss Drop Recommended)',
  },
};

export const MaterialVendorModal: React.FC<MaterialVendorModalProps> = ({ onClose, onGoToForge }) => {
  const store = useGameStore();
  const player = store.player;
  const [purchaseToast, setPurchaseToast] = useState<string | null>(null);

  const handleBuy = (mat: MaterialItem, qty: number) => {
    const ok = gameActions.buyMaterialWithShards(mat.id, qty);
    if (!ok) {
      soundManager.playDebuff();
      setPurchaseToast(`Need ${mat.shardCost * qty} Shards for x${qty} ${mat.name}!`);
      return;
    }
    soundManager.playLootGain();
    setPurchaseToast(`Purchased x${qty} ${mat.name} for ${mat.shardCost * qty} Shards!`);
  };

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-2.5 sm:p-4 animate-fadeIn select-none"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[94%] bg-slate-900 border-2 border-cyan-400/70 rounded-2xl shadow-[0_0_40px_rgba(6,182,212,0.28)] flex flex-col overflow-clip relative"
      >
        <ModalSceneBackdrop image="./battlegrounds/FFBE Downtown Mysidia.jpg" opacityClass="opacity-30" />
        {/* Header */}
        <div className="relative z-10 bg-gradient-to-r from-slate-950/90 via-cyan-950/80 to-slate-950/90 border-b border-cyan-500/40 px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src="./map/prop_merchant_stall.png"
                alt="Shard Bazaar"
                className="w-9 h-9 object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-base font-black text-cyan-200 tracking-wide uppercase flex items-center gap-1.5 leading-tight">
                <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
                <span>Goemon&apos;s Shard Bazaar</span>
              </h2>
              <p className="text-[9.5px] sm:text-[10px] text-slate-300 leading-tight line-clamp-1">
                Trade Tessera Shards for Forge Refinement Materials
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            <div className="flex items-center space-x-1 bg-slate-950/90 border border-cyan-400/50 px-2.5 py-1 rounded-full">
              <Gem className="w-3.5 h-3.5 text-cyan-300" />
              <span className="text-xs font-black text-cyan-200 font-mono">
                {player.tesseraShards.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                onClose();
              }}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-slate-800 text-slate-300 hover:text-white transition-colors touch-manipulation"
              aria-label="Close Merchant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Feedback Toast */}
        {purchaseToast && (
          <div className="mx-3 mt-2.5 px-3 py-1.5 rounded-xl bg-cyan-950/90 border border-cyan-400/60 text-[11px] font-bold text-cyan-100 flex items-center justify-between shrink-0 animate-fadeIn">
            <span className="flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{purchaseToast}</span>
            </span>
            <button
              type="button"
              onClick={() => setPurchaseToast(null)}
              className="text-slate-400 hover:text-white ml-2"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Material Stock Cards */}
        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto dark-scrollbar p-3 space-y-2.5">
          {Object.values(CRAFTING_MATERIALS).map(mat => {
            const owned = player.materials[mat.id] || 0;
            const style = RARITY_STYLES[mat.rarity];
            return (
              <div
                key={mat.id}
                className={`p-3 rounded-xl border bg-slate-950/85 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${style.border}`}
              >
                <div className="flex items-start space-x-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-slate-800/95 via-slate-900 to-slate-950 border border-cyan-400/35 shadow-[inset_0_0_12px_rgba(34,211,238,0.16)] flex items-center justify-center shrink-0">
                    <img
                      src={mat.icon}
                      alt={mat.name}
                      className="w-10 h-10 object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <h3 className="text-xs sm:text-sm font-black text-slate-100">{mat.name}</h3>
                      <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${style.badge}`}>
                        {style.tierLabel}
                      </span>
                      <span className="text-[10px] font-mono font-black text-cyan-300 bg-cyan-950/70 border border-cyan-500/40 px-1.5 py-0.2 rounded">
                        Owned: x{owned}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 leading-snug">{mat.description}</p>
                    <p className="text-[9px] text-amber-300/80 mt-0.5 font-semibold">
                      Also drops from: {mat.dropSource}
                    </p>
                  </div>
                </div>

                {/* Buy Quantity Buttons */}
                <div className="flex items-center gap-1.5 shrink-0 sm:flex-col sm:items-end">
                  <div className="flex items-center gap-1.5">
                    {[1, 5, 10].map(qty => {
                      const cost = mat.shardCost * qty;
                      const affordable = player.tesseraShards >= cost;
                      return (
                        <button
                          key={`${mat.id}-buy-${qty}`}
                          type="button"
                          disabled={!affordable}
                          onClick={() => handleBuy(mat, qty)}
                          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black border flex flex-col items-center min-w-[54px] transition-all touch-manipulation ${
                            affordable
                              ? 'bg-cyan-950/90 hover:bg-cyan-900/90 border-cyan-400/70 text-cyan-100 active:scale-95 shadow'
                              : 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          <span>+{qty}</span>
                          <span className="text-[9px] font-mono text-amber-300 flex items-center gap-0.5">
                            <Gem className="w-2.5 h-2.5 text-cyan-300" />
                            {cost}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Shortcut to Blacksmith Forge */}
        <div className="relative z-10 bg-slate-950/90 border-t border-slate-800 px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[10px] text-slate-400">
            Ready to temper your Mythic Relic or weapon?
          </span>
          {onGoToForge && (
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                onGoToForge();
              }}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 text-xs font-black flex items-center space-x-1.5 shadow hover:brightness-110 active:scale-95"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Open Muramasa Forge</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

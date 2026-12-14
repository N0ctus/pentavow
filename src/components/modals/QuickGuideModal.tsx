import React, { useState } from 'react';
import { soundManager } from '../../utils/audioManager';
import { ModalSceneBackdrop } from '../common/ModalSceneBackdrop';
import {
  Compass,
  Swords,
  Shield,
  Sparkles,
  Zap,
  Flame,
  X,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  FlameKindling,
} from 'lucide-react';

interface QuickGuideModalProps {
  onClose: () => void;
  onOpenFullCodex?: () => void;
}

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({ onClose, onOpenFullCodex }) => {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);

  const nextStep = () => {
    soundManager.playClick();
    if (activeStep < 3) {
      setActiveStep((prev) => (prev + 1) as 1 | 2 | 3);
    } else {
      onClose();
    }
  };

  const prevStep = () => {
    soundManager.playClick();
    if (activeStep > 1) {
      setActiveStep((prev) => (prev - 1) as 1 | 2 | 3);
    }
  };

  return (
    <div
      onClick={e => {
        if (e.target === e.currentTarget) {
          soundManager.playClick();
          onClose();
        }
      }}
      className="fixed sm:absolute inset-0 safe-area-shell z-[75] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-3 select-none animate-fadeIn"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-[420px] bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 border-2 border-amber-500/70 rounded-2xl shadow-[0_0_50px_rgba(245,158,11,0.35)] flex flex-col overflow-hidden max-h-[94dvh] sm:max-h-[92%] relative"
      >
        <ModalSceneBackdrop image="./battlegrounds/FFBE Elmaul Archives 2.jpg" opacityClass="opacity-30" />
        <div className="relative z-10 flex flex-col flex-1 min-h-0 overflow-hidden">
        
        {/* Header */}
        <div className="p-3 sm:p-3.5 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-300 font-black text-sm shrink-0">
              ⚡
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-amber-300 uppercase tracking-wide flex items-center gap-1.5 flex-wrap">
                <span>Quick Play Guide</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30 font-bold">
                  3 Minutes
                </span>
              </h2>
              <p className="text-[10px] text-slate-400 truncate">Everything you need to master Pentavow</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Guide"
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            className="w-8 h-8 rounded-full text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            title="Close Guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Pill Bar */}
        <div className="flex items-center justify-between bg-slate-950 px-4 py-2 border-b border-slate-800 shrink-0 text-[10px] font-black uppercase">
          <button
            onClick={() => {
              soundManager.playClick();
              setActiveStep(1);
            }}
            className={`flex items-center space-x-1 transition-all ${
              activeStep === 1 ? 'text-amber-300 scale-105' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${
              activeStep === 1 ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'
            }`}>1</span>
            <span>Move</span>
          </button>

          <span className="text-slate-700">→</span>

          <button
            onClick={() => {
              soundManager.playClick();
              setActiveStep(2);
            }}
            className={`flex items-center space-x-1 transition-all ${
              activeStep === 2 ? 'text-rose-400 scale-105' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${
              activeStep === 2 ? 'bg-rose-500 text-white font-bold' : 'bg-slate-800 text-slate-400'
            }`}>2</span>
            <span>Combat</span>
          </button>

          <span className="text-slate-700">→</span>

          <button
            onClick={() => {
              soundManager.playClick();
              setActiveStep(3);
            }}
            className={`flex items-center space-x-1 transition-all ${
              activeStep === 3 ? 'text-cyan-300 scale-105' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${
              activeStep === 3 ? 'bg-cyan-400 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'
            }`}>3</span>
            <span>Grow</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs text-slate-200">
          
          {/* STEP 1: MOVE & ENCOUNTER */}
          {activeStep === 1 && (
            <div className="space-y-3 animate-fadeIn">
              <div className="bg-gradient-to-r from-amber-950/40 via-slate-900/60 to-slate-900/60 border border-amber-500/30 rounded-xl p-3 space-y-1.5">
                <div className="flex items-center space-x-2 text-amber-300 font-bold text-xs">
                  <Compass className="w-4 h-4 text-amber-400" />
                  <span>1. How to Move & Explore</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  You start inside the South <strong>Safe Haven</strong> courtyard (HP regenerates to 100% here).
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[10px]">
                  <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800">
                    <strong className="text-cyan-300 block mb-0.5">🖱️ Click or Tap</strong>
                    <span className="text-slate-400">Click anywhere on the terrain to auto-walk with smart pathfinding.</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800">
                    <strong className="text-cyan-300 block mb-0.5">⌨️ WASD / Arrows</strong>
                    <span className="text-slate-400">Hold keyboard keys for direct 60fps movement.</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-1.5">
                <div className="flex items-center space-x-2 text-emerald-300 font-bold text-xs">
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>2. Starting Battles</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Walk <strong>North</strong> past the stone pillars into the wild. Roaming field monsters appear as animated sprites.
                </p>
                <div className="p-2 rounded-lg bg-slate-950/70 border border-emerald-500/30 text-[10px] text-emerald-200 flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>Step on any roaming monster</strong> to instantly trigger a real-time battle!</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: COMBAT, WEAKNESS & GUARD */}
          {activeStep === 2 && (
            <div className="space-y-3 animate-fadeIn">
              <div className="bg-gradient-to-r from-rose-950/40 via-slate-900/60 to-slate-900/60 border border-rose-500/30 rounded-xl p-3 space-y-1.5">
                <div className="flex items-center space-x-2 text-rose-300 font-bold text-xs">
                  <Zap className="w-4 h-4 text-rose-400" />
                  <span>No-Mana 5-Weapon Hotbar</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  In battle, you attack automatically every 2 seconds with Slot 1.
                </p>
                <ul className="text-[10px] text-slate-300 space-y-1 list-disc list-inside">
                  <li><strong>Tap any weapon card</strong> below to trigger its active skill on its own cooldown.</li>
                  <li>Skills build <strong>Ether (0-100%)</strong>. When glowing gold, tap to unleash the supreme <strong>Ultimate</strong>!</li>
                </ul>
              </div>

              <div className="bg-slate-900/70 border border-amber-500/30 rounded-xl p-3 space-y-2">
                <div className="flex items-center space-x-2 text-amber-300 font-bold text-xs">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <span>Elemental Weakness: +75% Extra Damage</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-[8.5px] sm:text-[10px] text-center font-mono font-bold text-slate-200 tracking-tight whitespace-nowrap overflow-x-auto">
                  🔥 Fire &gt; 🍃 Wind &gt; 🪨 Earth &gt; ⚡ Thunder &gt; 💧 Water &gt; 🔥 Fire
                </div>
                <p className="text-[10px] text-slate-400">
                  ☀️ Light and 🌑 Dark counter each other for lethal double damage. Always attack with the enemy&apos;s weakness!
                </p>
              </div>

              <div className="bg-slate-900/70 border border-cyan-500/30 rounded-xl p-2.5 text-[10px] flex items-center space-x-2 text-cyan-200">
                <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0" />
                <span>
                  <strong>[GUARD] Button:</strong> Watch the enemy attack timer! Tap GUARD right before their strike to parry and block 50-100% incoming damage.
                </span>
              </div>
            </div>
          )}

          {/* STEP 3: PROGRESSION, FORGE & JOBS */}
          {activeStep === 3 && (
            <div className="space-y-3 animate-fadeIn">
              <div className="bg-gradient-to-r from-cyan-950/40 via-slate-900/60 to-slate-900/60 border border-cyan-500/30 rounded-xl p-3 space-y-2">
                <div className="flex items-center space-x-2 text-cyan-300 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <span>How to Grow Stronger</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div className="p-2 rounded-lg bg-slate-950/80 border border-amber-500/30">
                    <strong className="text-amber-300 block mb-0.5">⚒️ [Equip] Tab</strong>
                    <span className="text-slate-400">Forge-refine weapons (+1 to +10) with Gold to multiply base ATK.</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/80 border border-purple-500/30">
                    <strong className="text-purple-300 block mb-0.5">👑 [Classes] Tab</strong>
                    <span className="text-slate-400">Level up your class, switch skins, and evolve into 17 masteries.</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/80 border border-cyan-500/30">
                    <strong className="text-cyan-300 block mb-0.5">✨ Astral Summon</strong>
                    <span className="text-slate-400">Use Tessera Shards to summon rare 3★-5★ weapons &amp; hero skins.</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/80 border border-emerald-500/30">
                    <strong className="text-emerald-300 block mb-0.5">🤝 Co-op Multiplayer</strong>
                    <span className="text-slate-400">Drop into allies&apos; battles to fight raid bosses side-by-side!</span>
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-200 flex items-center justify-between">
                <span>Want to see full damage formulas &amp; boss stats?</span>
                {onOpenFullCodex && (
                  <button
                    onClick={() => {
                      soundManager.playClick();
                      onOpenFullCodex();
                    }}
                    className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold border border-amber-500/40 transition-colors"
                  >
                    Open Codex
                  </button>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Footer Navigation Buttons */}
        <div className="p-3 bg-slate-900/90 border-t border-slate-800 flex items-center justify-between shrink-0">
          {activeStep > 1 ? (
            <button
              onClick={prevStep}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center space-x-1 transition-all active:scale-95"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          <button
            onClick={nextStep}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center space-x-1.5 shadow-lg active:scale-95 transition-all"
          >
            <span>{activeStep === 3 ? "Got It! Let's Hunt" : 'Next Step'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};

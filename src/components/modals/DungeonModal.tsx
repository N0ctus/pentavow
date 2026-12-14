import React, { useState } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { DUNGEONS } from '../../data/dungeons';
import { soundManager } from '../../utils/audioManager';
import {
  calculateBattleRewards,
  getDungeonMinEntryLevel,
  getElementBgClass,
} from '../../utils/combatUtils';
import { Castle, Coins, Gem, Lock, Shield, Sparkles, Swords, Users, X, ChevronRight } from 'lucide-react';
import { ModalSceneBackdrop } from '../common/ModalSceneBackdrop';

interface DungeonModalProps {
  onClose: () => void;
}

export const DungeonModal: React.FC<DungeonModalProps> = ({ onClose }) => {
  const store = useGameStore();
  const [soloMode, setSoloMode] = useState(false);
  const currentJobLv = store.player.jobs?.[store.player.currentJob]?.level || 1;

  const handleStartDungeon = (dungeonId: string) => {
    soundManager.playUltimate();
    if (gameActions.startDungeonBattle(dungeonId, { soloMode })) {
      onClose();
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
      className="fixed sm:absolute inset-0 safe-area-shell bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-3 select-none animate-fadeIn"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-[410px] max-h-[94dvh] sm:max-h-[90%] bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-purple-500/50 rounded-2xl p-3 sm:p-4 shadow-[0_0_30px_rgba(139,92,246,0.35)] flex flex-col overflow-hidden relative"
      >
        <ModalSceneBackdrop image="./battlegrounds/FFBE Crystal Tower Entrance.jpg" opacityClass="opacity-35" />
        <div className="relative z-10 flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-purple-500/20 border border-purple-400 flex items-center justify-center shrink-0">
              <Castle className="w-4 h-4 sm:w-5 sm:h-5 text-purple-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm text-slate-100 truncate">Elemental Dungeon Trials</h3>
              <p className="text-[10px] text-purple-300">
                Your {store.player.currentJob.replace(/_/g, ' ')} Level: <strong className="text-amber-300">Lv.{currentJobLv}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Dungeons"
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            className="w-8 h-8 rounded-full text-slate-300 hover:text-white bg-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* AI Squad vs True Solo Toggle */}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              setSoloMode(false);
            }}
            className={`py-1.5 px-2 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 transition-all ${
              !soloMode
                ? 'bg-purple-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3 h-3" />
            <span>With AI Squad</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              setSoloMode(true);
            }}
            className={`py-1.5 px-2 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 transition-all ${
              soloMode
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Swords className="w-3 h-3" />
            <span>True Solo (+25% EXP)</span>
          </button>
        </div>

        {/* Dungeons List */}
        <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1">
          {DUNGEONS.map(d => {
            const minLv = getDungeonMinEntryLevel(d.recommendedLevel, d.minLevel);
            const isLocked = currentJobLv < minLv;
            const isUnderRecommended = !isLocked && currentJobLv < d.recommendedLevel - 2;
            const scaledRewards = calculateBattleRewards({
              enemyLevel: d.recommendedLevel,
              isDungeon: true,
              dungeonRewardExp: d.rewardExp,
              dungeonRewardGold: d.rewardGold,
              dungeonRewardShards: d.rewardShards,
              isTrueSolo: soloMode,
            });

            return (
              <div
                key={d.id}
                className={`p-3 rounded-xl border transition-all flex flex-col justify-between ${
                  isLocked
                    ? 'border-rose-900/50 bg-slate-900/50 opacity-85'
                    : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1 gap-1">
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${getElementBgClass(d.element)}`}>
                      {d.element} ELEMENT
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-[9px] font-bold text-slate-300 bg-slate-950 border border-slate-700 px-1.5 py-0.5 rounded">
                        Min Lv.{minLv}
                      </span>
                      <span className="text-[10px] font-bold text-amber-400 bg-amber-950/60 border border-amber-500/30 px-1.5 py-0.5 rounded">
                        Rec. Lv.{d.recommendedLevel}
                      </span>
                    </div>
                  </div>

                  <h4 className="font-black text-sm text-slate-100">{d.name}</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{d.description}</p>

                  {isUnderRecommended && (
                    <div className="mt-1.5 px-2 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-[9px] font-bold text-amber-200 flex items-center gap-1">
                      <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>Under-leveled: boss armor &amp; heavy suppression active!</span>
                    </div>
                  )}

                  {/* 3 Waves breakdown */}
                  <div className="mt-2 bg-slate-950/70 rounded-lg p-2 border border-slate-800/80">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Expedition Waves (3 Stages)
                    </span>
                    <div className="flex items-center justify-between text-[8.5px] text-slate-300 font-mono gap-1 flex-wrap">
                      <span>W1: {d.waves[0].enemyName}</span>
                      <span>-&gt;</span>
                      <span>W2: {d.waves[1].enemyName}</span>
                      <span>-&gt;</span>
                      <span className="text-amber-400 font-bold">W3: {d.waves[2].enemyName}</span>
                    </div>
                  </div>
                </div>

                {/* Footer: Rewards & Launch Button */}
                <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2 text-[9.5px] flex-wrap">
                    <div className="flex items-center space-x-0.5 text-cyan-300 font-mono font-bold">
                      <Sparkles className="w-3 h-3 text-cyan-400" />
                      <span>+{scaledRewards.exp.toLocaleString()} XP</span>
                    </div>
                    <div className="flex items-center space-x-0.5 text-amber-300 font-mono font-bold">
                      <Coins className="w-3 h-3 text-amber-400" />
                      <span>+{scaledRewards.gold.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center space-x-0.5 text-emerald-300 font-mono font-bold">
                      <Gem className="w-3 h-3 text-emerald-400" />
                      <span>+{scaledRewards.shards}</span>
                    </div>
                  </div>

                  {isLocked ? (
                    <span className="px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase bg-rose-950/80 border border-rose-500/50 text-rose-300 flex items-center space-x-1 shrink-0">
                      <Lock className="w-3 h-3" />
                      <span>Lv.{minLv} Req</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => handleStartDungeon(d.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 active:scale-95 text-white shadow flex items-center space-x-1 shrink-0"
                    >
                      <span>{soloMode ? 'Solo Raid' : 'Enter Raid'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        </div>
      </div>
    </div>
  );
};

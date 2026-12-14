import React, { useState } from 'react';
import { useGameStore, gameActions, calculatePlayerStats } from '../../state/useGameStore';
import { soundManager } from '../../utils/audioManager';
import { JOB_DEFINITIONS, EXP_TABLE, MAX_JOB_LEVEL } from '../../data/jobs';
import { SpriteRenderer } from '../common/SpriteRenderer';
import { ClassIcon } from '../common/ClassIcon';
import { User, Edit2, Check, X, Shield, Swords, Sparkles, Heart, Award, Crown, Gift, Search } from 'lucide-react';
import {
  formatTitleStats,
  getAllTitleProgress,
  getTitleStatModifiers,
} from '../../utils/achievementUtils';
import { CRAFTING_MATERIALS } from '../../data/materials';
import { ModalSceneBackdrop } from '../common/ModalSceneBackdrop';

interface ProfileModalProps {
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose }) => {
  const store = useGameStore();
  const player = store.player;
  const currentJob = player.currentJob;
  const jobDef = JOB_DEFINITIONS[currentJob];
  const jobProgress = player.jobs[currentJob] || { level: 1, exp: 0 };
  const isMaxLevel = jobProgress.level >= MAX_JOB_LEVEL;
  const maxExpForLevel = isMaxLevel ? 1 : (EXP_TABLE[jobProgress.level] || 100);
  const expPercent = isMaxLevel ? 100 : Math.min(100, Math.floor((jobProgress.exp / maxExpForLevel) * 100));
  const computedStats = calculatePlayerStats(player);

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(player.name);
  const [toastMessage, setToastMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'DOSSIER' | 'TITLES'>('DOSSIER');
  const [titleFilter, setTitleFilter] = useState<'ALL' | 'UNLOCKED' | 'HUNT' | 'BOSS' | 'EXPLORATION' | 'COLLECTION' | 'PVP'>('ALL');
  const [titleSearch, setTitleSearch] = useState('');

  const titleEntries = getAllTitleProgress(player);
  const titleMods = getTitleStatModifiers(player);
  const unclaimedCount = titleEntries.filter(e => e.unlocked && !e.claimed).length;
  const titleSearchNorm = titleSearch.trim().toLowerCase();
  const filteredTitleEntries = titleEntries.filter(e => {
    if (titleFilter === 'UNLOCKED' && !e.unlocked) return false;
    if (titleFilter !== 'ALL' && titleFilter !== 'UNLOCKED' && e.title.category !== titleFilter) return false;
    if (!titleSearchNorm) return true;
    return (
      e.title.label.toLowerCase().includes(titleSearchNorm) ||
      e.title.requirementLabel.toLowerCase().includes(titleSearchNorm)
    );
  });

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSaveName = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    soundManager.playClick();
    gameActions.setPlayerName(trimmed);
    setIsEditingName(false);
    setToastMessage('Name updated successfully!');
    setTimeout(() => setToastMessage(''), 2500);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSaveName();
    } else if (e.key === 'Escape') {
      setNameInput(player.name);
      setIsEditingName(false);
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
        className="w-full max-w-[400px] max-h-[92dvh] sm:max-h-[92%] bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 border-2 border-amber-500/60 rounded-2xl p-3 sm:p-4 shadow-2xl flex flex-col overflow-hidden relative"
      >
        <ModalSceneBackdrop image="./battlegrounds/FFBE Elmaul Archives.jpg" opacityClass="opacity-30" />
        <div className="relative z-10 flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 sm:pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/50 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm text-slate-100 truncate">Hunter Passport</h3>
              <p className="text-[10px] text-slate-400 truncate">Character Identity &amp; Combat Dossier</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Hunter Passport"
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            className="w-8 h-8 rounded-full text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Character Visual Showcase (hidden above tabs on ultra-short <480px landscape where it appears cleanly inside Dossier scroll instead) */}
        <div className="mt-2 sm:mt-3 bg-gradient-to-br from-amber-950/30 via-slate-900 to-slate-950 border border-amber-500/30 rounded-xl p-2 sm:p-3 flex items-center space-x-2.5 sm:space-x-3 shadow-inner shrink-0 [@media(max-height:500px)]:hidden">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-950 rounded-xl border border-amber-500/40 flex items-center justify-center overflow-hidden shrink-0 shadow-lg relative">
            <SpriteRenderer
              job={currentJob}
              skin={player.equippedSkins?.[currentJob]}
              scale={1.2}
              isPlayer={true}
              name={player.name}
            />
          </div>

          <div className="flex-1 min-w-0">
            {/* Title */}
            <span className={`text-[9.5px] font-black uppercase tracking-wider inline-block px-1.5 py-0.5 rounded border ${titleMods.equippedTitle.badgeClass}`}>
              [{titleMods.equippedTitle.label}]
            </span>

            {/* Editable Name Field */}
            {isEditingName ? (
              <div className="flex items-center space-x-1.5 mt-1">
                <input
                  type="text"
                  maxLength={16}
                  value={nameInput}
                  onChange={e => setNameInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  autoFocus
                  placeholder="Enter name..."
                  className="w-full bg-slate-950 border border-amber-400 rounded px-2 py-0.5 text-xs font-bold text-amber-300 outline-none focus:ring-1 focus:ring-amber-400"
                />
                <button
                  onClick={handleSaveName}
                  disabled={!nameInput.trim()}
                  className="p-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 transition-all shadow"
                  title="Confirm"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setNameInput(player.name);
                    setIsEditingName(false);
                  }}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all"
                  title="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-1.5 mt-0.5">
                <span className="text-sm font-black text-slate-100 truncate">{player.name}</span>
                <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-950 border border-slate-700/80 px-1.5 py-0.5 rounded shadow-inner" title="Unique Hunter Discriminator Tag">
                  #{player.hunterTag || '1000'}
                </span>
                <button
                  onClick={() => {
                    soundManager.playClick();
                    setIsEditingName(true);
                  }}
                  className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-amber-300 hover:bg-slate-800 rounded transition-colors shrink-0"
                  title="Change Name"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                </button>
              </div>
            )}

            {/* Class & Level */}
            <div className="flex items-center space-x-1.5 mt-1.5">
              <ClassIcon job={currentJob} size="xs" showTooltip={false} />
              <span className="text-[10px] font-bold text-amber-300 leading-none">{jobDef.name}</span>
              <span className="text-[9px] font-bold text-slate-950 bg-amber-400 px-1.5 py-0.2 rounded-full leading-none">
                Lv.{jobProgress.level}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Bar: Combat Dossier vs Titles & Achievements */}
        <div className="mt-2 sm:mt-3 grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
          <button
            onClick={() => {
              soundManager.playClick();
              setActiveTab('DOSSIER');
            }}
            className={`min-h-[30px] py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider transition-all ${
              activeTab === 'DOSSIER'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Combat Dossier
          </button>
          <button
            onClick={() => {
              soundManager.playClick();
              setActiveTab('TITLES');
            }}
            className={`min-h-[30px] py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1 relative ${
              activeTab === 'TITLES'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crown className="w-3 h-3" />
            <span>Titles ({titleMods.unlockedCount}/{titleMods.totalCount})</span>
            {unclaimedCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            )}
          </button>
        </div>

        {/* Toast Notification */}
        {toastMessage && (
          <div className="mt-2 text-[10px] text-emerald-400 bg-emerald-950/60 border border-emerald-500/40 px-2 py-1 rounded-lg flex items-center space-x-1.5 shrink-0">
            <Check className="w-3 h-3" />
            <span>{toastMessage}</span>
          </div>
        )}

        {activeTab === 'DOSSIER' ? (
          <div className="mt-2 sm:mt-3 flex-1 min-h-0 overflow-y-auto dark-scrollbar pr-0.5 space-y-2.5">
            {/* Compact Showcase copy visible strictly in short landscape (<500px tall) so identity stays accessible without squeezing scroll */}
            <div className="hidden [@media(max-height:500px)]:flex bg-gradient-to-br from-amber-950/30 via-slate-900 to-slate-950 border border-amber-500/30 rounded-xl p-2 items-center space-x-2.5 shadow-inner">
              <div className="w-12 h-12 bg-slate-950 rounded-lg border border-amber-500/40 flex items-center justify-center overflow-hidden shrink-0">
                <SpriteRenderer job={currentJob} skin={player.equippedSkins?.[currentJob]} scale={0.75} isPlayer={true} name={player.name} />
              </div>
              <div className="min-w-0 flex-1">
                <span className={`text-[9px] font-black uppercase px-1 rounded border ${titleMods.equippedTitle.badgeClass}`}>
                  [{titleMods.equippedTitle.label}]
                </span>
                <div className="text-xs font-black text-slate-100 truncate mt-0.5">
                  {player.name} <span className="text-[10px] text-amber-300 font-bold">Lv.{jobProgress.level} {jobDef.name}</span>
                </div>
              </div>
            </div>
            {!isEditingName && (
              <button
                onClick={() => {
                  soundManager.playClick();
                  setIsEditingName(true);
                }}
                className="w-full py-2 rounded-xl bg-slate-900/90 hover:bg-slate-850 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center justify-center space-x-1.5 transition-all shadow active:scale-98"
              >
                <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Change Character Name</span>
              </button>
            )}

            {/* Active & Static Title Mastery Card */}
            <div className="bg-amber-950/20 border border-amber-500/35 rounded-xl p-2.5 space-y-1">
              <div className="flex items-center justify-between text-[9.5px]">
                <span className="font-black text-amber-300 uppercase tracking-wider flex items-center gap-1">
                  <Crown className="w-3 h-3" />
                  <span>Title Power ({titleMods.unlockedCount}/{titleMods.totalCount})</span>
                </span>
                <span className="text-[9px] font-bold text-emerald-300">
                  +{titleMods.staticHpPct}% Static HP/ATK/MATK
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {formatTitleStats(titleMods.equippedTitle.stats).map(tok => (
                  <span key={tok} className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-amber-500/30 text-amber-200">
                    Active: {tok}
                  </span>
                ))}
              </div>
            </div>

            {/* Hunter Stats Dossier */}
            <div className="bg-slate-950/80 rounded-xl p-3 border border-slate-800 space-y-2">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
                <Award className="w-3 h-3 text-amber-400" />
                <span>Combat Dossier</span>
              </span>

              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div className="flex items-center space-x-1.5 bg-slate-900/70 p-1.5 rounded-lg border border-slate-800">
                  <Heart className="w-3 h-3 text-rose-400" />
                  <div className="flex flex-col">
                    <span className="text-slate-400 text-[8px]">Max Health</span>
                    <span className="font-bold text-slate-200">{computedStats.maxHp.toLocaleString()} HP</span>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 bg-slate-900/70 p-1.5 rounded-lg border border-slate-800">
                  <Swords className="w-3 h-3 text-amber-400" />
                  <div className="flex flex-col">
                    <span className="text-slate-400 text-[8px]">Total Attack</span>
                    <span className="font-bold text-slate-200">
                      {computedStats.atk.toLocaleString()} ATK
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 bg-slate-900/70 p-1.5 rounded-lg border border-slate-800">
                  <Sparkles className="w-3 h-3 text-cyan-400" />
                  <div className="flex flex-col">
                    <span className="text-slate-400 text-[8px]">Magic Attack</span>
                    <span className="font-bold text-slate-200">
                      {computedStats.matk.toLocaleString()} MATK
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 bg-slate-900/70 p-1.5 rounded-lg border border-slate-800">
                  <Shield className="w-3 h-3 text-blue-400" />
                  <div className="flex flex-col">
                    <span className="text-slate-400 text-[8px]">Physical / Magic Def</span>
                    <span className="font-bold text-slate-200">
                      {computedStats.def} / {computedStats.mdef}
                    </span>
                  </div>
                </div>
              </div>

              {/* EXP Progress */}
              <div className="mt-1">
                <div className="flex justify-between text-[8px] text-slate-400 mb-0.5">
                  <span>Class Mastery Experience (Crit: {Math.round(computedStats.critRate * 100)}%)</span>
                  <span className="font-mono text-amber-400">
                    {isMaxLevel ? `MAX LEVEL (${MAX_JOB_LEVEL})` : `${jobProgress.exp} / ${maxExpForLevel} EXP (${expPercent}%)`}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
                    style={{ width: `${expPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex-1 min-h-0 flex flex-col">
            {/* Collection Static Mastery Banner */}
            <div className="bg-slate-950/90 border border-amber-500/40 rounded-xl p-2.5 flex items-center justify-between text-[10px] shrink-0 mb-2">
              <div>
                <span className="font-black text-amber-300 block uppercase">Collection Mastery</span>
                <span className="text-slate-400 text-[9px]">Each unlocked title permanently adds +0.25% HP/ATK/MATK</span>
              </div>
              <span className="font-mono font-black text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2 py-0.5 rounded-lg shrink-0">
                +{titleMods.staticHpPct}%
              </span>
            </div>

            {/* Shogun & Achievement Title Search + Filter Pills */}
            <div className="flex flex-col gap-1.5 mb-2 shrink-0">
              <div className="relative">
                <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={titleSearch}
                  onChange={e => setTitleSearch(e.target.value)}
                  placeholder={`Search ${titleEntries.length} Shogun & Hero titles...`}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-7 pr-2.5 py-1 text-[10px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-[9px] font-bold">
                {[
                  { id: 'ALL', label: `All (${titleEntries.length})` },
                  { id: 'UNLOCKED', label: `Unlocked (${titleMods.unlockedCount})` },
                  { id: 'HUNT', label: 'War' },
                  { id: 'BOSS', label: 'Conquest' },
                  { id: 'EXPLORATION', label: 'Explore' },
                  { id: 'COLLECTION', label: 'Arsenal' },
                  { id: 'PVP', label: 'Shogunate' },
                ].map(f => (
                  <button
                    key={f.id}
                    onClick={() => {
                      soundManager.playClick();
                      setTitleFilter(f.id as typeof titleFilter);
                    }}
                    className={`px-2 py-0.5 rounded-md border shrink-0 transition-all cursor-pointer ${
                      titleFilter === f.id
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto dark-scrollbar pr-1 space-y-2">
            {filteredTitleEntries.map(entry => {
              const t = entry.title;
              const pct = Math.min(100, Math.round((entry.current / entry.target) * 100));
              const statTags = formatTitleStats(t.stats);
              const bountyParts: string[] = [];
              if (t.reward.shards) bountyParts.push(`+${t.reward.shards}S`);
              if (t.reward.gold) bountyParts.push(`+${t.reward.gold}G`);
              if (t.reward.heroFeathers) bountyParts.push(`+${t.reward.heroFeathers} Feathers`);
              if (t.reward.honorCoins) bountyParts.push(`+${t.reward.honorCoins} Honor`);
              if (t.reward.materials) {
                t.reward.materials.forEach(m =>
                  bountyParts.push(`+${m.count} ${CRAFTING_MATERIALS[m.id]?.name || m.id}`)
                );
              }
              return (
                <div
                  key={t.id}
                  className={`rounded-xl p-2.5 border transition-all ${
                    entry.equipped
                      ? 'bg-amber-950/35 border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                      : entry.unlocked
                      ? 'bg-slate-900/90 border-slate-700'
                      : 'bg-slate-950/75 border-slate-800/80 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${t.badgeClass}`}>
                          [{t.label}]
                        </span>
                        <span className="text-[8px] font-bold uppercase text-slate-400 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800">
                          {t.rarity}
                        </span>
                      </div>
                      <p className="text-[9px] text-slate-400 mt-1">{t.requirementLabel}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {entry.unlocked && !entry.claimed && (
                        <button
                          onClick={() => {
                            soundManager.playLevelUp();
                            if (gameActions.claimAchievementReward(t.id)) {
                              setToastMessage(`Claimed [${t.label}] Bounty!`);
                              setTimeout(() => setToastMessage(''), 2500);
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[9px] font-black flex items-center gap-0.5 animate-pulse"
                        >
                          <Gift className="w-2.5 h-2.5" />
                          <span>Claim</span>
                        </button>
                      )}
                      {entry.unlocked && (
                        <button
                          disabled={entry.equipped}
                          onClick={() => {
                            soundManager.playClick();
                            if (gameActions.equipTitle(t.id)) {
                              setToastMessage(`Equipped [${t.label}]!`);
                              setTimeout(() => setToastMessage(''), 2500);
                            }
                          }}
                          className={`px-2 py-1 rounded-lg text-[9px] font-black border ${
                            entry.equipped
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                          }`}
                        >
                          {entry.equipped ? 'Equipped' : 'Equip'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Active Stats & Bounty Preview */}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {statTags.map(st => (
                      <span key={st} className="text-[8px] font-bold text-cyan-300 bg-cyan-950/50 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                        {st}
                      </span>
                    ))}
                    {bountyParts.length > 0 && (
                      <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded border ${
                        entry.claimed
                          ? 'text-slate-500 bg-slate-950 border-slate-800'
                          : 'text-emerald-300 bg-emerald-950/40 border-emerald-500/30'
                      }`}>
                        {entry.claimed ? '✓ Claimed' : `Bounty: ${bountyParts.join(', ')}`}
                      </span>
                    )}
                  </div>

                  {/* Progress Bar */}
                  {!entry.unlocked && (
                    <div className="mt-1.5">
                      <div className="flex justify-between text-[8px] font-mono text-slate-400 mb-0.5">
                        <span>Progress</span>
                        <span>{entry.current.toLocaleString()} / {entry.target.toLocaleString()}</span>
                      </div>
                      <div className="w-full h-1 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                        <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            </div>
          </div>
        )}

        {/* Close Button */}
        <div className="mt-2 sm:mt-3 pt-2 border-t border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all shadow active:scale-98"
          >
            Close
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};

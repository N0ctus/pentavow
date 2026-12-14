import React, { useMemo, useState } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { JOB_DEFINITIONS, EXP_TABLE, CLASS_MASTERY_LEVEL, MAX_JOB_LEVEL } from '../../data/jobs';
import { WEAPON_MAP } from '../../data/weapons';
import { MYTHIC_WEAPON_BY_JOB } from '../../data/mythicWeapons';
import { JobType, ClassPath } from '../../types/game';
import { Sparkles, Check, Lock, Award, Crown, Shirt, Swords, Search } from 'lucide-react';
import { SpriteRenderer } from '../common/SpriteRenderer';
import { ClassIcon } from '../common/ClassIcon';
import { AnimatedWeaponIcon } from '../common/AnimatedWeaponIcon';
import { ALL_HERO_SKINS, SKINS_BY_CLASS } from '../../data/skins';
import { soundManager } from '../../utils/audioManager';
import { ModalSceneBackdrop } from '../common/ModalSceneBackdrop';

const DISPLAY_CLASSES: JobType[] = (Object.keys(JOB_DEFINITIONS) as JobType[]).filter(
  k => !['VANGUARD', 'SPELLWEAVER', 'LIGHTBEARER', 'SHADOWBLADE'].includes(k)
);

export const JobModal: React.FC = () => {
  const store = useGameStore();
  const player = store.player;
  const currentJob = player.currentJob;
  const currentProg = player.jobs[currentJob] || { level: 1, exp: 0 };
  const currentJobDef = JOB_DEFINITIONS[currentJob] || JOB_DEFINITIONS['WARRIOR'];
  const isCurrentMastered = currentProg.level >= CLASS_MASTERY_LEVEL;

  const [viewMode, setViewMode] = useState<'CLASSES' | 'WARDROBE'>('CLASSES');
  const [selectedPath, setSelectedPath] = useState<ClassPath>(currentJobDef.path || 'MARTIAL');
  const [wardrobeClass, setWardrobeClass] = useState<'ALL' | JobType>(currentJob);
  const [wardrobeFilter, setWardrobeFilter] = useState<'ALL' | 'OWNED' | 'LOCKED'>('ALL');
  const [wardrobeSearch, setWardrobeSearch] = useState('');

  const pathJobs = useMemo(
    () => DISPLAY_CLASSES.filter(k => JOB_DEFINITIONS[k].path === selectedPath),
    [selectedPath]
  );

  const totalUnlockedSkins = useMemo(
    () => ALL_HERO_SKINS.filter(s => Boolean(player.unlockedSkins?.[s.id])).length,
    [player.unlockedSkins]
  );

  const filteredWardrobeSkins = useMemo(() => {
    const q = wardrobeSearch.trim().toLowerCase();
    return ALL_HERO_SKINS.filter(skin => {
      if (wardrobeClass !== 'ALL' && skin.classType !== wardrobeClass) return false;
      const owned = Boolean(player.unlockedSkins?.[skin.id]);
      if (wardrobeFilter === 'OWNED' && !owned) return false;
      if (wardrobeFilter === 'LOCKED' && owned) return false;
      if (!q) return true;
      return (
        skin.name.toLowerCase().includes(q) ||
        skin.title.toLowerCase().includes(q) ||
        skin.classType.toLowerCase().includes(q)
      );
    });
  }, [wardrobeClass, wardrobeFilter, wardrobeSearch, player.unlockedSkins]);

  const openClassWardrobe = (job: JobType) => {
    soundManager.playClick();
    setWardrobeClass(job);
    setWardrobeFilter('ALL');
    setViewMode('WARDROBE');
  };

  return (
    <div className="flex-1 w-full h-full flex flex-col bg-slate-950 relative overflow-hidden select-none">
      <ModalSceneBackdrop image="./battlegrounds/FFBE Festival of the Autumn Moon.jpg" opacityClass="opacity-30" />
      <div className="relative z-10 flex-1 min-h-0 w-full h-full flex flex-col p-2.5 sm:p-3 overflow-hidden">
        {/* Top Header + Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 border-b border-slate-800 pb-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-slate-100 flex items-center space-x-1.5">
              <Award className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0" />
              <span className="truncate">Classes &amp; Hero Wardrobe</span>
            </h2>
            <p className="text-[9.5px] sm:text-[10px] text-slate-400">
              17 Classes • Master Lv. {CLASS_MASTERY_LEVEL} to switch, level to Lv. {MAX_JOB_LEVEL}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800 shrink-0">
            <button
              onClick={() => {
                soundManager.playClick();
                setViewMode('CLASSES');
              }}
              className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer flex items-center justify-center gap-1 ${
                viewMode === 'CLASSES'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Crown className="w-3 h-3" />
              <span>Classes</span>
            </button>
            <button
              onClick={() => {
                soundManager.playClick();
                setViewMode('WARDROBE');
              }}
              className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer flex items-center justify-center gap-1 ${
                viewMode === 'WARDROBE'
                  ? 'bg-purple-500 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shirt className="w-3 h-3" />
              <span>Skins ({totalUnlockedSkins}/{ALL_HERO_SKINS.length})</span>
            </button>
          </div>
        </div>

        {viewMode === 'WARDROBE' ? (
          /* CROSS-PLATFORM RESPONSIVE SKIN WARDROBE FOR ALL 17 CLASSES */
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Search & Owned/Locked Pills */}
            <div className="flex flex-col sm:flex-row gap-1.5 mb-2 shrink-0">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={wardrobeSearch}
                  onChange={e => setWardrobeSearch(e.target.value)}
                  placeholder="Search skins by name, title, or class..."
                  className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="grid grid-cols-3 gap-1 shrink-0">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'OWNED', label: 'Owned' },
                  { id: 'LOCKED', label: 'Locked' },
                ].map(f => (
                  <button
                    key={f.id}
                    onClick={() => {
                      soundManager.playClick();
                      setWardrobeFilter(f.id as typeof wardrobeFilter);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition-all cursor-pointer ${
                      wardrobeFilter === f.id
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Horizontal Scrollable Class Filter Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-1 shrink-0">
              <button
                onClick={() => {
                  soundManager.playClick();
                  setWardrobeClass('ALL');
                }}
                className={`px-2.5 py-1 rounded-lg border text-[10px] font-black shrink-0 transition-all cursor-pointer ${
                  wardrobeClass === 'ALL'
                    ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                All 17 Classes ({ALL_HERO_SKINS.length})
              </button>
              {DISPLAY_CLASSES.map(cls => {
                const skins = SKINS_BY_CLASS[cls] || [];
                const owned = skins.filter(s => Boolean(player.unlockedSkins?.[s.id])).length;
                const active = wardrobeClass === cls;
                return (
                  <button
                    key={cls}
                    onClick={() => {
                      soundManager.playClick();
                      setWardrobeClass(cls);
                    }}
                    className={`px-2 py-1 rounded-lg border text-[9.5px] font-bold shrink-0 flex items-center gap-1 transition-all cursor-pointer ${
                      active
                        ? 'bg-purple-500/25 border-purple-400 text-purple-200 shadow'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <ClassIcon job={cls} size="xs" showTooltip={false} />
                    <span>{JOB_DEFINITIONS[cls]?.name}</span>
                    <span className="text-[8px] font-mono opacity-80">({owned}/{skins.length})</span>
                  </button>
                );
              })}
            </div>

            {/* Responsive Multi-Device Skin Grid */}
            <div className="flex-1 min-h-0 overflow-y-auto dark-scrollbar pr-1 pb-4">
              {filteredWardrobeSkins.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-400 bg-slate-900/60 rounded-xl border border-slate-800">
                  No matching skins found. Adjust filter or summon in Astral Summon!
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {filteredWardrobeSkins.map(skin => {
                    const isUnlocked = Boolean(player.unlockedSkins?.[skin.id]);
                    const equippedFolder = player.equippedSkins?.[skin.classType] || `${skin.classType.toLowerCase()}_default`;
                    const isEquipped = equippedFolder === skin.folderName;
                    return (
                      <div
                        key={skin.id}
                        className={`p-2 rounded-xl border flex flex-col items-center text-center justify-between transition-all ${
                          isEquipped
                            ? 'bg-amber-950/45 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                            : isUnlocked
                            ? 'bg-slate-900/90 border-slate-700 hover:border-slate-500'
                            : 'bg-slate-950/85 border-slate-800/80 opacity-75'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between text-[8px] mb-1">
                          <span className="flex items-center gap-0.5 text-cyan-300 font-bold truncate">
                            <ClassIcon job={skin.classType} size="xs" showTooltip={false} />
                            <span className="truncate">{JOB_DEFINITIONS[skin.classType]?.name}</span>
                          </span>
                          <span
                            className={`font-black shrink-0 ${
                              skin.rarity === 5 ? 'text-amber-300' : skin.rarity === 4 ? 'text-purple-300' : 'text-sky-300'
                            }`}
                          >
                            {skin.rarity}★
                          </span>
                        </div>

                        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-center overflow-hidden my-0.5">
                          <SpriteRenderer job={skin.classType} skin={skin.folderName} scale={0.95} />
                        </div>

                        <div className="w-full mt-1">
                          <div className="text-[10px] sm:text-[11px] font-black text-slate-100 leading-tight break-words line-clamp-2 min-h-[24px] flex items-center justify-center">
                            {skin.name}
                          </div>
                          <div className="text-[8px] text-amber-300/85 font-semibold truncate mt-0.5">{skin.title}</div>
                        </div>

                        <div className="w-full mt-1.5 pt-1.5 border-t border-slate-800/80">
                          {isEquipped ? (
                            <span className="w-full py-1 rounded-lg text-[9px] font-black text-emerald-300 bg-emerald-950/80 border border-emerald-500/50 flex items-center justify-center gap-1">
                              <Check className="w-2.5 h-2.5" />
                              <span>Equipped</span>
                            </span>
                          ) : isUnlocked ? (
                            <button
                              onClick={() => {
                                soundManager.playClick();
                                gameActions.equipSkin(skin.classType, skin.folderName);
                              }}
                              className="w-full py-1 rounded-lg text-[9px] font-black text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-95 transition-all cursor-pointer"
                            >
                              Equip Skin
                            </button>
                          ) : (
                            <span className="w-full py-1 rounded-lg text-[8.5px] font-bold text-slate-500 bg-slate-900 border border-slate-800 flex items-center justify-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Astral / Feathers</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* CLASS EVOLUTION & MASTERY VIEW */
          <div className="flex-1 min-h-0 overflow-y-auto dark-scrollbar pr-0.5">
            {/* Class Mastery Notice Banner */}
            <div
              className={`p-2 sm:p-2.5 rounded-xl border mb-2.5 flex items-start space-x-2 shadow ${
                isCurrentMastered
                  ? 'bg-gradient-to-r from-amber-950/80 via-yellow-950/40 to-slate-900 border-amber-500/60 text-amber-200'
                  : 'bg-gradient-to-r from-slate-900 via-rose-950/40 to-slate-900 border-rose-500/40 text-rose-200'
              }`}
            >
              <div className={`p-1.5 rounded-lg shrink-0 ${isCurrentMastered ? 'bg-amber-500/20 text-amber-400' : 'bg-rose-500/20 text-rose-400'}`}>
                {isCurrentMastered ? <Crown className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <div className="flex-1 min-w-0 text-[10.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black truncate">
                    Current: {currentJobDef.name} ({currentJobDef.jpName})
                  </span>
                  <span
                    className={`text-[9px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                      isCurrentMastered
                        ? 'bg-amber-500 text-slate-950 shadow-[0_0_8px_#f59e0b]'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {isCurrentMastered ? `MASTERED (LV. ${currentProg.level})` : `LV. ${currentProg.level}/${CLASS_MASTERY_LEVEL}`}
                  </span>
                </div>
                <p className="text-[9.5px] opacity-90 mt-0.5 leading-tight">
                  {isCurrentMastered
                    ? `Mastery Achieved! Switch freely between classes or level toward Lv. ${MAX_JOB_LEVEL}.`
                    : `Train current class to Lv. ${CLASS_MASTERY_LEVEL} to unlock Class Evolution.`}
                </p>
              </div>
            </div>

            {/* 3 Paths Tab Switcher */}
            <div className="grid grid-cols-3 gap-1.5 mb-2.5">
              {[
                { id: 'MARTIAL', label: 'Bushido', sub: 'Martial Classes' },
                { id: 'ARCANE', label: 'Onmyodo', sub: 'Arcane Classes' },
                { id: 'DIVINE', label: 'Shinto', sub: 'Divine Classes' },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => {
                    soundManager.playClick();
                    setSelectedPath(tab.id as ClassPath);
                  }}
                  className={`py-1.5 px-1 rounded-xl border text-center transition-all flex flex-col items-center justify-center cursor-pointer ${
                    selectedPath === tab.id
                      ? 'bg-gradient-to-b from-amber-500/20 to-slate-900 border-amber-400 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="text-[11px] font-black">{tab.label}</span>
                  <span className="text-[8px] opacity-80 truncate max-w-full">{tab.sub}</span>
                </button>
              ))}
            </div>

            {/* Responsive Class Grid (1 col on phone, 2 cols on desktop/tablet landscape) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pb-6">
              {pathJobs.map(jobType => {
                const jobDef = JOB_DEFINITIONS[jobType];
                const progress = player.jobs[jobType] || { level: 1, exp: 0 };
                const isSelected = currentJob === jobType;
                const isJobMaxed = progress.level >= MAX_JOB_LEVEL;
                const maxExp = isJobMaxed ? 1 : (EXP_TABLE[progress.level] || 100);
                const expPercent = isJobMaxed ? 100 : Math.min(100, Math.floor((progress.exp / maxExp) * 100));
                const legWeapon = jobDef.legendaryWeaponId ? WEAPON_MAP[jobDef.legendaryWeaponId] : null;
                const mythicWeapon = MYTHIC_WEAPON_BY_JOB[jobType] || null;
                const ownsMythic = Boolean(mythicWeapon && player.inventory.some(w => w.id === mythicWeapon.id));
                const classSkins = SKINS_BY_CLASS[jobType] || [];
                const unlockedClassSkins = classSkins.filter(s => player.unlockedSkins?.[s.id]).length;

                return (
                  <div
                    key={jobType}
                    className={`rounded-xl border p-2.5 sm:p-3 transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-amber-500 bg-gradient-to-br from-amber-950/50 via-slate-900 to-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.25)]'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                            <SpriteRenderer job={jobType} skin={player.equippedSkins?.[jobType]} scale={1.0} />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center space-x-1 flex-wrap gap-y-0.5">
                              <ClassIcon job={jobType} size="sm" />
                              <h3 className="font-black text-xs sm:text-sm text-slate-100">{jobDef.name}</h3>
                              <span className="text-[8.5px] font-bold text-amber-400 bg-amber-500/10 px-1.5 rounded border border-amber-500/30">
                                Lv.{progress.level}
                              </span>
                            </div>
                            <p className="text-[9.5px] text-amber-300/90 font-medium truncate">{jobDef.jpName}</p>
                            <div className="flex items-center flex-wrap gap-1.5 mt-1">
                              <span className="text-[8.5px] text-cyan-400 font-semibold">{jobDef.role}</span>
                              <button
                                onClick={() => openClassWardrobe(jobType)}
                                className="min-h-[28px] flex items-center space-x-1 text-[9px] font-black text-purple-200 hover:text-white bg-purple-950/80 hover:bg-purple-800/80 border border-purple-400/50 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                              >
                                <Shirt className="w-2.5 h-2.5 text-purple-300" />
                                <span>Skins ({unlockedClassSkins}/{classSkins.length})</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSelected ? (
                            <span className="flex items-center space-x-1 text-[10px] font-black text-amber-400 bg-amber-500/10 border border-amber-500/50 px-2 py-1 rounded-full">
                              <Check className="w-3 h-3" />
                              <span>ACTIVE</span>
                            </span>
                          ) : !isCurrentMastered ? (
                            <span
                              title={`Master current class at Lv. ${CLASS_MASTERY_LEVEL} first`}
                              className="text-[9.5px] font-bold px-2 py-1 rounded-lg bg-slate-900 text-slate-500 border border-slate-800 flex items-center space-x-1 opacity-75"
                            >
                              <Lock className="w-2.5 h-2.5" />
                              <span>Locked</span>
                            </span>
                          ) : (
                            <button
                              onClick={() => {
                                soundManager.playLevelUp();
                                gameActions.switchJob(jobType);
                              }}
                              className="text-[10.5px] font-black px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-slate-950 border border-amber-300 transition-all shadow active:scale-95 cursor-pointer"
                            >
                              Advance
                            </button>
                          )}
                        </div>
                      </div>

                      {/* EXP Progress bar */}
                      <div className="mt-2">
                        <div className="flex justify-between text-[8.5px] text-slate-400 mb-0.5 font-mono">
                          <span>CLASS EXP</span>
                          <span>{isJobMaxed ? `MAX LV. ${MAX_JOB_LEVEL}` : `${progress.exp} / ${maxExp}`}</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                          <div className="h-full bg-gradient-to-r from-amber-500 to-yellow-300" style={{ width: `${expPercent}%` }} />
                        </div>
                      </div>

                      {/* Passive Trait */}
                      <div className="mt-2 pt-1.5 border-t border-slate-800/80 text-[9.5px] text-slate-300">
                        <div className="flex items-center space-x-1 text-amber-300 font-bold mb-0.5">
                          <Sparkles className="w-3 h-3 text-amber-400" />
                          <span>Trait: {jobDef.passiveName}</span>
                        </div>
                        <p className="text-slate-400 leading-snug">{jobDef.passiveDescription}</p>
                      </div>
                    </div>

                    {/* Mythic + Artifact Compact Footer */}
                    <div className="mt-2 space-y-1.5">
                      {mythicWeapon && (
                        <div className="p-1.5 rounded-lg bg-gradient-to-r from-rose-950/60 via-slate-950/90 to-amber-950/40 border border-rose-400/60 flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <AnimatedWeaponIcon weapon={mythicWeapon} className="w-7 h-7 shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[7.5px] font-black text-rose-300 uppercase tracking-wider block">✦ MYTHIC RELIC</span>
                              <span className="text-[10px] font-black text-slate-100 truncate block">{mythicWeapon.name}</span>
                            </div>
                          </div>
                          <span
                            className={`text-[7.5px] font-black px-1.5 py-0.5 rounded border shrink-0 ${
                              ownsMythic
                                ? 'text-emerald-300 bg-emerald-950/80 border-emerald-500/50'
                                : 'text-rose-200 bg-rose-950/80 border-rose-400/50'
                            }`}
                          >
                            {ownsMythic ? '✦ OWNED' : 'QUEST / 1% SUMMON'}
                          </span>
                        </div>
                      )}

                      {legWeapon && (
                        <div className="p-1.5 rounded-lg bg-slate-950/80 border border-amber-500/40 flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-1.5 min-w-0">
                            {legWeapon.icon || legWeapon.animatedIcon ? (
                              <AnimatedWeaponIcon weapon={legWeapon} className="w-6 h-6 shrink-0" />
                            ) : (
                              <Swords className="w-3.5 h-3.5 text-amber-400" />
                            )}
                            <span className="text-[9.5px] font-bold text-slate-200 truncate">{legWeapon.name}</span>
                          </div>
                          <span className="text-[7.5px] font-black text-amber-300 bg-amber-950 border border-amber-500/40 px-1.5 py-0.5 rounded shrink-0">
                            5★ ARTIFACT
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { JOB_DEFINITIONS } from '../../data/jobs';
import { gameActions, useGameStore } from '../../state/useGameStore';
import { loginAccount } from '../../services/accountSyncService';
import { PlayerProfile } from '../../types/game';
import { soundManager } from '../../utils/audioManager';
import { SpriteRenderer } from '../common/SpriteRenderer';
import { ClassIcon } from '../common/ClassIcon';
import { BookOpen, LogIn, Shield, Sparkles, Swords, User } from 'lucide-react';

type BaseJobChoice = 'WARRIOR' | 'MAGE' | 'PRIEST';

const MAIN_CLASSES: Array<{
  job: BaseJobChoice;
  pathLabel: string;
  accentBorder: string;
  accentBg: string;
  accentText: string;
  summary: string;
}> = [
  {
    job: 'WARRIOR',
    pathLabel: 'Martial Path • 5 Evolutions',
    accentBorder: 'border-amber-400',
    accentBg: 'bg-amber-950/35',
    accentText: 'text-amber-300',
    summary: 'Frontline blade & shield master with high HP, heavy steel cleaves, and strong threat control.',
  },
  {
    job: 'MAGE',
    pathLabel: 'Arcane Path • 4 Evolutions',
    accentBorder: 'border-cyan-400',
    accentBg: 'bg-cyan-950/35',
    accentText: 'text-cyan-300',
    summary: 'Elemental spellcaster wielding Fire, Water & Wind staves to shatter enemy elemental weaknesses.',
  },
  {
    job: 'PRIEST',
    pathLabel: 'Divine Path • 5 Evolutions',
    accentBorder: 'border-emerald-400',
    accentBg: 'bg-emerald-950/35',
    accentText: 'text-emerald-300',
    summary: 'Sacred guardian who restores party HP, empowers ally attacks, and evolves into Paladin or Evoker.',
  },
];

export const HeroOnboardingModal: React.FC = () => {
  const store = useGameStore();
  const [heroName, setHeroName] = useState('');
  const [nameError, setNameError] = useState('');
  const [restoreNote, setRestoreNote] = useState<string | null>(null);
  const [showRestoreLogin, setShowRestoreLogin] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [selectedClass, setSelectedClass] = useState<BaseJobChoice>('WARRIOR');

  const handleRestoreLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    soundManager.playClick();
    setIsLoggingIn(true);
    setRestoreNote(null);
    const res = await loginAccount(
      loginUsername,
      loginPassword,
      () => ({
        player: store.player,
        currentRealmId: store.currentRealmId,
        updatedAt: gameActions.getLocalSaveUpdatedAt(),
      }),
      (cloudPlayer: PlayerProfile, realmId: string) => {
        gameActions.importSaveData(cloudPlayer, realmId);
      }
    );
    setIsLoggingIn(false);
    if (!res.ok) {
      setRestoreNote(res.message);
    } else if (res.source === 'cloud') {
      soundManager.playVictory();
    } else {
      setRestoreNote('Account logged in — choose your hero name & class below to start!');
    }
  };

  const handleFinish = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = heroName.trim();
    if (!trimmed) {
      setNameError('Please enter a hero name before starting.');
      return;
    }
    soundManager.playUltimate();
    gameActions.completeHeroOnboarding(trimmed, selectedClass);
  };

  return (
    <div className="fixed sm:absolute inset-0 safe-area-shell z-[65] bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 select-none animate-fadeIn">
      <div className="w-full max-w-[430px] max-h-[94dvh] sm:max-h-[94%] bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 border-2 border-amber-500/70 rounded-2xl p-3 sm:p-4 shadow-[0_0_45px_rgba(245,158,11,0.3)] flex flex-col overflow-y-auto dark-scrollbar">
        {/* Compact Header */}
        <div className="flex items-center space-x-2.5 pb-2.5 border-b border-slate-800 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-amber-300 uppercase tracking-wide truncate">
              Create Your Hero
            </h2>
            <p className="text-[10px] text-slate-400 leading-tight">
              Awaken in Kamigawa Sanctuary &amp; battle across 78 realms
            </p>
          </div>
        </div>

        <form onSubmit={handleFinish} className="mt-3 flex-1 flex flex-col justify-between space-y-3">
          {/* Name Field */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1">
                <User className="w-3 h-3 text-cyan-400" />
                <span>Hero Name (1–16 chars)</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setShowRestoreLogin(prev => !prev);
                }}
                className="text-[9.5px] font-bold text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
              >
                <LogIn className="w-3 h-3" />
                <span>{showRestoreLogin ? 'Hide Login' : 'Have an Account?'}</span>
              </button>
            </div>
            <input
              type="text"
              maxLength={16}
              autoFocus
              value={heroName}
              onChange={e => {
                setHeroName(e.target.value);
                if (nameError) setNameError('');
              }}
              placeholder="Enter hero name..."
              className="w-full bg-slate-900 border-2 border-slate-700 focus:border-amber-400 rounded-xl px-3 py-2 text-sm font-bold text-amber-200 placeholder-slate-500 outline-none transition-colors"
            />
            {nameError && (
              <p className="text-[10px] font-semibold text-rose-400">{nameError}</p>
            )}
          </div>

          {/* Optional Restore Account Login Drawer */}
          {showRestoreLogin && (
            <div className="bg-slate-900/95 border border-cyan-500/40 rounded-xl p-2.5 space-y-1.5">
              <p className="text-[9.5px] text-cyan-200 font-semibold">Restore existing cross-device hero:</p>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={e => setLoginUsername(e.target.value)}
                  placeholder="Username"
                  className="bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg px-2 py-1.5 text-xs text-slate-100 outline-none"
                />
                <input
                  type="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg px-2 py-1.5 text-xs text-slate-100 outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleRestoreLogin}
                disabled={isLoggingIn}
                className="w-full py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[10px] uppercase disabled:opacity-60"
              >
                {isLoggingIn ? 'Logging In...' : 'Login & Restore Hero'}
              </button>
              {restoreNote && (
                <p className="text-center text-[10px] font-semibold text-amber-300">{restoreNote}</p>
              )}
            </div>
          )}

          {/* Starting Class Selection */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-black text-amber-300 uppercase tracking-wider flex items-center gap-1">
                <Swords className="w-3 h-3 text-amber-400" />
                <span>Choose Starting Class</span>
              </span>
              <span className="text-[9px] text-slate-400">14 evolutions unlock at Lv.10</span>
            </div>

            <div className="space-y-1.5">
              {MAIN_CLASSES.map(cfg => {
                const def = JOB_DEFINITIONS[cfg.job];
                const isSelected = selectedClass === cfg.job;
                const defaultSkin = `${cfg.job.toLowerCase()}_default`;

                return (
                  <button
                    key={cfg.job}
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setSelectedClass(cfg.job);
                    }}
                    className={`w-full text-left rounded-xl border-2 p-2 transition-all flex items-center gap-2.5 ${
                      isSelected
                        ? `${cfg.accentBorder} ${cfg.accentBg} shadow-[0_0_14px_rgba(245,158,11,0.22)]`
                        : 'border-slate-800 bg-slate-900/75 hover:border-slate-600'
                    }`}
                  >
                    <div className="w-12 h-14 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                      <SpriteRenderer
                        job={cfg.job}
                        skin={defaultSkin}
                        scale={0.6}
                        isPlayer={false}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          <ClassIcon job={cfg.job} size="sm" showTooltip={false} />
                          <span className="text-xs font-black text-white">{def.name}</span>
                          <span className={`text-[9px] font-bold ${cfg.accentText}`}>{def.role}</span>
                        </div>
                        {isSelected && (
                          <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 shrink-0">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="text-[9.5px] text-slate-300 leading-snug mt-0.5">{cfg.summary}</p>
                      <p className="text-[8.5px] text-amber-300/90 mt-0.5 flex items-center gap-1">
                        {cfg.job === 'WARRIOR' ? (
                          <Shield className="w-2.5 h-2.5 shrink-0" />
                        ) : (
                          <Sparkles className="w-2.5 h-2.5 shrink-0" />
                        )}
                        <span className="truncate">{cfg.pathLabel} • {def.passiveName}</span>
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg active:scale-95 transition-all"
          >
            Start Adventure as {JOB_DEFINITIONS[selectedClass].name}
          </button>
        </form>
      </div>
    </div>
  );
};

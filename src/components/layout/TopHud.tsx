import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { JOB_DEFINITIONS, EXP_TABLE, MAX_JOB_LEVEL } from '../../data/jobs';
import { Shield, Sparkles, Heart, Coins, Gem, Crosshair, Feather, Volume2, VolumeX, Settings, Edit2, Compass, Cloud, User, BookOpen, Monitor, Maximize2, Smartphone, Tv, Trophy } from 'lucide-react';
import { soundManager } from '../../utils/audioManager';
import { getRealmById } from '../../data/realms';
import { getAccountState, subscribeAccountState } from '../../services/accountSyncService';
import { getAllTitleProgress, resolveEquippedTitle } from '../../utils/achievementUtils';

// Lazy-load header overlays
const SettingsModal = lazy(() => import('../modals/SettingsModal').then(m => ({ default: m.SettingsModal })));
const ProfileModal = lazy(() => import('../modals/ProfileModal').then(m => ({ default: m.ProfileModal })));
const AccountChoiceModal = lazy(() => import('../modals/AccountChoiceModal').then(m => ({ default: m.AccountChoiceModal })));
const HuntersCodexModal = lazy(() => import('../modals/HuntersCodexModal').then(m => ({ default: m.HuntersCodexModal })));
const QuickGuideModal = lazy(() => import('../modals/QuickGuideModal').then(m => ({ default: m.QuickGuideModal })));
const ColosseumModal = lazy(() => import('../modals/ColosseumModal').then(m => ({ default: m.ColosseumModal })));

export const TopHud: React.FC = () => {
  const store = useGameStore();
  const player = store.player;
  const currentRealm = getRealmById(store.currentRealmId);
  const currentJob = player.currentJob;
  const jobDef = JOB_DEFINITIONS[currentJob] || JOB_DEFINITIONS['WARRIOR'];
  const jobProgress = player.jobs[currentJob] || { level: 1, exp: 0 };
  const isMaxLevel = jobProgress.level >= MAX_JOB_LEVEL;
  const maxExpForLevel = isMaxLevel ? 1 : (EXP_TABLE[jobProgress.level] || 100);
  const expPercent = isMaxLevel ? 100 : Math.min(100, Math.floor((jobProgress.exp / maxExpForLevel) * 100));
  const hpPercent = Math.max(0, Math.min(100, (store.currentHp / Math.max(1, store.maxHp)) * 100));
  const equippedTitleDef = resolveEquippedTitle(player);
  const hasUnclaimedTitles = getAllTitleProgress(player).some(e => e.unlocked && !e.claimed);
  const [muted, setMuted] = useState(soundManager.getMuted());
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showCodexModal, setShowCodexModal] = useState(false);
  const [showQuickGuideModal, setShowQuickGuideModal] = useState(false);
  const [showColosseumModal, setShowColosseumModal] = useState(false);
  const [acct, setAcct] = useState(getAccountState);

  const anyTopHudModalOpen =
    showSettingsModal ||
    showProfileModal ||
    showAccountModal ||
    showCodexModal ||
    showQuickGuideModal ||
    showColosseumModal;

  useEffect(() => {
    gameActions.setUiModalActive('top-hud', anyTopHudModalOpen);
    return () => gameActions.setUiModalActive('top-hud', false);
  }, [anyTopHudModalOpen]);

  useEffect(() => {
    return subscribeAccountState(() => setAcct(getAccountState()));
  }, []);

  const handleToggleSound = () => {
    const isNowMuted = soundManager.toggleMute();
    setMuted(isNowMuted);
    if (!isNowMuted) {
      soundManager.playClick();
    }
  };

  return (
    <>
      <header className="landscape-compact-header w-full bg-slate-900/95 backdrop-blur-md border-b border-slate-800/80 px-2 sm:px-2.5 py-1.5 flex flex-col justify-center select-none z-30 shrink-0 shadow-lg">
        {/* Row 1: Profile & Action Buttons (Currencies move to compact sub-strip on <400px phones so name/Lv never collide) */}
        <div className="w-full flex items-center justify-between gap-1.5 min-w-0">
          {/* Left: Hunter Portrait + Job + Level */}
          <div
            onClick={() => {
              soundManager.playClick();
              setShowProfileModal(true);
            }}
            className="flex items-center space-x-1.5 group cursor-pointer min-w-0 flex-1 overflow-hidden"
            title="Open Hunter Profile & Change Name"
          >
            <div className="relative shrink-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 border-2 border-amber-500/80 p-0.5 shadow-md flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform">
                <div
                  className="w-full h-full rounded-full flex items-center justify-center font-bold text-[10px] sm:text-[11px]"
                  style={{
                    backgroundColor: player.customization.hairColor || '#ef4444',
                    color: '#ffffff',
                  }}
                >
                  {player.name.slice(0, 2).toUpperCase()}
                </div>
              </div>
              {hasUnclaimedTitles && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border border-slate-950 animate-ping" />
              )}
            </div>

            <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
              {/* Title (hidden on <400px Row 1 because shown cleanly in sub-strip below) */}
              <span className={`hidden min-[400px]:block text-[7.5px] font-black truncate max-w-[105px] sm:max-w-[140px] leading-tight ${equippedTitleDef.textColorClass}`}>
                [{equippedTitleDef.label}]
              </span>
              <div className="flex items-center space-x-1 min-w-0 overflow-hidden">
                <span className="text-[11px] font-bold text-slate-100 truncate min-w-0">{player.name}</span>
                <span className="text-[8px] font-mono font-bold text-slate-400 bg-slate-950/80 border border-slate-700/60 px-1 py-0.2 rounded shrink-0 hidden sm:inline" title={`Unique Hunter ID: ${player.name}#${player.hunterTag || '1000'}`}>
                  #{player.hunterTag || '1000'}
                </span>
                <span className="text-[8px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-1 rounded shrink-0">
                  Lv.{jobProgress.level}
                </span>
                <span className="text-[8px] text-amber-300 font-bold ml-0.5 truncate hidden sm:inline">{jobDef.name}</span>
              </div>
            </div>
          </div>

          {/* Right: Currencies (400px+) & Touch-Safe Action Buttons (>=28px everywhere) */}
          <div className="flex items-center space-x-1 shrink-0">
            <div className="hidden min-[400px]:flex items-center space-x-1 mr-0.5">
              <div className="flex items-center space-x-0.5 bg-slate-950/70 border border-amber-500/20 px-1.5 py-0.5 rounded-full">
                <Coins className="w-2.5 h-2.5 text-amber-400" />
                <span className="text-[8.5px] font-bold text-amber-300 font-mono">
                  {player.gold >= 1000000 ? `${(player.gold / 1000000).toFixed(1)}M` : player.gold >= 10000 ? `${(player.gold / 1000).toFixed(1)}k` : player.gold.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center space-x-0.5 bg-slate-950/70 border border-cyan-500/20 px-1.5 py-0.5 rounded-full">
                <Gem className="w-2.5 h-2.5 text-cyan-400" />
                <span className="text-[8.5px] font-bold text-cyan-300 font-mono">
                  {player.tesseraShards.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Account Mode Pill (Guest / Registered Cloud Account) */}
            <button
              onClick={() => {
                soundManager.playClick();
                setShowAccountModal(true);
              }}
              title={
                acct.mode === 'account' && acct.user
                  ? `Account: @${acct.user.username} (Cross-Device Cloud Synced)`
                  : 'Guest Mode (Click to Register or Login)'
              }
              className={`w-7 h-7 sm:w-7 sm:h-7 rounded-full border text-[8px] font-black flex items-center justify-center transition-all active:scale-95 touch-manipulation ${
                acct.mode === 'account' && acct.user
                  ? acct.syncStatus === 'offline' || acct.syncStatus === 'error'
                    ? 'bg-amber-950/80 border-amber-400/70 text-amber-300'
                    : 'bg-emerald-950/80 border-emerald-400/60 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-400/60'
              }`}
            >
              {acct.mode === 'account' && acct.user ? (
                <Cloud className={`w-3.5 h-3.5 ${acct.syncStatus === 'offline' ? 'text-amber-300' : 'text-emerald-400'}`} />
              ) : (
                <User className="w-3.5 h-3.5 text-cyan-400" />
              )}
            </button>

            {/* Audio Mute/Unmute */}
            <button
              onClick={handleToggleSound}
              title={muted ? 'Unmute Sound' : 'Mute Sound'}
              className={`w-7 h-7 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center transition-all touch-manipulation ${
                muted
                  ? 'bg-slate-900 border-slate-700 text-slate-500 hover:text-slate-300'
                  : 'bg-cyan-950/80 border-cyan-500/50 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.4)]'
              }`}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            {/* Hunter's Quick Guide Button */}
            <button
              onClick={() => {
                soundManager.playClick();
                setShowQuickGuideModal(true);
              }}
              title="Hunter's Quick Guide (How to Play)"
              className="w-7 h-7 sm:w-7 sm:h-7 rounded-full border bg-amber-950/60 border-amber-500/50 text-amber-300 hover:text-amber-100 hover:bg-amber-900/60 flex items-center justify-center transition-all active:scale-95 shadow-[0_0_8px_rgba(245,158,11,0.3)] touch-manipulation"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>

            {/* Desktop Screen Size Cycle Toggle */}
            <button
              onClick={() => {
                soundManager.playClick();
                gameActions.cycleScreenSize();
              }}
              title={`Desktop Screen View: ${
                store.player.settings?.screenSize === 'COMPACT'
                  ? 'Compact (430px) - Click for Standard'
                  : store.player.settings?.screenSize === 'STANDARD'
                  ? 'Standard (680px) - Click for Widescreen'
                  : store.player.settings?.screenSize === 'EXPANDED'
                  ? 'Widescreen (980px) - Click for Full Window'
                  : 'Full Window - Click for Compact'
              }`}
              className="hidden [@media(min-width:1024px)_and_(min-height:600px)]:flex w-7 h-7 rounded-full border bg-slate-900 border-slate-700 hover:border-amber-400/80 text-amber-400 hover:text-amber-300 transition-all active:scale-95 items-center justify-center shadow-sm"
            >
              {store.player.settings?.screenSize === 'COMPACT' ? (
                <Smartphone className="w-3.5 h-3.5 text-slate-400" />
              ) : store.player.settings?.screenSize === 'STANDARD' ? (
                <Monitor className="w-3.5 h-3.5 text-cyan-400" />
              ) : store.player.settings?.screenSize === 'EXPANDED' ? (
                <Tv className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
            </button>

            {/* Colosseum Ranked 1v1 PvP Button */}
            <button
              onClick={() => {
                soundManager.playUltimate();
                setShowColosseumModal(true);
              }}
              title="Colosseum of the Five Vows (Ranked 1v1 PvP)"
              className="w-7 h-7 sm:w-7 sm:h-7 rounded-full border bg-gradient-to-r from-amber-600 to-yellow-500 border-amber-300 text-slate-950 hover:brightness-110 transition-all active:scale-95 shadow-[0_0_10px_rgba(245,158,11,0.6)] flex items-center justify-center animate-pulse touch-manipulation"
            >
              <Trophy className="w-3.5 h-3.5 text-slate-950" />
            </button>

            {/* Settings Button */}
            <button
              onClick={() => {
                soundManager.playClick();
                setShowSettingsModal(true);
              }}
              title="System Preferences"
              className="w-7 h-7 sm:w-7 sm:h-7 rounded-full border bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200 flex items-center justify-center transition-all active:scale-95 touch-manipulation"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Ultra-Small Phone (<400px) Sub-Strip: Title + Gold + Shards without squishing Row 1 */}
        <div className="flex min-[400px]:hidden items-center justify-between gap-2 pt-1">
          <span className={`text-[8px] font-black truncate min-w-0 leading-tight ${equippedTitleDef.textColorClass}`}>
            [{equippedTitleDef.label}]
          </span>
          <div className="flex items-center space-x-1 shrink-0">
            <div className="flex items-center space-x-0.5 bg-slate-950/70 border border-amber-500/20 px-1.5 py-0.2 rounded-full">
              <Coins className="w-2.5 h-2.5 text-amber-400" />
              <span className="text-[8.5px] font-bold text-amber-300 font-mono">
                {player.gold >= 1000000 ? `${(player.gold / 1000000).toFixed(1)}M` : player.gold >= 10000 ? `${(player.gold / 1000).toFixed(1)}k` : player.gold.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center space-x-0.5 bg-slate-950/70 border border-cyan-500/20 px-1.5 py-0.2 rounded-full">
              <Gem className="w-2.5 h-2.5 text-cyan-400" />
              <span className="text-[8.5px] font-bold text-cyan-300 font-mono">
                {player.tesseraShards.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: High-Visibility Player Vitality & Progression Bars */}
        <div className="w-full flex items-center space-x-2 pt-1.5">
          {/* Dynamic HP Bar (locked thresholds with BattleArena in-combat HP bar) */}
          <div className={`flex-[3] relative h-4 bg-slate-950 rounded-full border overflow-hidden flex items-center transition-colors ${
            hpPercent > 50
              ? 'border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
              : hpPercent > 20
              ? 'border-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.3)]'
              : 'border-rose-500/80 shadow-[0_0_12px_rgba(244,63,94,0.45)]'
          }`}>
            {/* Health fill gradient */}
            <div
              className={`h-full transition-all duration-200 ${
                hpPercent > 50
                  ? 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-400'
                  : hpPercent > 20
                  ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-400'
                  : 'bg-gradient-to-r from-red-600 to-rose-500 animate-pulse'
              }`}
              style={{ width: `${hpPercent}%` }}
            />
            {/* Subtle top gloss shine highlight */}
            <div className="absolute inset-x-0 top-0 h-[40%] bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />

            {/* Clear high-contrast HP text */}
            <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] pointer-events-none">
              <span className="flex items-center space-x-1 font-bold text-emerald-200">
                <Heart className="w-3 h-3 fill-red-500 text-red-400 inline" />
                <span>HP</span>
              </span>
              <span className="font-mono tracking-tight font-black">
                {store.currentHp.toLocaleString()} / {store.maxHp.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Dynamic EXP Bar */}
          <div className="flex-[2] relative h-4 bg-slate-950 rounded-full border border-cyan-500/50 overflow-hidden shadow-[0_0_10px_rgba(6,182,212,0.25)] flex items-center">
            {/* EXP fill gradient */}
            <div
              className="h-full bg-gradient-to-r from-cyan-600 via-cyan-500 to-blue-500 transition-all duration-300"
              style={{ width: `${expPercent}%` }}
            />
            {/* Subtle top gloss shine highlight */}
            <div className="absolute inset-x-0 top-0 h-[40%] bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />

            {/* Clear high-contrast EXP text */}
            <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] pointer-events-none">
              <span className="flex items-center space-x-1 font-bold text-cyan-200">
                <Sparkles className="w-2.5 h-2.5 text-cyan-300 inline" />
                <span>EXP</span>
              </span>
              <span className="font-mono tracking-tight font-bold text-cyan-100">
                {isMaxLevel ? 'MAX' : `${expPercent}%`}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Modals */}
      <Suspense fallback={null}>
        {showProfileModal && <ProfileModal onClose={() => setShowProfileModal(false)} />}
        {showSettingsModal && <SettingsModal onClose={() => setShowSettingsModal(false)} />}
        {showAccountModal && <AccountChoiceModal forceOpen={true} onClose={() => setShowAccountModal(false)} />}
        {showCodexModal && <HuntersCodexModal onClose={() => setShowCodexModal(false)} />}
        {showQuickGuideModal && (
          <QuickGuideModal
            onClose={() => setShowQuickGuideModal(false)}
            onOpenFullCodex={() => {
              setShowQuickGuideModal(false);
              setShowCodexModal(true);
            }}
          />
        )}
        {showColosseumModal && <ColosseumModal onClose={() => setShowColosseumModal(false)} />}
      </Suspense>
    </>
  );
};

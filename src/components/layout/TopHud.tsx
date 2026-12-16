import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { JOB_DEFINITIONS, EXP_TABLE, MAX_JOB_LEVEL } from '../../data/jobs';
import { Monitor, Maximize2, Smartphone, Tv } from 'lucide-react';
import { PixelUiIcon } from '../common/PixelUiIcon';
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
      <header className="landscape-compact-header w-full pixel-panel border-x-0 border-t-0 px-2 sm:px-2.5 py-1.5 flex flex-col justify-center select-none z-30 shrink-0">
        {/* Row 1: Profile & Action Buttons (Currencies move to compact sub-strip on <400px phones so name/Lv never collide) */}
        <div className="w-full flex items-center justify-between gap-1.5 min-w-0">
          {/* Left: Framed Live Pixel Hero Portrait + Class + Level */}
          <div
            onClick={() => {
              soundManager.playClick();
              setShowProfileModal(true);
            }}
            className="flex items-center space-x-1.5 group cursor-pointer min-w-0 flex-1 overflow-hidden"
            title="Open Hunter Profile & Change Name"
          >
            <div className="relative shrink-0">
              <div
                className="w-8 h-8 sm:w-9 sm:h-9 pixel-socket border-amber-500/90 flex items-center justify-center overflow-hidden group-hover:brightness-110 transition-all"
                style={{ backgroundColor: '#091020' }}
              >
                <img
                  src={`./characters/${(player.equippedSkins?.[currentJob] || currentJob).toLowerCase()}/idle_0.png`}
                  alt={player.name}
                  className="w-11 h-11 object-cover object-top scale-125 pixel-art"
                  onError={(e) => {
                    const img = e.currentTarget;
                    const fb = `./characters/${currentJob.toLowerCase()}/idle_0.png`;
                    if (!img.dataset.fb) {
                      img.dataset.fb = '1';
                      img.src = fb;
                    } else {
                      img.style.display = 'none';
                    }
                  }}
                />
              </div>
              {hasUnclaimedTitles && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-rose-500 border border-slate-950 animate-ping" />
              )}
            </div>

            <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
              {/* Title */}
              <span className={`${store.player.settings?.screenSize === 'COMPACT' ? 'hidden' : 'hidden min-[400px]:block'} font-pixel text-[8.5px] font-bold truncate max-w-[115px] sm:max-w-[155px] leading-tight ${equippedTitleDef.textColorClass}`}>
                [{equippedTitleDef.label}]
              </span>
              <div className="flex items-center space-x-1 min-w-0 overflow-hidden">
                <span className="font-pixel text-xs font-bold text-slate-100 truncate min-w-0">{player.name}</span>
                <span className={`text-[8px] font-mono font-bold text-slate-400 bg-slate-950 border border-slate-700/80 px-1 py-0.2 shrink-0 ${store.player.settings?.screenSize === 'COMPACT' ? 'hidden' : 'hidden sm:inline'}`} title={`Unique Hunter ID: ${player.name}#${player.hunterTag || '1000'}`}>
                  #{player.hunterTag || '1000'}
                </span>
                <span className="font-pixel text-[9px] font-bold text-slate-950 bg-amber-400 border border-amber-200 px-1 leading-tight shrink-0">
                  LV.{jobProgress.level}
                </span>
                <span className={`font-pixel text-[9px] text-amber-300 font-bold ml-0.5 truncate ${store.player.settings?.screenSize === 'COMPACT' ? 'hidden' : 'hidden sm:inline'}`}>{jobDef.name}</span>
              </div>
            </div>
          </div>

          {/* Right: Currencies (400px+ non-compact) & Touch-Safe Beveled Pixel Buttons (>=28px everywhere) */}
          <div className="flex items-center space-x-1 shrink-0">
            <div className={`${store.player.settings?.screenSize === 'COMPACT' ? 'hidden' : 'hidden min-[400px]:flex'} items-center space-x-1 mr-0.5`}>
              <div className="flex items-center space-x-1 pixel-socket border-amber-500/40 px-1.5 py-0.5">
                <PixelUiIcon name="coin" className="w-3 h-3" />
                <span className="font-pixel text-[10px] font-bold text-amber-300">
                  {player.gold >= 1000000 ? `${(player.gold / 1000000).toFixed(1)}M` : player.gold >= 10000 ? `${(player.gold / 1000).toFixed(1)}k` : player.gold.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center space-x-1 pixel-socket border-cyan-500/40 px-1.5 py-0.5">
                <PixelUiIcon name="gem" className="w-3 h-3" />
                <span className="font-pixel text-[10px] font-bold text-cyan-300">
                  {player.tesseraShards.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Account Mode Pill */}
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
              className={`w-7 h-7 pixel-btn-slate flex items-center justify-center touch-manipulation ${
                acct.mode === 'account' && acct.user
                  ? acct.syncStatus === 'offline' || acct.syncStatus === 'error'
                    ? 'border-amber-400/70'
                    : 'border-emerald-400/60'
                  : ''
              }`}
            >
              <PixelUiIcon name={acct.mode === 'account' && acct.user ? 'cloud' : 'user'} className="w-3.5 h-3.5" />
            </button>

            {/* Audio Mute/Unmute */}
            <button
              onClick={handleToggleSound}
              title={muted ? 'Unmute Sound' : 'Mute Sound'}
              className={`w-7 h-7 flex items-center justify-center touch-manipulation ${
                muted ? 'pixel-btn-slate opacity-75' : 'pixel-btn-slate border-cyan-400/60'
              }`}
            >
              <PixelUiIcon name={muted ? 'soundOff' : 'soundOn'} className="w-3.5 h-3.5" />
            </button>

            {/* Hunter's Quick Guide Button */}
            <button
              onClick={() => {
                soundManager.playClick();
                setShowQuickGuideModal(true);
              }}
              title="Hunter's Quick Guide (How to Play)"
              className="w-7 h-7 pixel-btn-slate border-amber-400/50 flex items-center justify-center touch-manipulation"
            >
              <PixelUiIcon name="book" className="w-3.5 h-3.5" />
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
              className="hidden [@media(min-width:1024px)_and_(min-height:600px)]:flex w-7 h-7 pixel-btn-slate items-center justify-center"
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
              className="w-7 h-7 pixel-btn-gold flex items-center justify-center touch-manipulation"
            >
              <PixelUiIcon name="trophy" className="w-3.5 h-3.5" />
            </button>

            {/* Settings Button */}
            <button
              onClick={() => {
                soundManager.playClick();
                setShowSettingsModal(true);
              }}
              title="System Preferences"
              className="w-7 h-7 pixel-btn-slate flex items-center justify-center touch-manipulation"
            >
              <PixelUiIcon name="settings" className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Compact / Ultra-Small Phone Sub-Strip: Title + Gold + Shards without squishing Row 1 */}
        <div className={`${store.player.settings?.screenSize === 'COMPACT' ? 'flex' : 'flex min-[400px]:hidden'} items-center justify-between gap-2 pt-1`}>
          <span className={`font-pixel text-[9px] font-bold truncate min-w-0 leading-tight ${equippedTitleDef.textColorClass}`}>
            [{equippedTitleDef.label}]
          </span>
          <div className="flex items-center space-x-1 shrink-0">
            <div className="flex items-center space-x-0.5 pixel-socket border-amber-500/30 px-1.5 py-0.2">
              <PixelUiIcon name="coin" className="w-2.5 h-2.5" />
              <span className="font-pixel text-[9px] font-bold text-amber-300">
                {player.gold >= 1000000 ? `${(player.gold / 1000000).toFixed(1)}M` : player.gold >= 10000 ? `${(player.gold / 1000).toFixed(1)}k` : player.gold.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center space-x-0.5 pixel-socket border-cyan-500/30 px-1.5 py-0.2">
              <PixelUiIcon name="gem" className="w-2.5 h-2.5" />
              <span className="font-pixel text-[9px] font-bold text-cyan-300">
                {player.tesseraShards.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Segmented 16-Bit Pixel Vitality & Progression Bars */}
        <div className="w-full flex items-center space-x-2 pt-1.5">
          {/* Dynamic Pixel HP Bar */}
          <div className="flex-[3] relative h-4 pixel-bar-track overflow-hidden flex items-center">
            <div
              className={`h-full transition-all duration-200 ${
                hpPercent > 50
                  ? 'pixel-bar-fill-hp'
                  : hpPercent > 20
                  ? 'pixel-bar-fill-warn'
                  : 'pixel-bar-fill-low animate-pulse'
              }`}
              style={{ width: `${hpPercent}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-1.5 font-pixel text-[10px] font-bold text-white drop-shadow-[1px_1px_0_#000] pointer-events-none">
              <span className="flex items-center space-x-1 text-emerald-200">
                <PixelUiIcon name="heart" className="w-2.5 h-2.5" />
                <span>HP</span>
              </span>
              <span>
                {store.currentHp.toLocaleString()} / {store.maxHp.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Dynamic Pixel EXP Bar */}
          <div className="flex-[2] relative h-4 pixel-bar-track overflow-hidden flex items-center">
            <div
              className="h-full pixel-bar-fill-exp transition-all duration-300"
              style={{ width: `${expPercent}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-1.5 font-pixel text-[10px] font-bold text-white drop-shadow-[1px_1px_0_#000] pointer-events-none">
              <span className="flex items-center space-x-1 text-cyan-200">
                <PixelUiIcon name="sparkle" className="w-2.5 h-2.5" />
                <span>EXP</span>
              </span>
              <span className="text-cyan-100">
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

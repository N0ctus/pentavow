import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useGameStore, gameActions } from './state/useGameStore';
import { TopHud } from './components/layout/TopHud';
import { BottomDock } from './components/layout/BottomDock';
import { OverworldMap } from './components/map/OverworldMap';
import { BattleErrorBoundary } from './components/battle/BattleErrorBoundary';
import { broadcastPresence, getLocalMotion } from './services/coopMultiplayer';
import { checkLoggedAccountStartupSync, getAccountState, subscribeAccountState } from './services/accountSyncService';
import { soundManager } from './utils/audioManager';
import { usePerformanceProfile } from './utils/performanceMode';

// Code-split heavy view branches and modal screens
const BattleArena = lazy(() =>
  import('./components/battle/BattleArena').then(m => ({ default: m.BattleArena }))
);
const LoadoutModal = lazy(() =>
  import('./components/modals/LoadoutModal').then(m => ({ default: m.LoadoutModal }))
);
const JobModal = lazy(() =>
  import('./components/modals/JobModal').then(m => ({ default: m.JobModal }))
);
const GachaModal = lazy(() =>
  import('./components/modals/GachaModal').then(m => ({ default: m.GachaModal }))
);
const AccountChoiceModal = lazy(() =>
  import('./components/modals/AccountChoiceModal').then(m => ({ default: m.AccountChoiceModal }))
);
const HeroOnboardingModal = lazy(() =>
  import('./components/modals/HeroOnboardingModal').then(m => ({ default: m.HeroOnboardingModal }))
);

const ViewLoadingFallback: React.FC = () => (
  <div className="flex-1 w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-400 select-none animate-fadeIn">
    <div className="w-8 h-8 pixel-panel-gold animate-pulse mb-2" />
    <span className="font-pixel text-[10px] font-bold text-amber-300 tracking-wider uppercase">
      Loading Astral Echoes...
    </span>
  </div>
);

export const App: React.FC = () => {
  const store = useGameStore();
  const perf = usePerformanceProfile();
  const isBattle = store.view === 'BATTLE' && store.activeBattleId;
  const [accountChosen, setAccountChosen] = useState(() => getAccountState().chosen);

  useEffect(() => {
    return subscribeAccountState(() => {
      setAccountChosen(getAccountState().chosen);
    });
  }, []);

  // Only check for newer cloud save if this device already logged into a Pentavow account
  useEffect(() => {
    void checkLoggedAccountStartupSync(
      () => {
        const s = gameActions.getState();
        return {
          player: s.player,
          currentRealmId: s.currentRealmId,
          updatedAt: gameActions.getLocalSaveUpdatedAt(),
        };
      },
      (cloudPlayer, realmId) => {
        gameActions.importSaveData(cloudPlayer, realmId);
      }
    );
  }, []);

  // Dynamic Pokémon-Style BGM Manager for Maps, Haven, and Combat
  const inHaven = (store.player.y ?? 2628) >= 2350;
  useEffect(() => {
    if (isBattle) {
      const activeBattle = store.activeBattleId ? store.battles[store.activeBattleId] : null;
      soundManager.playCombatBgm(activeBattle?.isBoss ?? false, store.currentRealmId);
    } else {
      soundManager.playRealmBgm(store.currentRealmId, inHaven);
    }
  }, [
    isBattle,
    store.currentRealmId,
    store.activeBattleId,
    inHaven
  ]);

  // Broadcast local player state to P2P / Multi-Tab Co-op room (throttled in Phone Eco Mode)
  useEffect(() => {
    const pushPresence = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (perf.lowDataCoop) return;
      const activeBattle = store.activeBattleId ? store.battles[store.activeBattleId] : null;
      const acct = getAccountState();
      const motion = getLocalMotion();
      broadcastPresence({
        name: store.player.name,
        hunterTag: store.player.hunterTag || '1000',
        title: store.player.customization?.title || 'Novice Hunter',
        job: store.player.currentJob,
        skin: store.player.equippedSkins?.[store.player.currentJob],
        level: store.player.jobs[store.player.currentJob]?.level || 1,
        realmId: store.currentRealmId,
        x: store.player.x,
        y: store.player.y,
        isWalking: motion.isWalking,
        facingLeft: motion.facingLeft,
        authMode: acct.mode,
        activeEnemyId: activeBattle && activeBattle.active && !activeBattle.isDungeon ? activeBattle.enemyId : null,
        hp: store.currentHp,
        maxHp: store.maxHp,
      });
    };
    pushPresence();
    const intervalMs = perf.ecoActive ? 3200 : 1000;
    const timer = setInterval(pushPresence, intervalMs);
    return () => clearInterval(timer);
  }, [
    perf.ecoActive,
    perf.lowDataCoop,
    store.player.name,
    store.player.currentJob,
    store.player.x,
    store.player.y,
    store.currentRealmId,
    store.activeBattleId,
    store.currentHp,
    store.maxHp,
  ]);

  const screenMode = store.player.settings?.screenSize || 'EXPANDED';

  const getScreenContainerClass = (mode: string) => {
    const desktopFrame =
      '[@media(min-width:1024px)_and_(min-height:600px)]:max-h-[96dvh] [@media(min-width:1024px)_and_(min-height:600px)]:rounded-2xl [@media(min-width:1024px)_and_(min-height:600px)]:border [@media(min-width:1024px)_and_(min-height:600px)]:border-slate-800 shadow-2xl';
    switch (mode) {
      case 'COMPACT':
        return `w-full [@media(min-width:1024px)_and_(min-height:600px)]:max-w-[430px] h-full [@media(min-width:1024px)_and_(min-height:600px)]:h-[860px] ${desktopFrame}`;
      case 'STANDARD':
        return `w-full [@media(min-width:1024px)_and_(min-height:600px)]:max-w-[680px] h-full [@media(min-width:1024px)_and_(min-height:600px)]:h-[900px] ${desktopFrame}`;
      case 'EXPANDED':
        return `w-full [@media(min-width:1024px)_and_(min-height:600px)]:max-w-[980px] h-full [@media(min-width:1024px)_and_(min-height:600px)]:h-[940px] ${desktopFrame}`;
      case 'FULL':
        return 'w-full max-w-none h-full rounded-none border-0 shadow-none';
      default:
        return `w-full [@media(min-width:1024px)_and_(min-height:600px)]:max-w-[980px] h-full [@media(min-width:1024px)_and_(min-height:600px)]:h-[940px] ${desktopFrame}`;
    }
  };

  const showBlockingOnboarding = !accountChosen || store.player.hasCompletedOnboarding === false;

  useEffect(() => {
    const blocked =
      showBlockingOnboarding ||
      store.activeTab !== 'MAP' ||
      store.view !== 'OVERWORLD';
    gameActions.setUiModalActive('app-blocking', blocked);
    return () => gameActions.setUiModalActive('app-blocking', false);
  }, [showBlockingOnboarding, store.activeTab, store.view]);

  return (
    <div className="w-full h-[100dvh] safe-area-shell bg-slate-950 flex items-center justify-center overflow-hidden">
      {/* Dynamic Desktop/Mobile Responsive Viewport Frame */}
      <main className={`${getScreenContainerClass(screenMode)} mx-auto overflow-hidden flex flex-col bg-slate-950 relative transition-all duration-300`}>
        {/* Persistent Top HUD (hidden during initial welcome/hero creation to avoid stale placeholder clutter) */}
        {!showBlockingOnboarding && <TopHud />}

        {/* Dynamic Main Viewport (flex-1 min-h-0 so landscape battle dock never overflows) */}
        <div className="flex-1 min-h-0 w-full relative overflow-hidden flex flex-col">
          <Suspense fallback={<ViewLoadingFallback />}>
            {isBattle ? (
              <BattleErrorBoundary battleId={store.activeBattleId!}>
                <BattleArena battleId={store.activeBattleId!} />
              </BattleErrorBoundary>
            ) : (
              <>
                {store.activeTab === 'MAP' && <OverworldMap />}
                {store.activeTab === 'EQUIP' && <LoadoutModal />}
                {store.activeTab === 'JOBS' && <JobModal />}
                {store.activeTab === 'SUMMON' && <GachaModal />}

                {/* Persistent Overworld Bottom Dock */}
                <BottomDock />
              </>
            )}
            {!accountChosen && <AccountChoiceModal />}
            {accountChosen && store.player.hasCompletedOnboarding === false && <HeroOnboardingModal />}
          </Suspense>
        </div>
      </main>
    </div>
  );
};

export default App;

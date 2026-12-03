import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useGameStore, gameActions, calculatePlayerStats } from '../../state/useGameStore';
import { JobType, ElementType, PvpCombatant, PvpRankTier, Weapon } from '../../types/game';
import { WEAPON_MAP } from '../../data/weapons';
import { JOB_DEFINITIONS, MAX_JOB_LEVEL } from '../../data/jobs';
import { soundManager } from '../../utils/audioManager';
import { SpriteRenderer } from '../common/SpriteRenderer';
import { AnimatedWeaponIcon } from '../common/AnimatedWeaponIcon';
import { getElementColor } from '../../utils/combatUtils';
import {
  Swords, Shield, Trophy, Award, Zap, Heart, X,
  Crown, RotateCcw, AlertTriangle, ArrowUpRight, Flame, Skull
} from 'lucide-react';

interface ColosseumModalProps {
  onClose: () => void;
}

type ColosseumView = 'LOBBY' | 'MATCHMAKING' | 'DUEL' | 'MATCH_END';

const OPPONENT_NAMES = [
  'KageRider', 'SakuraBlade', 'RyuuDemon', 'TenguShinobi',
  'AsukaValiant', 'MuramasaGhost', 'RenStriker', 'YukiRonin',
  'Hayabusa', 'ShingenFury', 'KenshinWind', 'OdaNemesis'
];

const PVP_JOBS: JobType[] = [
  'WARRIOR', 'BERSERKER', 'ROGUE', 'ASSASSIN', 'MAGE',
  'ARCHMAGE', 'WARLOCK', 'PRIEST', 'PALADIN', 'MONK'
];

function getRankBadge(tier: PvpRankTier) {
  switch (tier) {
    case 'GRANDMASTER':
      return { label: 'GRANDMASTER', color: 'from-amber-400 via-yellow-200 to-amber-500', text: 'text-amber-300', border: 'border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.6)]' };
    case 'SHOGUN':
      return { label: 'SHOGUN', color: 'from-purple-500 to-indigo-600', text: 'text-purple-300', border: 'border-purple-400' };
    case 'DAIMYO':
      return { label: 'DAIMYO', color: 'from-cyan-500 to-blue-600', text: 'text-cyan-300', border: 'border-cyan-400' };
    case 'RONIN':
      return { label: 'RONIN', color: 'from-emerald-500 to-teal-600', text: 'text-emerald-300', border: 'border-emerald-400' };
    case 'BUSHI':
      return { label: 'BUSHI', color: 'from-slate-400 to-slate-600', text: 'text-slate-300', border: 'border-slate-400' };
    default:
      return { label: 'INITIATE', color: 'from-amber-800 to-yellow-900', text: 'text-amber-400', border: 'border-amber-700' };
  }
}

export const ColosseumModal: React.FC<ColosseumModalProps> = ({ onClose }) => {
  const store = useGameStore();
  const pvpStats = store.player.pvpStats || {
    elo: 1000,
    wins: 0,
    losses: 0,
    honorCoins: 0,
    rankTier: 'INITIATE',
    matchHistory: []
  };

  const [view, setView] = useState<ColosseumView>('LOBBY');
  const [matchmakingTime, setMatchmakingTime] = useState<number>(0);
  const [opponent, setOpponent] = useState<PvpCombatant | null>(null);

  // Match round states (Best of 3)
  const [currentRound, setCurrentRound] = useState<number>(1);
  const [playerRoundsWon, setPlayerRoundsWon] = useState<number>(0);
  const [opponentRoundsWon, setOpponentRoundsWon] = useState<number>(0);
  const [roundTimer, setRoundTimer] = useState<number>(45);

  // Duel HP & Stamina
  const [playerHp, setPlayerHp] = useState<number>(3600);
  const [playerMaxHp, setPlayerMaxHp] = useState<number>(3600);
  const [playerStamina, setPlayerStamina] = useState<number>(100);
  const [playerIsGuarding, setPlayerIsGuarding] = useState<boolean>(false);
  const [playerGuardCooldown, setPlayerGuardCooldown] = useState<number>(0);
  const [playerAttacking, setPlayerAttacking] = useState<boolean>(false);
  const playerAttackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (playerAttackTimerRef.current) clearTimeout(playerAttackTimerRef.current);
    };
  }, []);

  const [oppHp, setOppHp] = useState<number>(3600);
  const [oppMaxHp, setOppMaxHp] = useState<number>(3600);
  const [oppStamina, setOppStamina] = useState<number>(100);
  const [oppIsGuarding, setOppIsGuarding] = useState<boolean>(false);
  const [oppIsStaggered, setOppIsStaggered] = useState<boolean>(false);
  const [oppCastingUlt, setOppCastingUlt] = useState<boolean>(false);

  // Cooldowns and Ether
  const [playerCds, setPlayerCds] = useState<Record<string, number>>({});
  const [playerEther, setPlayerEther] = useState<Record<string, number>>({});
  const [combatLogs, setCombatLogs] = useState<string[]>([]);
  const [hitPopups, setHitPopups] = useState<Array<{ id: number; text: string; isCrit?: boolean; x: number; y: number; color?: string }>>([]);

  const [matchResult, setMatchResult] = useState<'VICTORY' | 'DEFEAT' | null>(null);

  const popupIdRef = useRef<number>(0);
  const addPopup = useCallback((text: string, isCrit: boolean, x: number, y: number, color?: string) => {
    const id = ++popupIdRef.current;
    setHitPopups(prev => [...prev.slice(-6), { id, text, isCrit, x, y, color }]);
    setTimeout(() => {
      setHitPopups(prev => prev.filter(p => p.id !== id));
    }, 900);
  }, []);

  // Generate an opponent calibrated to player ELO
  const generateOpponent = useCallback((): PvpCombatant => {
    const name = OPPONENT_NAMES[Math.floor(Math.random() * OPPONENT_NAMES.length)];
    const tag = Math.floor(1000 + Math.random() * 9000).toString();
    const job = PVP_JOBS[Math.floor(Math.random() * PVP_JOBS.length)];
    const jobDef = JOB_DEFINITIONS[job];
    const eloOffset = Math.floor(Math.random() * 80) - 40;
    const oppElo = Math.max(1000, pvpStats.elo + eloOffset);

    // Pick 3-5 weapons
    const allWeaponIds = Object.keys(WEAPON_MAP);
    const weaponPool = allWeaponIds.filter(id => jobDef.allowedWeapons?.includes(WEAPON_MAP[id].category) || Math.random() < 0.3);
    const chosenWeapons = (weaponPool.length >= 3 ? weaponPool : allWeaponIds).slice(0, 4);

    const oppLevel = Math.max(1, Math.min(MAX_JOB_LEVEL, Math.floor(oppElo / 180)));
    const oppDelta = oppLevel - 1;
    const baseHp = (jobDef.baseHp * (1 + oppDelta * 0.045) + oppDelta * 75 + 250) * 3.8;
    const maxHp = Math.round(baseHp);

    return {
      id: `opp-${Date.now()}`,
      name,
      hunterTag: tag,
      job,
      level: oppLevel,
      elo: oppElo,
      hp: maxHp,
      maxHp: maxHp,
      stamina: 100,
      atk: Math.round((jobDef.baseAtk * (1 + oppDelta * 0.04) + oppDelta * 5) * 1.1 + (oppElo - 1000) * 0.08),
      matk: Math.round((jobDef.baseMatk * (1 + oppDelta * 0.04) + oppDelta * 5) * 1.1 + (oppElo - 1000) * 0.08),
      def: Math.round((jobDef.baseDef * (1 + oppDelta * 0.035) + oppDelta * 4) * 1.2),
      mdef: Math.round((jobDef.baseMdef * (1 + oppDelta * 0.035) + oppDelta * 4) * 1.2),
      critRate: Math.min(0.5, 0.12 + oppDelta * 0.002),
      equippedWeaponIds: chosenWeapons,
      cooldowns: {},
      ether: {},
      isAi: true
    };
  }, [pvpStats.elo]);

  // Start matchmaking sequence
  const startMatchmaking = () => {
    soundManager.playClick();
    setView('MATCHMAKING');
    setMatchmakingTime(0);

    const matchDuration = 1800 + Math.random() * 1200;
    setTimeout(() => {
      const opp = generateOpponent();
      setOpponent(opp);
      soundManager.playUltimate();
      startRound(1, opp);
    }, matchDuration);
  };

  // Start a duel round
  const startRound = (roundNum: number, currentOpp: PvpCombatant) => {
    setCurrentRound(roundNum);
    setRoundTimer(45);

    // Initialize Player HP and Opponent HP with 4.5x normalized PvP curve
    const playerBase = Math.round(store.maxHp * 4.2);
    setPlayerMaxHp(playerBase);
    setPlayerHp(playerBase);
    setPlayerStamina(100);
    setPlayerIsGuarding(false);
    setPlayerGuardCooldown(0);

    setOppMaxHp(currentOpp.maxHp);
    setOppHp(currentOpp.maxHp);
    setOppStamina(100);
    setOppIsGuarding(false);
    setOppIsStaggered(false);
    setOppCastingUlt(false);

    // Reset cooldowns
    const cds: Record<string, number> = {};
    const eth: Record<string, number> = {};
    store.player.equippedWeaponIds.forEach(id => {
      cds[id] = 0;
      eth[id] = 20; // 20% starting Ether in PvP
    });
    setPlayerCds(cds);
    setPlayerEther(eth);

    setCombatLogs([`[ROUND ${roundNum}] ⚔️ Duel began against ${currentOpp.name}#${currentOpp.hunterTag}! Fight!`]);
    setView('DUEL');
  };

  // Player triggers weapon skill
  const handlePlayerSkill = (weaponId: string) => {
    if (view !== 'DUEL' || playerHp <= 0 || !opponent || oppHp <= 0) return;
    const cd = playerCds[weaponId] || 0;
    if (cd > 0) return;

    const weapon = WEAPON_MAP[weaponId];
    if (!weapon) return;

    const eth = playerEther[weaponId] || 0;
    const isUlt = eth >= 100;

    // Trigger attack animation + sound
    setPlayerAttacking(true);
    if (playerAttackTimerRef.current) clearTimeout(playerAttackTimerRef.current);
    playerAttackTimerRef.current = setTimeout(() => setPlayerAttacking(false), 400);

    if (isUlt) {
      soundManager.playUltimate();
    } else {
      soundManager.playSlash(weapon.element);
    }

    // Damage calculation with 0.38x PvP dampening using full level-scaled stats
    const playerStats = calculatePlayerStats(store.player);
    const mult = isUlt ? weapon.ultimateMultiplier : weapon.activeMultiplier;
    const isCrit = Math.random() < playerStats.critRate;
    const baseRaw = ((playerStats.atk + playerStats.matk) * 0.55 + weapon.baseAtk * 1.3) * mult;
    let finalDmg = Math.floor(baseRaw * (isCrit ? 1.45 : 1) * 0.38);

    // Opponent guard mitigation
    if (oppIsGuarding) {
      finalDmg = Math.floor(finalDmg * 0.35);
      soundManager.playShield();
      addPopup('GUARDED! -65%', false, 28, 42, '#38bdf8');
      setOppStamina(prev => {
        const next = Math.max(0, prev - 35);
        if (next <= 0) {
          setOppIsStaggered(true);
          setOppIsGuarding(false);
          soundManager.playBossBreak();
          addPopup('GUARD BREAK!', true, 28, 35, '#f59e0b');
          setTimeout(() => setOppIsStaggered(false), 2500);
        }
        return next;
      });
    } else {
      if (oppIsStaggered) finalDmg = Math.floor(finalDmg * 1.5);
      addPopup(`-${finalDmg}`, isCrit, 28, 42, getElementColor(weapon.element));
    }

    // Apply damage to opponent
    setOppHp(prev => {
      const next = Math.max(0, prev - finalDmg);
      if (next <= 0) {
        handleRoundEnd('PLAYER_WIN');
      }
      return next;
    });

    // Update player cooldown and ether
    setPlayerCds(prev => ({ ...prev, [weaponId]: weapon.cooldownSec }));
    setPlayerEther(prev => ({
      ...prev,
      [weaponId]: isUlt ? 0 : Math.min(100, eth + weapon.etherGain)
    }));

    setCombatLogs(prev => [
      `⚡ You struck ${opponent.name} with ${isUlt ? weapon.ultimateSkillName : weapon.activeSkillName} for ${finalDmg} DMG!`,
      ...prev.slice(0, 5)
    ]);
  };

  // Player Guard toggle
  const handlePlayerGuard = () => {
    if (view !== 'DUEL' || playerHp <= 0 || playerGuardCooldown > 0) return;
    soundManager.playShield();
    setPlayerIsGuarding(true);
    setTimeout(() => {
      setPlayerIsGuarding(false);
      setPlayerGuardCooldown(1.5);
    }, 1200);
  };

  // Keyboard hotkeys for Colosseum
  useEffect(() => {
    if (view !== 'DUEL') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '1' && e.key <= '5') {
        const slotIdx = parseInt(e.key, 10) - 1;
        const weaponId = store.player.equippedWeaponIds[slotIdx];
        if (weaponId) handlePlayerSkill(weaponId);
      } else if (e.code === 'Space') {
        e.preventDefault();
        handlePlayerGuard();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [view, store.player.equippedWeaponIds, playerCds, playerEther, oppIsGuarding, oppIsStaggered, playerHp, oppHp]);

  // Round End Resolution
  const handleRoundEnd = (winner: 'PLAYER_WIN' | 'OPPONENT_WIN') => {
    if (winner === 'PLAYER_WIN') {
      const newPlayerWins = playerRoundsWon + 1;
      setPlayerRoundsWon(newPlayerWins);
      soundManager.playLevelUp();
      if (newPlayerWins >= 2) {
        // Match victory!
        endMatch('VICTORY');
      } else {
        // Next round
        setTimeout(() => startRound(currentRound + 1, opponent!), 1500);
      }
    } else {
      const newOppWins = opponentRoundsWon + 1;
      setOpponentRoundsWon(newOppWins);
      soundManager.playDebuff();
      if (newOppWins >= 2) {
        // Match defeat
        endMatch('DEFEAT');
      } else {
        setTimeout(() => startRound(currentRound + 1, opponent!), 1500);
      }
    }
  };

  const endMatch = (res: 'VICTORY' | 'DEFEAT') => {
    setMatchResult(res);
    setView('MATCH_END');
    if (opponent) {
      gameActions.recordPvpMatch(res, {
        name: `${opponent.name}#${opponent.hunterTag}`,
        job: opponent.job,
        elo: opponent.elo
      });
    }
  };

  // AI Opponent Combat Loop (100ms tick)
  useEffect(() => {
    if (view !== 'DUEL' || !opponent || oppHp <= 0 || playerHp <= 0) return;

    let aiAttackTimer = 0;
    const interval = setInterval(() => {
      aiAttackTimer += 0.1;

      // Decrement round timer
      setRoundTimer(t => {
        if (t <= 0.1) {
          // Timeout: whoever has higher HP% wins
          const playerRatio = playerHp / playerMaxHp;
          const oppRatio = oppHp / oppMaxHp;
          handleRoundEnd(playerRatio >= oppRatio ? 'PLAYER_WIN' : 'OPPONENT_WIN');
          return 0;
        }
        return Math.max(0, t - 0.1);
      });

      // Decrement player cooldowns
      setPlayerCds(prev => {
        const next: Record<string, number> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v > 0) next[k] = Math.max(0, v - 0.1);
        }
        return next;
      });

      // Decrement guard cooldown
      setPlayerGuardCooldown(cd => Math.max(0, cd - 0.1));

      // Opponent AI action every ~2.0s
      if (aiAttackTimer >= 2.0 && !oppIsStaggered) {
        aiAttackTimer = 0;
        const randomWeaponId = opponent.equippedWeaponIds[Math.floor(Math.random() * opponent.equippedWeaponIds.length)];
        const weapon = WEAPON_MAP[randomWeaponId] || WEAPON_MAP[store.player.equippedWeaponIds[0]];

        // Opponent casts strike
        let dmg = Math.floor(((opponent.atk || 120) * 1.8) * 0.38);

        if (playerIsGuarding) {
          dmg = Math.floor(dmg * 0.35);
          soundManager.playShield();
          addPopup('BLOCKED! -65%', false, 72, 42, '#38bdf8');
        } else {
          soundManager.playSlash();
          addPopup(`-${dmg}`, false, 72, 42, '#ef4444');
        }

        setPlayerHp(prev => {
          const next = Math.max(0, prev - dmg);
          if (next <= 0) {
            handleRoundEnd('OPPONENT_WIN');
          }
          return next;
        });

        // Opponent occasionally guards for 1.2s
        if (Math.random() < 0.35) {
          setOppIsGuarding(true);
          setTimeout(() => setOppIsGuarding(false), 1200);
        }
      }
    }, 100);

    return () => clearInterval(interval);
  }, [view, opponent, oppHp, playerHp, playerMaxHp, oppMaxHp, playerIsGuarding, oppIsStaggered]);

  const badge = getRankBadge(pvpStats.rankTier);

  return (
    <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-3 animate-fadeIn select-none">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden h-[540px]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
              <Trophy className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <span>COLOSSEUM OF THE FIVE VOWS</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  RANKED 1v1
                </span>
              </h2>
              <p className="text-[10px] text-slate-400">Honorable Feudal Duels • Normalized Attributes • ELO Ladder</p>
            </div>
          </div>
          <button
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* LOBBY VIEW */}
        {view === 'LOBBY' && (
          <div className="flex-1 flex flex-col justify-between p-4 overflow-y-auto">
            {/* Rank Crest & Profile Banner */}
            <div className="bg-slate-950/80 rounded-xl p-4 border border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-3.5">
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${badge.color} border-2 ${badge.border} flex flex-col items-center justify-center shadow-lg`}>
                  <Crown className="w-6 h-6 text-white" />
                  <span className="text-[7.5px] font-black tracking-widest text-white mt-0.5">{badge.label}</span>
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-base font-black text-white">{store.player.name}</span>
                    <span className="text-[10px] font-mono text-slate-400">#{store.player.hunterTag || '4821'}</span>
                  </div>
                  <div className="text-xs font-bold text-amber-400 mt-0.5 flex items-center gap-2">
                    <span>{pvpStats.elo} ELO RATING</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-300 font-mono text-[11px]">{pvpStats.wins}W / {pvpStats.losses}L</span>
                  </div>
                </div>
              </div>

              {/* Honor Coins */}
              <div className="flex flex-col items-end">
                <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Honor Coins</span>
                <span className="text-base font-black text-amber-400 flex items-center gap-1">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span>{pvpStats.honorCoins}</span>
                </span>
              </div>
            </div>

            {/* Match History */}
            <div className="my-3">
              <h3 className="text-xs font-black text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1">
                <Swords className="w-3.5 h-3.5 text-slate-400" />
                <span>Recent Duel Records</span>
              </h3>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {(pvpStats.matchHistory && pvpStats.matchHistory.length > 0) ? (
                  pvpStats.matchHistory.slice(0, 4).map((m, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between bg-slate-950/60 border border-slate-800/80 rounded-lg px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center space-x-2">
                        <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded ${
                          m.result === 'VICTORY' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                        }`}>
                          {m.result}
                        </span>
                        <span className="font-bold text-slate-200">vs {m.opponentName}</span>
                        <span className="text-[9px] text-slate-500 uppercase">({m.opponentJob})</span>
                      </div>
                      <span className={`font-mono text-xs font-bold ${m.eloChange > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {m.eloChange > 0 ? `+${m.eloChange}` : m.eloChange} ELO
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 text-slate-500 text-xs italic bg-slate-950/40 rounded-lg border border-slate-800/40">
                    No duels fought yet this season. Step onto the sands of glory!
                  </div>
                )}
              </div>
            </div>

            {/* Launch Matchmaking Button */}
            <button
              onClick={startMatchmaking}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-500 text-slate-950 font-black text-sm tracking-wider uppercase shadow-[0_0_20px_rgba(245,158,11,0.5)] hover:brightness-110 active:scale-98 transition-all flex items-center justify-center gap-2"
            >
              <Swords className="w-4 h-4 text-slate-950 fill-slate-950" />
              <span>FIND DUEL (ENTER COLOSSEUM)</span>
            </button>
          </div>
        )}

        {/* MATCHMAKING VIEW */}
        {view === 'MATCHMAKING' && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-4">
            <div className="w-16 h-16 rounded-full border-4 border-amber-400 border-t-transparent animate-spin flex items-center justify-center">
              <Swords className="w-6 h-6 text-amber-400" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-black text-white uppercase tracking-wider">SEARCHING FOR OPPONENT...</h3>
              <p className="text-xs text-slate-400 mt-1">Scanning Pentavow hunters within your ELO division ({pvpStats.elo} ± 60)</p>
            </div>
          </div>
        )}

        {/* DUEL VIEW */}
        {view === 'DUEL' && opponent && (
          <div className="flex-1 flex flex-col justify-between p-3 overflow-hidden relative">
            {/* Round & Timer Header */}
            <div className="flex items-center justify-between px-3 py-1 bg-slate-950/80 rounded-lg border border-slate-800 text-xs">
              <div className="flex items-center space-x-1 font-black text-amber-300">
                <span>ROUND {currentRound} / 3</span>
                <span className="text-slate-600">•</span>
                <span className="font-mono text-white">
                  [{playerRoundsWon} - {opponentRoundsWon}]
                </span>
              </div>
              <div className="flex items-center space-x-1.5 font-mono text-slate-300">
                <span className="text-[10px] text-slate-400">TIME:</span>
                <span className={`font-black ${roundTimer <= 10 ? 'text-rose-400 animate-ping' : 'text-amber-400'}`}>
                  {Math.ceil(roundTimer)}s
                </span>
              </div>
            </div>

            {/* Duel Combat Arena */}
            <div className="flex-1 flex items-center justify-between px-6 relative my-2">
              {/* Opponent (Left) */}
              <div className="flex flex-col items-center space-y-1.5">
                <div className="w-36 flex flex-col items-center">
                  <div className="flex items-center justify-between w-full text-[9px] font-bold text-slate-300 px-0.5">
                    <span className="truncate max-w-[90px]">{opponent.name}</span>
                    <span className="text-amber-400 font-mono">{opponent.elo}</span>
                  </div>
                  <div className="w-full h-3 bg-slate-950 rounded-full border border-slate-700 overflow-hidden relative">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-150"
                      style={{ width: `${(oppHp / oppMaxHp) * 100}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-mono text-slate-400 mt-0.5">{Math.round(oppHp)} / {Math.round(oppMaxHp)}</span>
                </div>

                <div className="relative">
                  {oppIsGuarding && (
                    <span className="absolute -top-6 px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400 text-[8px] font-black uppercase tracking-wider animate-bounce">
                      🛡️ GUARD
                    </span>
                  )}
                  {oppIsStaggered && (
                    <span className="absolute -top-6 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-400 text-[8px] font-black uppercase tracking-wider animate-pulse">
                      ⚡ STAGGERED (+50%)
                    </span>
                  )}
                  <SpriteRenderer
                    job={opponent.job}
                    scale={1.05}
                    mirrored={false}
                    isAttacking={oppCastingUlt}
                    isDead={oppHp <= 0}
                  />
                </div>
              </div>

              {/* VS Center Marker */}
              <div className="flex flex-col items-center justify-center">
                <span className="text-xl font-black text-amber-400 italic drop-shadow-[0_0_8px_rgba(245,158,11,0.8)]">VS</span>
                {playerIsGuarding && (
                  <span className="text-[8px] font-black uppercase text-cyan-300 bg-cyan-950 border border-cyan-400 px-1.5 py-0.5 rounded mt-1 animate-pulse">
                    PARRY READY
                  </span>
                )}
              </div>

              {/* Player (Right) */}
              <div className="flex flex-col items-center space-y-1.5">
                <div className="w-36 flex flex-col items-center">
                  <div className="flex items-center justify-between w-full text-[9px] font-bold text-slate-300 px-0.5">
                    <span className="truncate max-w-[90px]">{store.player.name}</span>
                    <span className="text-amber-400 font-mono">{pvpStats.elo}</span>
                  </div>
                  <div className="w-full h-3 bg-slate-950 rounded-full border border-slate-700 overflow-hidden relative">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-150"
                      style={{ width: `${(playerHp / playerMaxHp) * 100}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-mono text-slate-400 mt-0.5">{Math.round(playerHp)} / {Math.round(playerMaxHp)}</span>
                </div>

                <div className="relative">
                  <SpriteRenderer
                    job={store.player.currentJob}
                    skin={store.player.equippedSkins?.[store.player.currentJob]}
                    scale={1.05}
                    mirrored={true}
                    isAttacking={playerAttacking}
                    isDead={playerHp <= 0}
                  />
                </div>
              </div>

              {/* Hit Popups */}
              {hitPopups.map(p => (
                <div
                  key={p.id}
                  className="absolute pointer-events-none text-xs font-black animate-bounce font-mono"
                  style={{
                    left: `${p.x}%`,
                    top: `${p.y}%`,
                    color: p.color || (p.isCrit ? '#fbbf24' : '#ffffff'),
                    textShadow: '0 2px 4px rgba(0,0,0,0.9)'
                  }}
                >
                  {p.text}
                </div>
              ))}
            </div>

            {/* Bottom Weapon Skills Bar with [1] - [5] and [SPACE] */}
            <div className="bg-slate-950/90 rounded-xl p-2 border border-slate-800">
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-[9px] font-bold text-slate-400">Weapon Skills: Tap cards or press [1]-[5]</span>
                <button
                  onClick={handlePlayerGuard}
                  disabled={playerGuardCooldown > 0}
                  className={`px-3 py-1 rounded text-[10px] font-black border transition-all flex items-center gap-1 ${
                    playerGuardCooldown > 0
                      ? 'bg-slate-800 text-slate-500 border-slate-700'
                      : 'bg-cyan-950/80 text-cyan-300 border-cyan-400 hover:bg-cyan-900 shadow-[0_0_8px_rgba(6,182,212,0.4)]'
                  }`}
                >
                  <Shield className="w-3 h-3 text-cyan-400" />
                  <span>GUARD [SPACE] {playerGuardCooldown > 0 ? `(${playerGuardCooldown.toFixed(1)}s)` : ''}</span>
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {store.player.equippedWeaponIds.slice(0, 5).map((wId, sIdx) => {
                  const w = WEAPON_MAP[wId];
                  if (!w) return null;
                  const cd = playerCds[wId] || 0;
                  const eth = playerEther[wId] || 0;
                  const isUlt = eth >= 100;
                  const isReady = cd <= 0;

                  return (
                    <button
                      key={wId}
                      onClick={() => handlePlayerSkill(wId)}
                      disabled={!isReady}
                      className={`h-16 rounded-lg border p-1 flex flex-col justify-between items-center transition-all relative ${
                        isUlt
                          ? 'bg-amber-950/70 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.6)] animate-pulse'
                          : isReady
                          ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                          : 'bg-slate-950 border-slate-800 text-slate-600'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between text-[7px] font-mono">
                        <span className="text-amber-400">[{sIdx + 1}]</span>
                        <span>{isUlt ? '⚡ ULT' : `${Math.floor(eth)}%`}</span>
                      </div>
                      <AnimatedWeaponIcon weapon={w} className="w-6 h-6" />
                      <span className="text-[7.5px] font-black truncate w-full text-center">
                        {cd > 0 ? `${cd.toFixed(1)}s` : isUlt ? w.ultimateSkillName : w.activeSkillName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* MATCH END VIEW */}
        {view === 'MATCH_END' && matchResult && opponent && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-4">
            <div className={`w-20 h-20 rounded-2xl flex items-center justify-center border-2 ${
              matchResult === 'VICTORY'
                ? 'bg-emerald-950/80 border-emerald-400 text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.7)]'
                : 'bg-rose-950/80 border-rose-500 text-rose-400 shadow-[0_0_30px_rgba(239,68,68,0.7)]'
            }`}>
              {matchResult === 'VICTORY' ? <Trophy className="w-10 h-10" /> : <Skull className="w-10 h-10" />}
            </div>

            <div className="text-center">
              <h2 className={`text-2xl font-black tracking-wider uppercase ${
                matchResult === 'VICTORY' ? 'text-emerald-400' : 'text-rose-400'
              }`}>
                {matchResult === 'VICTORY' ? 'COLOSSEUM VICTORY!' : 'DUEL DEFEAT'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Final Score: {playerRoundsWon} - {opponentRoundsWon} vs {opponent.name}#{opponent.hunterTag}
              </p>
            </div>

            <div className="bg-slate-950/80 rounded-xl p-3 border border-slate-800 w-64 flex items-center justify-around text-center">
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-bold block">Rating Change</span>
                <span className={`text-sm font-black font-mono ${matchResult === 'VICTORY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {matchResult === 'VICTORY' ? '+25' : '-16'} ELO
                </span>
              </div>
              <div className="w-[1px] h-8 bg-slate-800" />
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-bold block">Gladiator Honor</span>
                <span className="text-sm font-black text-amber-400 font-mono">
                  +{matchResult === 'VICTORY' ? 50 : 15} Coins
                </span>
              </div>
            </div>

            <div className="flex items-center space-x-2 w-full max-w-xs mt-2">
              <button
                onClick={startMatchmaking}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all"
              >
                NEXT DUEL
              </button>
              <button
                onClick={() => setView('LOBBY')}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs uppercase tracking-wider transition-all"
              >
                LOBBY
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useGameStore, gameActions, calculatePlayerStats } from '../../state/useGameStore';
import { ElementType, JobType, PvpCombatant, PvpRankTier } from '../../types/game';
import { WEAPON_MAP } from '../../data/weapons';
import { JOB_DEFINITIONS, MAX_JOB_LEVEL } from '../../data/jobs';
import { HONOR_SHOP_ITEMS } from '../../data/pvpShop';
import { soundManager } from '../../utils/audioManager';
import { SpriteRenderer } from '../common/SpriteRenderer';
import { AnimatedWeaponIcon } from '../common/AnimatedWeaponIcon';
import { WeaponStrikeVisual, WeaponStrikeData } from '../battle/WeaponStrikeVisual';
import { getElementColor, getElementalMultiplier } from '../../utils/combatUtils';
import { resolveEquippedTitle } from '../../utils/achievementUtils';
import {
  broadcastCoopDuel,
  CoopDuelEvent,
  getCoopState,
  subscribeCoopDuels,
  subscribeCoopState,
} from '../../services/coopMultiplayer';
import {
  Swords,
  Shield,
  Trophy,
  Award,
  X,
  Crown,
  Flame,
  Skull,
  ShoppingBag,
  Users,
  Check,
  Sparkles,
} from 'lucide-react';

interface ColosseumModalProps {
  onClose: () => void;
}

type ColosseumView = 'LOBBY' | 'MATCHMAKING' | 'DUEL' | 'MATCH_END';
type LobbyTab = 'ARENA' | 'SHOP' | 'LIVE';

interface ArenaOpponent extends PvpCombatant {
  title: string;
  element: ElementType;
  skin?: string;
  livePeerId?: string;
}

interface MatchPayoutSummary {
  eloDelta: number;
  earnedCoins: number;
  streakBonusCoins: number;
  firstWinBonusCoins: number;
  rankUpCoins: number;
  winStreak: number;
}

const OPPONENT_NAMES = [
  'KageRider', 'SakuraBlade', 'RyuuDemon', 'TenguShinobi',
  'AsukaValiant', 'MuramasaGhost', 'RenStriker', 'YukiRonin',
  'Hayabusa', 'ShingenFury', 'KenshinWind', 'OdaNemesis',
];

const OPPONENT_TITLES = [
  'Blood-Sand Ronin', 'Sky Stalker', 'Fangbreaker', 'Warden Crusher', 'Lone Wolf Legend',
];

const PVP_JOBS: JobType[] = [
  'WARRIOR', 'BERSERKER', 'ROGUE', 'ASSASSIN', 'MAGE',
  'ARCHMAGE', 'WARLOCK', 'PRIEST', 'PALADIN', 'MONK',
];

const PVP_ELEMENTS: ElementType[] = ['FIRE', 'WATER', 'WIND', 'LIGHT', 'DARK'];

function getRankBadge(tier: PvpRankTier) {
  switch (tier) {
    case 'GRANDMASTER':
      return {
        label: 'GRANDMASTER',
        color: 'from-amber-400 via-yellow-200 to-amber-500',
        border: 'border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.6)]',
      };
    case 'SHOGUN':
      return { label: 'SHOGUN', color: 'from-purple-500 to-indigo-600', border: 'border-purple-400' };
    case 'DAIMYO':
      return { label: 'DAIMYO', color: 'from-cyan-500 to-blue-600', border: 'border-cyan-400' };
    case 'RONIN':
      return { label: 'RONIN', color: 'from-emerald-500 to-teal-600', border: 'border-emerald-400' };
    case 'BUSHI':
      return { label: 'BUSHI', color: 'from-slate-400 to-slate-600', border: 'border-slate-400' };
    default:
      return { label: 'INITIATE', color: 'from-amber-800 to-yellow-900', border: 'border-amber-700' };
  }
}

export const ColosseumModal: React.FC<ColosseumModalProps> = ({ onClose }) => {
  const store = useGameStore();
  const playerStatsSnapshot = calculatePlayerStats(store.player);
  const equippedTitle = resolveEquippedTitle(store.player);
  const pvpStats = store.player.pvpStats || {
    elo: 1000,
    wins: 0,
    losses: 0,
    honorCoins: 0,
    rankTier: 'INITIATE' as PvpRankTier,
    winStreak: 0,
    bestWinStreak: 0,
    matchHistory: [],
  };
  const todayKey = new Date().toISOString().slice(0, 10);
  const firstWinAvailable = pvpStats.lastFirstWinDate !== todayKey;

  const [view, setView] = useState<ColosseumView>('LOBBY');
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('ARENA');
  const [shopNotice, setShopNotice] = useState<string | null>(null);
  const [opponent, setOpponent] = useState<ArenaOpponent | null>(null);
  const [coopState, setCoopState] = useState(getCoopState);
  const [incomingChallenge, setIncomingChallenge] = useState<CoopDuelEvent | null>(null);
  const [waitingChallengeId, setWaitingChallengeId] = useState<string | null>(null);

  // Round states
  const [currentRound, setCurrentRound] = useState<number>(1);
  const [playerRoundsWon, setPlayerRoundsWon] = useState<number>(0);
  const [opponentRoundsWon, setOpponentRoundsWon] = useState<number>(0);
  const [roundTimer, setRoundTimer] = useState<number>(45);

  // Duel combat state
  const [playerHp, setPlayerHp] = useState<number>(3600);
  const [playerMaxHp, setPlayerMaxHp] = useState<number>(3600);
  const [playerIsGuarding, setPlayerIsGuarding] = useState<boolean>(false);
  const [playerGuardCooldown, setPlayerGuardCooldown] = useState<number>(0);
  const [playerAttacking, setPlayerAttacking] = useState<boolean>(false);

  const [oppHp, setOppHp] = useState<number>(3600);
  const [oppMaxHp, setOppMaxHp] = useState<number>(3600);
  const [oppStamina, setOppStamina] = useState<number>(100);
  const [oppIsGuarding, setOppIsGuarding] = useState<boolean>(false);
  const [oppIsStaggered, setOppIsStaggered] = useState<boolean>(false);
  const [oppCastingUlt, setOppCastingUlt] = useState<boolean>(false);
  const [oppAttacking, setOppAttacking] = useState<boolean>(false);

  const [playerCds, setPlayerCds] = useState<Record<string, number>>({});
  const [playerEther, setPlayerEther] = useState<Record<string, number>>({});
  const [combatLogs, setCombatLogs] = useState<string[]>([]);
  const [hitPopups, setHitPopups] = useState<Array<{ id: number; text: string; isCrit?: boolean; x: number; y: number; color?: string }>>([]);
  const [activeStrikes, setActiveStrikes] = useState<WeaponStrikeData[]>([]);
  const [playerHitFlash, setPlayerHitFlash] = useState<boolean>(false);
  const [oppHitFlash, setOppHitFlash] = useState<boolean>(false);
  const [oppEnraged, setOppEnraged] = useState<boolean>(false);
  const [attackHeat, setAttackHeat] = useState<number>(0);
  const [coupBlancLock, setCoupBlancLock] = useState<boolean>(false);
  const [matchResult, setMatchResult] = useState<'VICTORY' | 'DEFEAT' | null>(null);
  const [matchSummary, setMatchSummary] = useState<MatchPayoutSummary | null>(null);
  const [parriesCount, setParriesCount] = useState<number>(0);

  // Mutable simulation refs (prevents stale closures & interval resets on damage)
  const playerHpRef = useRef<number>(3600);
  const playerMaxHpRef = useRef<number>(3600);
  const oppHpRef = useRef<number>(3600);
  const oppMaxHpRef = useRef<number>(3600);
  const playerGuardRef = useRef<boolean>(false);
  const oppGuardRef = useRef<boolean>(false);
  const oppStaggeredRef = useRef<boolean>(false);
  const oppCastingUltRef = useRef<boolean>(false);
  const oppEnragedRef = useRef<boolean>(false);
  const attackHeatRef = useRef<number>(0);
  const lastStrikeAtRef = useRef<number>(0);
  const lastTapAtRef = useRef<number>(0);
  const coupBlancLockRef = useRef<boolean>(false);
  const roundEndedRef = useRef<boolean>(false);
  const playerRoundsRef = useRef<number>(0);
  const oppRoundsRef = useRef<number>(0);
  const currentRoundRef = useRef<number>(1);
  const opponentRef = useRef<ArenaOpponent | null>(null);
  const parriesRef = useRef<number>(0);
  const liveDuelIdRef = useRef<string | null>(null);
  const attackAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const oppAttackAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const popupIdRef = useRef<number>(0);

  const triggerOppAttackAnim = useCallback((durationMs = 380) => {
    setOppAttacking(true);
    if (oppAttackAnimTimerRef.current) clearTimeout(oppAttackAnimTimerRef.current);
    oppAttackAnimTimerRef.current = setTimeout(() => setOppAttacking(false), durationMs);
  }, []);

  useEffect(() => {
    const unsubCoop = subscribeCoopState(() => setCoopState(getCoopState()));
    return () => {
      unsubCoop();
      if (attackAnimTimerRef.current) clearTimeout(attackAnimTimerRef.current);
      if (oppAttackAnimTimerRef.current) clearTimeout(oppAttackAnimTimerRef.current);
    };
  }, []);

  const addPopup = useCallback((text: string, isCrit: boolean, x: number, y: number, color?: string) => {
    const id = ++popupIdRef.current;
    setHitPopups(prev => [...prev.slice(-6), { id, text, isCrit, x, y, color }]);
    setTimeout(() => setHitPopups(prev => prev.filter(p => p.id !== id)), 850);
  }, []);

  const spawnStrikeEffect = useCallback(
    (weapon: { icon?: string; animatedIcon?: string; animFrames?: number; name: string; element: ElementType }, target: 'PLAYER' | 'OPP', isUltimate = false, isCrit = false) => {
      const id = `pvp-strike-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const strike: WeaponStrikeData = {
        id,
        weaponIcon: weapon.icon || '',
        animatedIcon: weapon.animatedIcon,
        animFrames: weapon.animFrames,
        weaponName: weapon.name,
        element: weapon.element,
        x: target === 'OPP' ? 22 : 78,
        y: 56,
        isUltimate,
        isCrit,
      };
      setActiveStrikes(prev => [...prev.slice(-3), strike]);
      if (target === 'OPP') {
        setOppHitFlash(true);
        setTimeout(() => setOppHitFlash(false), 220);
      } else {
        setPlayerHitFlash(true);
        setTimeout(() => setPlayerHitFlash(false), 220);
      }
      setTimeout(() => {
        setActiveStrikes(prev => prev.filter(s => s.id !== id));
      }, 420);
    },
    []
  );

  // Build calibrated AI bot matching player level and ELO bracket
  const generateOpponent = useCallback((): ArenaOpponent => {
    const name = OPPONENT_NAMES[Math.floor(Math.random() * OPPONENT_NAMES.length)];
    const tag = Math.floor(1000 + Math.random() * 9000).toString();
    const job = PVP_JOBS[Math.floor(Math.random() * PVP_JOBS.length)];
    const jobDef = JOB_DEFINITIONS[job];
    const eloOffset = Math.floor(Math.random() * 90) - 40;
    const oppElo = Math.max(1000, pvpStats.elo + eloOffset);
    const lvOffset = Math.round(eloOffset / 45);
    const oppLevel = Math.max(1, Math.min(MAX_JOB_LEVEL, playerStatsSnapshot.level + lvOffset));
    const oppDelta = oppLevel - 1;
    const eloScale = 1 + Math.max(0, oppElo - 1000) / 2800;

    const allWeaponIds = Object.keys(WEAPON_MAP);
    const weaponPool = allWeaponIds.filter(id => jobDef.allowedWeapons?.includes(WEAPON_MAP[id].category));
    const chosenWeapons = (weaponPool.length >= 3 ? weaponPool : allWeaponIds).slice(0, 4);

    const pHpNorm = Math.round(store.maxHp * 4.2);
    const challengeMult = 1 + Math.max(0, oppElo - 1000) / 2200;
    const maxHp = Math.max(2100, Math.round(pHpNorm * (0.98 + Math.random() * 0.16) * challengeMult));
    const offenseBase = Math.round(
      ((playerStatsSnapshot.atk + playerStatsSnapshot.matk) * 0.54) * (0.98 + Math.random() * 0.18) * challengeMult
    );
    const defBase = Math.round((jobDef.baseDef * (1 + oppDelta * 0.04) + oppDelta * 5) * 1.25);

    return {
      id: `opp-${Date.now()}`,
      name,
      hunterTag: tag,
      title: OPPONENT_TITLES[Math.floor(Math.random() * OPPONENT_TITLES.length)],
      element: PVP_ELEMENTS[Math.floor(Math.random() * PVP_ELEMENTS.length)],
      job,
      level: oppLevel,
      elo: oppElo,
      hp: maxHp,
      maxHp,
      stamina: 100,
      atk: Math.max(135, offenseBase),
      matk: Math.max(135, offenseBase),
      def: defBase,
      mdef: defBase,
      critRate: Math.min(0.45, 0.16 + oppDelta * 0.003),
      equippedWeaponIds: chosenWeapons,
      cooldowns: {},
      ether: {},
      isAi: true,
    };
  }, [pvpStats.elo, playerStatsSnapshot.level, playerStatsSnapshot.atk, playerStatsSnapshot.matk, store.maxHp]);

  const startRound = useCallback((roundNum: number, currentOpp: ArenaOpponent) => {
    roundEndedRef.current = false;
    currentRoundRef.current = roundNum;
    setCurrentRound(roundNum);
    setRoundTimer(45);

    const playerBase = Math.round(store.maxHp * 4.2);
    playerMaxHpRef.current = playerBase;
    playerHpRef.current = playerBase;
    setPlayerMaxHp(playerBase);
    setPlayerHp(playerBase);
    playerGuardRef.current = false;
    setPlayerIsGuarding(false);
    setPlayerGuardCooldown(0);

    oppMaxHpRef.current = currentOpp.maxHp;
    oppHpRef.current = currentOpp.maxHp;
    setOppMaxHp(currentOpp.maxHp);
    setOppHp(currentOpp.maxHp);
    setOppStamina(100);
    oppGuardRef.current = false;
    setOppIsGuarding(false);
    oppStaggeredRef.current = false;
    setOppIsStaggered(false);
    oppCastingUltRef.current = false;
    setOppCastingUlt(false);
    oppEnragedRef.current = false;
    setOppEnraged(false);
    attackHeatRef.current = 0;
    setAttackHeat(0);
    lastStrikeAtRef.current = 0;
    lastTapAtRef.current = 0;
    coupBlancLockRef.current = false;
    setCoupBlancLock(false);
    setActiveStrikes([]);

    const cds: Record<string, number> = {};
    const eth: Record<string, number> = {};
    store.player.equippedWeaponIds.forEach(id => {
      cds[id] = 0;
      eth[id] = 20;
    });
    setPlayerCds(cds);
    setPlayerEther(eth);

    setCombatLogs([
      `[ROUND ${roundNum}] ⚔️ ${currentOpp.livePeerId ? 'LIVE DUEL' : 'Ranked'} vs [${currentOpp.title}] ${currentOpp.name} (Lv.${currentOpp.level})!`,
    ]);
    setView('DUEL');
  }, [store.maxHp, store.player.equippedWeaponIds]);

  const finishMatch = useCallback((res: 'VICTORY' | 'DEFEAT') => {
    const curOpp = opponentRef.current;
    liveDuelIdRef.current = null;
    setMatchResult(res);
    setView('MATCH_END');
    if (curOpp) {
      const payout = gameActions.recordPvpMatch(
        res,
        {
          name: `${curOpp.name}#${curOpp.hunterTag}`,
          job: curOpp.job,
          elo: curOpp.elo,
          isLivePeer: Boolean(curOpp.livePeerId),
        },
        { parries: parriesRef.current }
      );
      if (payout) setMatchSummary(payout);
    }
  }, []);

  const handleRoundEnd = useCallback((winner: 'PLAYER_WIN' | 'OPPONENT_WIN') => {
    if (roundEndedRef.current) return;
    roundEndedRef.current = true;
    oppCastingUltRef.current = false;
    setOppCastingUlt(false);

    if (winner === 'PLAYER_WIN') {
      const nextWins = playerRoundsRef.current + 1;
      playerRoundsRef.current = nextWins;
      setPlayerRoundsWon(nextWins);
      soundManager.playLevelUp();
      if (nextWins >= 2) {
        finishMatch('VICTORY');
      } else {
        setTimeout(() => {
          if (opponentRef.current) startRound(currentRoundRef.current + 1, opponentRef.current);
        }, 1400);
      }
    } else {
      const nextLosses = oppRoundsRef.current + 1;
      oppRoundsRef.current = nextLosses;
      setOpponentRoundsWon(nextLosses);
      soundManager.playDebuff();
      if (nextLosses >= 2) {
        finishMatch('DEFEAT');
      } else {
        setTimeout(() => {
          if (opponentRef.current) startRound(currentRoundRef.current + 1, opponentRef.current);
        }, 1400);
      }
    }
  }, [finishMatch, startRound]);

  const launchBotDuel = () => {
    soundManager.playClick();
    setView('MATCHMAKING');
    playerRoundsRef.current = 0;
    oppRoundsRef.current = 0;
    parriesRef.current = 0;
    setPlayerRoundsWon(0);
    setOpponentRoundsWon(0);
    setParriesCount(0);
    setMatchSummary(null);
    liveDuelIdRef.current = null;

    const matchDuration = 1200 + Math.random() * 800;
    setTimeout(() => {
      const opp = generateOpponent();
      opponentRef.current = opp;
      setOpponent(opp);
      soundManager.playUltimate();
      startRound(1, opp);
    }, matchDuration);
  };

  // Start Live P2P Duel against a Co-op room peer
  const sendLiveChallenge = (peerId: string) => {
    const peer = coopState.peers[peerId];
    if (!peer) return;
    soundManager.playClick();
    const duelId = `duel-${Date.now()}`;
    setWaitingChallengeId(duelId);
    broadcastCoopDuel({
      duelId,
      kind: 'CHALLENGE',
      toPeerId: peerId,
      fromName: store.player.name,
      fromTag: store.player.hunterTag,
      fromTitle: equippedTitle.label,
      fromJob: store.player.currentJob,
      fromSkin: store.player.equippedSkins?.[store.player.currentJob],
      fromLevel: playerStatsSnapshot.level,
      fromElo: pvpStats.elo,
      fromMaxHp: Math.round(store.maxHp * 4.2),
    });
    setShopNotice(`⚔️ Sent 1v1 Duel Challenge to ${peer.name}!`);
    setTimeout(() => setShopNotice(null), 3500);
  };

  const acceptIncomingChallenge = () => {
    if (!incomingChallenge) return;
    const ch = incomingChallenge;
    setIncomingChallenge(null);
    const liveOpp: ArenaOpponent = {
      id: ch.fromPeerId,
      livePeerId: ch.fromPeerId,
      name: ch.fromName,
      hunterTag: ch.fromTag || '1000',
      title: ch.fromTitle || 'Novice Hunter',
      element: PVP_ELEMENTS[Math.floor(Math.random() * PVP_ELEMENTS.length)],
      job: ch.fromJob,
      skin: ch.fromSkin,
      level: ch.fromLevel,
      elo: ch.fromElo,
      hp: ch.fromMaxHp,
      maxHp: ch.fromMaxHp,
      stamina: 100,
      atk: 250,
      matk: 250,
      def: 150,
      mdef: 150,
      critRate: 0.2,
      equippedWeaponIds: [],
      cooldowns: {},
      ether: {},
      isAi: false,
    };
    liveDuelIdRef.current = ch.duelId;
    opponentRef.current = liveOpp;
    playerRoundsRef.current = 0;
    oppRoundsRef.current = 0;
    parriesRef.current = 0;
    setPlayerRoundsWon(0);
    setOpponentRoundsWon(0);
    setParriesCount(0);
    setMatchSummary(null);
    setOpponent(liveOpp);
    broadcastCoopDuel({
      duelId: ch.duelId,
      kind: 'ACCEPT',
      toPeerId: ch.fromPeerId,
      fromName: store.player.name,
      fromTag: store.player.hunterTag,
      fromTitle: equippedTitle.label,
      fromJob: store.player.currentJob,
      fromSkin: store.player.equippedSkins?.[store.player.currentJob],
      fromLevel: playerStatsSnapshot.level,
      fromElo: pvpStats.elo,
      fromMaxHp: Math.round(store.maxHp * 4.2),
    });
    startRound(1, liveOpp);
  };

  // Subscribe to Co-op Live 1v1 P2P Duel messages
  useEffect(() => {
    return subscribeCoopDuels(ev => {
      const myPeerId = getCoopState().localPeerId;
      if (ev.toPeerId !== myPeerId) return;

      if (ev.kind === 'CHALLENGE') {
        soundManager.playUltimate();
        setIncomingChallenge(ev);
      } else if (ev.kind === 'DECLINE' && ev.duelId === waitingChallengeId) {
        setWaitingChallengeId(null);
        setShopNotice(`${ev.fromName} declined the duel challenge.`);
        setTimeout(() => setShopNotice(null), 3000);
      } else if (ev.kind === 'ACCEPT' && ev.duelId === waitingChallengeId) {
        setWaitingChallengeId(null);
        const liveOpp: ArenaOpponent = {
          id: ev.fromPeerId,
          livePeerId: ev.fromPeerId,
          name: ev.fromName,
          hunterTag: ev.fromTag || '1000',
          title: ev.fromTitle || 'Novice Hunter',
          element: PVP_ELEMENTS[Math.floor(Math.random() * PVP_ELEMENTS.length)],
          job: ev.fromJob,
          skin: ev.fromSkin,
          level: ev.fromLevel,
          elo: ev.fromElo,
          hp: ev.fromMaxHp,
          maxHp: ev.fromMaxHp,
          stamina: 100,
          atk: 250,
          matk: 250,
          def: 150,
          mdef: 150,
          critRate: 0.2,
          equippedWeaponIds: [],
          cooldowns: {},
          ether: {},
          isAi: false,
        };
        liveDuelIdRef.current = ev.duelId;
        opponentRef.current = liveOpp;
        playerRoundsRef.current = 0;
        oppRoundsRef.current = 0;
        parriesRef.current = 0;
        setPlayerRoundsWon(0);
        setOpponentRoundsWon(0);
        setParriesCount(0);
        setMatchSummary(null);
        setOpponent(liveOpp);
        startRound(1, liveOpp);
      } else if (ev.kind === 'STRIKE' && ev.duelId === liveDuelIdRef.current && !roundEndedRef.current) {
        let dmg = ev.damage || 120;
        if (playerGuardRef.current) {
          dmg = Math.floor(dmg * 0.28);
          soundManager.playShield();
          addPopup(`PARRIED! -${dmg}`, true, 72, 40, '#38bdf8');
          parriesRef.current += 1;
          setParriesCount(parriesRef.current);
          setPlayerEther(prev => {
            const next: Record<string, number> = {};
            Object.keys(prev).forEach(k => (next[k] = Math.min(100, (prev[k] || 0) + 25)));
            return next;
          });
        } else {
          soundManager.playSlash();
          addPopup(`-${dmg}`, Boolean(ev.isCrit), 72, 42, ev.isCrit ? '#f59e0b' : '#ef4444');
        }
        triggerOppAttackAnim(380);
        const nextHp = Math.max(0, playerHpRef.current - dmg);
        playerHpRef.current = nextHp;
        setPlayerHp(nextHp);
        setCombatLogs(prev => [`🔥 ${ev.fromName} used ${ev.skillName || 'Strike'} (${dmg} DMG)!`, ...prev.slice(0, 5)]);
        if (nextHp <= 0) handleRoundEnd('OPPONENT_WIN');
      } else if (ev.kind === 'GUARD' && ev.duelId === liveDuelIdRef.current) {
        oppGuardRef.current = Boolean(ev.guarding);
        setOppIsGuarding(Boolean(ev.guarding));
      } else if (ev.kind === 'FORFEIT' && ev.duelId === liveDuelIdRef.current) {
        finishMatch('VICTORY');
      }
    });
  }, [waitingChallengeId, addPopup, startRound, handleRoundEnd, finishMatch]);

  // Unified player strike handler (Weapon Skills [1]-[5] + Arena Tap-to-Strike)
  const executePlayerStrike = (weaponId: string | null, isTap: boolean) => {
    const curOpp = opponentRef.current;
    if (view !== 'DUEL' || roundEndedRef.current || coupBlancLockRef.current || !curOpp || playerHpRef.current <= 0 || oppHpRef.current <= 0) return;

    const now = Date.now();
    if (isTap) {
      if (now - lastTapAtRef.current < 420) return;
      lastTapAtRef.current = now;
    } else if (!weaponId || (playerCds[weaponId] || 0) > 0) {
      return;
    }

    const equippedWeapon = weaponId ? WEAPON_MAP[weaponId] : undefined;
    if (!isTap && !equippedWeapon) return;

    const weapon = equippedWeapon || {
      id: 'tap-strike',
      name: 'Swift Strike',
      icon: undefined,
      animatedIcon: undefined,
      animFrames: undefined,
      element: 'WIND' as ElementType,
      baseAtk: 45,
      baseMatk: 0,
      activeSkillName: 'Swift Strike',
      ultimateSkillName: 'Swift Strike',
      activeMultiplier: 0.65,
      ultimateMultiplier: 0.65,
      cooldownSec: 0,
      etherGain: 10,
    };

    const gapMs = lastStrikeAtRef.current > 0 ? now - lastStrikeAtRef.current : 2000;
    lastStrikeAtRef.current = now;

    // Rapid button-mashing / tap-spamming builds Attack Heat quickly; paced timing stays steady
    const heatGain = isTap
      ? (gapMs < 700 ? 34 : gapMs < 1100 ? 22 : 12)
      : (gapMs < 850 ? 40 : gapMs < 1200 ? 28 : 14);
    const nextHeat = Math.min(100, attackHeatRef.current + heatGain);
    const triggersCoupBlanc = nextHeat >= 100 || (gapMs < 750 && attackHeatRef.current >= 76);

    setPlayerAttacking(true);
    if (attackAnimTimerRef.current) clearTimeout(attackAnimTimerRef.current);
    attackAnimTimerRef.current = setTimeout(() => setPlayerAttacking(false), 380);

    if (triggersCoupBlanc) {
      soundManager.playDebuff();
      spawnStrikeEffect(weapon, 'OPP', false, false);
      addPopup('💨 COUP BLANC! (WHIFF)', true, 26, 34, '#cbd5e1');
      attackHeatRef.current = 58;
      setAttackHeat(58);
      coupBlancLockRef.current = true;
      setCoupBlancLock(true);
      setTimeout(() => {
        coupBlancLockRef.current = false;
        setCoupBlancLock(false);
      }, 720);
      if (!isTap && equippedWeapon && weaponId) {
        setPlayerCds(prev => ({ ...prev, [weaponId]: Math.max(0.8, Number((equippedWeapon.cooldownSec * 0.55).toFixed(1))) }));
      }
      setCombatLogs(prev => [
        `💨 COUP BLANC! Rapid spamming misfired ${isTap ? 'Tap Strike' : weapon.activeSkillName} (0 DMG — enemy counter-attacks)!`,
        ...prev.slice(0, 5),
      ]);

      // Punish: if AI isn't staggered or mid-Ult, trigger instant Riposte Counter!
      if (!curOpp.livePeerId && !oppStaggeredRef.current && !oppCastingUltRef.current) {
        const pStats = calculatePlayerStats(store.player);
        const mitigation = 100 / (100 + pStats.def * 0.35);
        const frenzyMult = oppEnragedRef.current ? 1.25 : 1;
        const riposteDmg = Math.max(40, Math.floor(curOpp.atk * 1.15 * frenzyMult * mitigation * 0.42));
        const oppWepId = curOpp.equippedWeaponIds[0] || weaponId || '';
        const oppWep = WEAPON_MAP[oppWepId] || weapon;
        triggerOppAttackAnim(380);
        spawnStrikeEffect(oppWep, 'PLAYER', false, true);
        soundManager.playSlash(curOpp.element);
        addPopup(`RIPOSTE -${riposteDmg}`, true, 72, 42, '#f97316');
        const nextPHp = Math.max(0, playerHpRef.current - riposteDmg);
        playerHpRef.current = nextPHp;
        setPlayerHp(nextPHp);
        if (nextPHp <= 0) handleRoundEnd('OPPONENT_WIN');
      }
      return;
    }

    attackHeatRef.current = nextHeat;
    setAttackHeat(nextHeat);

    const eth = weaponId ? (playerEther[weaponId] || 0) : 0;
    const isUlt = !isTap && eth >= 100;

    if (isUlt) soundManager.playUltimate();
    else soundManager.playSlash(weapon.element);

    const pStats = calculatePlayerStats(store.player);
    const mult = isTap ? 0.65 : (isUlt ? weapon.ultimateMultiplier : weapon.activeMultiplier);
    const isCrit = Math.random() < pStats.critRate;
    const critMult = isCrit ? 1.45 + (pStats.critDamageBonus || 0) : 1;
    const elemMult = getElementalMultiplier(weapon.element, curOpp.element, store.player.currentJob);
    const rawStat = weapon.baseMatk > weapon.baseAtk ? pStats.matk : pStats.atk;
    const oppMit = weapon.baseMatk > weapon.baseAtk ? curOpp.mdef : curOpp.def;
    const mitigation = 100 / (100 + oppMit * 0.4);
    const baseRaw = (rawStat * 0.72 + weapon.baseAtk * 1.25 + weapon.baseMatk * 0.65) * mult;
    let finalDmg = Math.max(isTap ? 28 : 45, Math.floor(baseRaw * critMult * elemMult * mitigation * 0.42));

    spawnStrikeEffect(weapon, 'OPP', isUlt, isCrit || elemMult > 1);

    if (oppGuardRef.current) {
      finalDmg = Math.floor(finalDmg * 0.35);
      soundManager.playShield();
      addPopup(`GUARDED! -${finalDmg}`, false, 28, 42, '#38bdf8');
      setOppStamina(prev => {
        const next = Math.max(0, prev - (isTap ? 22 : 36));
        if (next <= 0) {
          oppGuardRef.current = false;
          setOppIsGuarding(false);
          oppStaggeredRef.current = true;
          setOppIsStaggered(true);
          soundManager.playBossBreak();
          addPopup('GUARD BREAK!', true, 28, 32, '#f59e0b');
          setTimeout(() => {
            oppStaggeredRef.current = false;
            setOppIsStaggered(false);
            setOppStamina(100);
          }, 2600);
        }
        return next;
      });
    } else {
      if (oppStaggeredRef.current) finalDmg = Math.floor(finalDmg * 1.5);
      const prefix = elemMult > 1 ? 'WEAK! ' : '';
      addPopup(`${prefix}-${finalDmg}`, isCrit || elemMult > 1, 28, 42, getElementColor(weapon.element));
    }

    const nextOppHp = Math.max(0, oppHpRef.current - finalDmg);
    oppHpRef.current = nextOppHp;
    setOppHp(nextOppHp);

    // Challenger Enrage (Second Wind <35% HP once per round)
    if (
      !curOpp.livePeerId &&
      nextOppHp > 0 &&
      nextOppHp / Math.max(1, oppMaxHpRef.current) <= 0.35 &&
      !oppEnragedRef.current
    ) {
      oppEnragedRef.current = true;
      setOppEnraged(true);
      soundManager.playUltimate();
      addPopup('🔥 ARENA FRENZY!', true, 24, 24, '#f97316');
      setCombatLogs(prev => [`🔥 ${curOpp.name} entered ARENA FRENZY (+25% ATK & Speed)!`, ...prev.slice(0, 5)]);
    }

    if (!isTap && weaponId) {
      setPlayerCds(prev => ({ ...prev, [weaponId]: weapon.cooldownSec }));
      setPlayerEther(prev => ({
        ...prev,
        [weaponId]: isUlt ? 0 : Math.min(100, eth + weapon.etherGain),
      }));
    } else if (isTap && weaponId) {
      setPlayerEther(prev => ({
        ...prev,
        [weaponId]: Math.min(100, (prev[weaponId] || 0) + 10),
      }));
    }

    const skillLabel = isTap ? `Tap Strike (${weapon.name})` : (isUlt ? weapon.ultimateSkillName : weapon.activeSkillName);
    if (curOpp.livePeerId && liveDuelIdRef.current) {
      broadcastCoopDuel({
        duelId: liveDuelIdRef.current,
        kind: 'STRIKE',
        toPeerId: curOpp.livePeerId,
        fromName: store.player.name,
        fromJob: store.player.currentJob,
        fromLevel: pStats.level,
        fromElo: pvpStats.elo,
        fromMaxHp: playerMaxHpRef.current,
        damage: finalDmg,
        isCrit,
        isUlt,
        skillName: skillLabel,
      });
    }

    setCombatLogs(prev => [
      `⚔️ ${skillLabel} dealt ${finalDmg} DMG${elemMult > 1 ? ' (1.5x WEAK!)' : ''}!`,
      ...prev.slice(0, 5),
    ]);

    if (nextOppHp <= 0) handleRoundEnd('PLAYER_WIN');
  };

  const handlePlayerSkill = (weaponId: string) => {
    executePlayerStrike(weaponId, false);
  };

  const handleTapToStrike = () => {
    const mainWeaponId = store.player.equippedWeaponIds[0] || null;
    executePlayerStrike(mainWeaponId, true);
  };

  // Player Guard / Perfect Parry on Ult charge
  const handlePlayerGuard = useCallback(() => {
    if (view !== 'DUEL' || roundEndedRef.current || playerHpRef.current <= 0 || playerGuardCooldown > 0) return;
    soundManager.playShield();
    playerGuardRef.current = true;
    setPlayerIsGuarding(true);
    // Weaving Guard cools down spam Heat by 28
    const cooled = Math.max(0, attackHeatRef.current - 28);
    attackHeatRef.current = cooled;
    setAttackHeat(cooled);

    if (opponentRef.current?.livePeerId && liveDuelIdRef.current) {
      broadcastCoopDuel({
        duelId: liveDuelIdRef.current,
        kind: 'GUARD',
        toPeerId: opponentRef.current.livePeerId,
        fromName: store.player.name,
        fromJob: store.player.currentJob,
        fromLevel: playerStatsSnapshot.level,
        fromElo: pvpStats.elo,
        fromMaxHp: playerMaxHpRef.current,
        guarding: true,
      });
    }

    setTimeout(() => {
      playerGuardRef.current = false;
      setPlayerIsGuarding(false);
      setPlayerGuardCooldown(1.5);
      if (opponentRef.current?.livePeerId && liveDuelIdRef.current) {
        broadcastCoopDuel({
          duelId: liveDuelIdRef.current,
          kind: 'GUARD',
          toPeerId: opponentRef.current.livePeerId,
          fromName: store.player.name,
          fromJob: store.player.currentJob,
          fromLevel: playerStatsSnapshot.level,
          fromElo: pvpStats.elo,
          fromMaxHp: playerMaxHpRef.current,
          guarding: false,
        });
      }
    }, 1300);
  }, [view, playerGuardCooldown, store.player.name, store.player.currentJob, playerStatsSnapshot.level, pvpStats.elo]);

  // Hotkeys [1]-[5] and [SPACE]
  useEffect(() => {
    if (view !== 'DUEL') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '1' && e.key <= '5') {
        const wId = store.player.equippedWeaponIds[parseInt(e.key, 10) - 1];
        if (wId) handlePlayerSkill(wId);
      } else if (e.code === 'Space') {
        e.preventDefault();
        handlePlayerGuard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Stable 100ms Arena Simulation Loop (zero timer reset when HP updates!)
  useEffect(() => {
    if (view !== 'DUEL') return;
    let aiActionSec = 0;
    let botTurnCount = 0;
    let ultWindupSec = 0;

    const timer = setInterval(() => {
      if (roundEndedRef.current) return;

      setRoundTimer(t => {
        const nextT = Math.max(0, t - 0.1);
        if (nextT <= 0 && !roundEndedRef.current) {
          const pRatio = playerHpRef.current / Math.max(1, playerMaxHpRef.current);
          const oRatio = oppHpRef.current / Math.max(1, oppMaxHpRef.current);
          handleRoundEnd(pRatio >= oRatio ? 'PLAYER_WIN' : 'OPPONENT_WIN');
        }
        return nextT;
      });

      setPlayerCds(prev => {
        const next: Record<string, number> = {};
        let changed = false;
        for (const [k, v] of Object.entries(prev)) {
          if (v > 0) {
            next[k] = Math.max(0, v - 0.1);
            changed = true;
          }
        }
        return changed ? next : prev;
      });

      setPlayerGuardCooldown(cd => (cd > 0 ? Math.max(0, cd - 0.1) : 0));

      // Cool down Attack Heat naturally at 22/sec
      if (attackHeatRef.current > 0) {
        const cooled = Math.max(0, attackHeatRef.current - 2.2);
        attackHeatRef.current = cooled;
        setAttackHeat(Math.round(cooled));
      }

      const curOpp = opponentRef.current;
      if (!curOpp || curOpp.livePeerId) return; // Live duel actions come over P2P socket

      const frenzyMult = oppEnragedRef.current ? 1.25 : 1;
      const eloTempoSec = curOpp.elo >= 1800 ? 1.3 : curOpp.elo >= 1400 ? 1.5 : 1.75;
      const aiCadence = oppEnragedRef.current ? Math.max(1.15, eloTempoSec - 0.2) : eloTempoSec;
      const oppWeaponId = curOpp.equippedWeaponIds[botTurnCount % Math.max(1, curOpp.equippedWeaponIds.length)];
      const oppWeapon = WEAPON_MAP[oppWeaponId] || WEAPON_MAP[store.player.equippedWeaponIds[0]];

      // Resolve telegraphed Ultimate charge (1.2s window -> reward Perfect Parry!)
      if (oppCastingUltRef.current) {
        if (oppStaggeredRef.current) {
          oppCastingUltRef.current = false;
          setOppCastingUlt(false);
          ultWindupSec = 0;
          return;
        }
        ultWindupSec -= 0.1;
        if (ultWindupSec <= 0) {
          oppCastingUltRef.current = false;
          setOppCastingUlt(false);
          triggerOppAttackAnim(400);
          if (oppWeapon) spawnStrikeEffect(oppWeapon, 'PLAYER', true, true);

          const pStats = calculatePlayerStats(store.player);
          const mitigation = 100 / (100 + pStats.def * 0.35);
          let ultDmg = Math.max(105, Math.floor(curOpp.atk * 3.1 * frenzyMult * mitigation * 0.42));

          if (playerGuardRef.current) {
            ultDmg = Math.max(15, Math.floor(ultDmg * 0.1));
            parriesRef.current += 1;
            setParriesCount(parriesRef.current);
            soundManager.playBossBreak();
            addPopup(`⚡ PERFECT PARRY! -${ultDmg}`, true, 70, 36, '#38bdf8');
            setPlayerEther(prev => {
              const next: Record<string, number> = {};
              Object.keys(prev).forEach(k => (next[k] = Math.min(100, (prev[k] || 0) + 35)));
              return next;
            });
            oppStaggeredRef.current = true;
            setOppIsStaggered(true);
            const counterDmg = Math.max(55, Math.round(pStats.atk * 0.48));
            const newOppHp = Math.max(0, oppHpRef.current - counterDmg);
            oppHpRef.current = newOppHp;
            setOppHp(newOppHp);
            addPopup(`COUNTER -${counterDmg}`, true, 28, 36, '#f59e0b');
            setCombatLogs(prev => [`⚡ PERFECT PARRY! +35% Ether & Staggered ${curOpp.name}!`, ...prev.slice(0, 5)]);
            setTimeout(() => {
              oppStaggeredRef.current = false;
              setOppIsStaggered(false);
            }, 2800);
            if (newOppHp <= 0) handleRoundEnd('PLAYER_WIN');
          } else {
            soundManager.playUltimate();
            addPopup(`💥 ULT -${ultDmg}`, true, 72, 42, '#f43f5e');
            setCombatLogs(prev => [`💥 ${curOpp.name} unleashed Arena Ultimate for ${ultDmg} DMG!`, ...prev.slice(0, 5)]);
          }

          const nextPHp = Math.max(0, playerHpRef.current - ultDmg);
          playerHpRef.current = nextPHp;
          setPlayerHp(nextPHp);
          if (nextPHp <= 0) handleRoundEnd('OPPONENT_WIN');
        }
        return;
      }

      if (oppStaggeredRef.current) return;
      aiActionSec += 0.1;
      if (aiActionSec >= aiCadence) {
        aiActionSec = 0;
        botTurnCount += 1;

        if (botTurnCount % 3 === 0) {
          oppCastingUltRef.current = true;
          setOppCastingUlt(true);
          ultWindupSec = curOpp.elo >= 1600 ? 1.15 : 1.3;
          soundManager.playDebuff();
          setCombatLogs(prev => [`⚠️ ${curOpp.name} is charging an ULTIMATE! Press GUARD [SPACE]!`, ...prev.slice(0, 5)]);
          return;
        }

        const pStats = calculatePlayerStats(store.player);
        const mitigation = 100 / (100 + pStats.def * 0.35);
        const isAiCrit = Math.random() < curOpp.critRate;
        const critMult = isAiCrit ? 1.38 : 1.0;
        const isFlurry = Math.random() < (curOpp.elo >= 1400 ? 0.38 : 0.25);

        const performBotHit = (hitScale: number, tag: string) => {
          if (roundEndedRef.current) return;
          let dmg = Math.max(40, Math.floor(curOpp.atk * 1.62 * frenzyMult * critMult * hitScale * mitigation * 0.42));
          triggerOppAttackAnim(380);
          if (oppWeapon) spawnStrikeEffect(oppWeapon, 'PLAYER', false, isAiCrit);

          if (playerGuardRef.current) {
            dmg = Math.floor(dmg * 0.3);
            soundManager.playShield();
            addPopup(`BLOCKED -${dmg}`, false, 72, 42, '#38bdf8');
          } else {
            soundManager.playSlash(curOpp.element);
            addPopup(`${isAiCrit ? 'CRIT! ' : ''}-${dmg}${tag}`, isAiCrit, 72, 42, getElementColor(curOpp.element));
          }

          const nextPHp = Math.max(0, playerHpRef.current - dmg);
          playerHpRef.current = nextPHp;
          setPlayerHp(nextPHp);
          if (nextPHp <= 0) handleRoundEnd('OPPONENT_WIN');
        };

        performBotHit(isFlurry ? 0.68 : 1.0, isFlurry ? ' x2' : '');
        if (isFlurry && playerHpRef.current > 0) {
          setTimeout(() => performBotHit(0.68, ''), 240);
        }

        const guardOdds = attackHeatRef.current >= 65 ? 0.56 : 0.36;
        if (Math.random() < guardOdds) {
          oppGuardRef.current = true;
          setOppIsGuarding(true);
          setTimeout(() => {
            oppGuardRef.current = false;
            setOppIsGuarding(false);
          }, 1200);
        }
      }
    }, 100);

    return () => clearInterval(timer);
  }, [view, handleRoundEnd, addPopup, spawnStrikeEffect, store.player]);

  const badge = getRankBadge(pvpStats.rankTier);
  const coopPeersList = Object.values(coopState.peers);

  return (
    <div
      onClick={e => {
        if (e.target === e.currentTarget && view !== 'DUEL') {
          soundManager.playClick();
          onClose();
        }
      }}
      className="fixed sm:absolute inset-0 safe-area-shell bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-3 animate-fadeIn select-none"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden h-[560px] max-h-[94dvh] sm:max-h-full"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 [@media(max-height:500px)]:py-1.5 border-b border-slate-800 bg-slate-950/80 shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-slate-100 uppercase tracking-wider flex items-center gap-1.5 flex-wrap">
                <span className="truncate">COLOSSEUM OF THE FIVE VOWS</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                  RANKED + LIVE 1v1
                </span>
              </h2>
              <p className="text-[10px] text-slate-400 truncate">
                Streak Multipliers • Telegraphed Parries • Honor Quartermaster
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Colosseum"
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Incoming Co-op Live Duel Challenge Banner */}
        {incomingChallenge && view === 'LOBBY' && (
          <div className="mx-4 mt-2.5 p-2.5 rounded-xl bg-gradient-to-r from-amber-950/90 to-rose-950/80 border border-amber-400 flex items-center justify-between gap-2 shrink-0 animate-pulse">
            <div className="text-[10.5px] font-black text-amber-200">
              ⚔️ {incomingChallenge.fromName} (Lv.{incomingChallenge.fromLevel} {incomingChallenge.fromJob}) challenges you to a Live 1v1 Duel!
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={acceptIncomingChallenge}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-black"
              >
                Accept
              </button>
              <button
                onClick={() => {
                  broadcastCoopDuel({
                    duelId: incomingChallenge.duelId,
                    kind: 'DECLINE',
                    toPeerId: incomingChallenge.fromPeerId,
                    fromName: store.player.name,
                    fromJob: store.player.currentJob,
                    fromLevel: playerStatsSnapshot.level,
                    fromElo: pvpStats.elo,
                    fromMaxHp: Math.round(store.maxHp * 4.2),
                  });
                  setIncomingChallenge(null);
                }}
                className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {/* LOBBY VIEW */}
        {view === 'LOBBY' && (
          <div className="flex-1 flex flex-col p-3.5 sm:p-4 overflow-hidden">
            {/* Sub-Tabs */}
            <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 mb-3 shrink-0">
              <button
                onClick={() => {
                  soundManager.playClick();
                  setLobbyTab('ARENA');
                }}
                className={`py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 ${
                  lobbyTab === 'ARENA' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Arena</span>
              </button>
              <button
                onClick={() => {
                  soundManager.playClick();
                  setLobbyTab('SHOP');
                }}
                className={`py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 ${
                  lobbyTab === 'SHOP' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Honor Shop</span>
              </button>
              <button
                onClick={() => {
                  soundManager.playClick();
                  setLobbyTab('LIVE');
                }}
                className={`py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 ${
                  lobbyTab === 'LIVE' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Live 1v1 ({coopPeersList.length})</span>
              </button>
            </div>

            {shopNotice && (
              <div className="mb-2 px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-400/60 text-emerald-200 text-[10.5px] font-bold flex items-center gap-1.5 shrink-0">
                <Check className="w-3.5 h-3.5" />
                <span>{shopNotice}</span>
              </div>
            )}

            {lobbyTab === 'ARENA' && (
              <div className="flex-1 flex flex-col justify-between overflow-y-auto space-y-2.5">
                {/* Rank & Streak Banner */}
                <div className="bg-slate-950/85 rounded-xl p-3.5 border border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-3">
                    <div className={`w-13 h-13 px-2 py-1.5 rounded-xl bg-gradient-to-br ${badge.color} border-2 ${badge.border} flex flex-col items-center justify-center shadow-lg shrink-0`}>
                      <Crown className="w-5 h-5 text-white" />
                      <span className="text-[7px] font-black tracking-wider text-white mt-0.5">{badge.label}</span>
                    </div>
                    <div>
                      <div className="flex items-center space-x-1.5 flex-wrap">
                        <span className={`text-[9px] font-black px-1.5 py-0.2 rounded border ${equippedTitle.badgeClass}`}>
                          [{equippedTitle.label}]
                        </span>
                        <span className="text-sm font-black text-white">{store.player.name}</span>
                      </div>
                      <div className="text-xs font-bold text-amber-400 mt-1 flex items-center gap-2 flex-wrap">
                        <span>{pvpStats.elo} ELO</span>
                        <span className="text-slate-600">•</span>
                        <span className="text-slate-300 font-mono text-[11px]">{pvpStats.wins}W / {pvpStats.losses}L</span>
                        {(pvpStats.winStreak || 0) >= 2 && (
                          <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-orange-950 border border-orange-400/70 text-orange-300 flex items-center gap-0.5">
                            <Flame className="w-2.5 h-2.5" /> {pvpStats.winStreak} Streak
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Honor Coins</span>
                    <span className="text-base font-black text-amber-400 flex items-center gap-1">
                      <Award className="w-4 h-4 text-amber-400" />
                      <span>{pvpStats.honorCoins}</span>
                    </span>
                    <span className={`text-[8.5px] font-bold mt-0.5 ${firstWinAvailable ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {firstWinAvailable ? '★ +75 Daily 1st Win Ready' : '✓ Daily 1st Win Claimed'}
                    </span>
                  </div>
                </div>

                {/* Combat Tips + History */}
                <div className="bg-cyan-950/25 border border-cyan-500/30 rounded-xl px-3 py-2 text-[10px] text-cyan-200 flex items-center justify-between gap-2">
                  <span>💡 Tip: Press <strong>GUARD [SPACE]</strong> during a red Ultimate telegraph for a <strong>⚡ Perfect Parry</strong> (+35% Ether & Stagger)!</span>
                </div>

                <div className="flex-1 min-h-0">
                  <h3 className="text-[11px] font-black text-slate-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Swords className="w-3.5 h-3.5 text-slate-400" />
                      <span>Recent Duel Records</span>
                    </span>
                    <span className="text-[9px] text-slate-400 font-normal">Best Streak: {pvpStats.bestWinStreak || 0}W</span>
                  </h3>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                    {pvpStats.matchHistory && pvpStats.matchHistory.length > 0 ? (
                      pvpStats.matchHistory.slice(0, 5).map((m, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-slate-950/60 border border-slate-800/80 rounded-lg px-3 py-1.5 text-xs">
                          <div className="flex items-center space-x-2">
                            <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded ${
                              m.result === 'VICTORY'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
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
                      <div className="text-center py-5 text-slate-500 text-xs italic bg-slate-950/40 rounded-lg border border-slate-800/40">
                        No duels fought yet this season. Step onto the sands of glory!
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={launchBotDuel}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-500 text-slate-950 font-black text-sm tracking-wider uppercase shadow-[0_0_20px_rgba(245,158,11,0.45)] hover:brightness-110 active:scale-98 transition-all flex items-center justify-center gap-2 shrink-0"
                >
                  <Swords className="w-4 h-4 text-slate-950 fill-slate-950" />
                  <span>FIND RANKED DUEL (Lv.{playerStatsSnapshot.level} Bracket)</span>
                </button>
              </div>
            )}

            {lobbyTab === 'SHOP' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex items-center justify-between bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 mb-2 shrink-0">
                  <span className="text-xs font-black text-amber-300 uppercase">Arena Quartermaster</span>
                  <span className="text-xs font-black text-amber-400 font-mono flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" /> {pvpStats.honorCoins} Coins
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto pr-1 space-y-2">
                  {HONOR_SHOP_ITEMS.map(item => {
                    const alreadyOwnedTitle =
                      item.kind === 'TITLE' && item.titleId && store.player.unlockedTitleIds?.includes(item.titleId);
                    const canAfford = pvpStats.honorCoins >= item.cost;
                    return (
                      <div key={item.id} className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-slate-100">{item.name}</span>
                            <span className="text-[8px] font-black px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300">
                              {item.tag}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5">{item.description}</p>
                        </div>
                        <button
                          disabled={Boolean(alreadyOwnedTitle) || !canAfford}
                          onClick={() => {
                            soundManager.playClick();
                            const res = gameActions.purchaseHonorItem(item.id);
                            setShopNotice(res.message);
                            setTimeout(() => setShopNotice(null), 3200);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-black shrink-0 border transition-all ${
                            alreadyOwnedTitle
                              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                              : canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950'
                              : 'bg-slate-800 border-slate-700 text-slate-500'
                          }`}
                        >
                          {alreadyOwnedTitle ? 'OWNED' : `${item.cost} Coins`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {lobbyTab === 'LIVE' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 mb-2.5 text-[10.5px] text-slate-300 shrink-0">
                  <div className="font-black text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Co-op Room Live 1v1 Arena (Room: {coopState.roomCode})</span>
                  </div>
                  <p className="text-slate-400 mt-0.5">
                    Challenge allies connected to your Co-op room for real-time P2P Best-of-3 duels (+35 Bonus Honor Coins & +10 Bonus ELO!).
                  </p>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {coopPeersList.length > 0 ? (
                    coopPeersList.map(peer => (
                      <div key={peer.peerId} className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] text-amber-400 font-bold">[{peer.title || 'Hunter'}]</span>
                            <span className="text-xs font-black text-white">{peer.name}</span>
                            <span className="text-[9px] font-mono text-emerald-400">Lv.{peer.level}</span>
                          </div>
                          <span className="text-[9.5px] text-slate-400">{JOB_DEFINITIONS[peer.job]?.name || peer.job}</span>
                        </div>
                        <button
                          onClick={() => sendLiveChallenge(peer.peerId)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1"
                        >
                          <Swords className="w-3 h-3" />
                          <span>Challenge 1v1</span>
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-10 text-slate-500 text-xs bg-slate-950/40 rounded-xl border border-slate-800/50">
                      No online allies in Co-op Room <strong>{coopState.roomCode}</strong> yet.
                      <div className="text-[10px] mt-1">Open Co-op multiplayer or another tab in the same room to duel live!</div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MATCHMAKING VIEW */}
        {view === 'MATCHMAKING' && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-4">
            <div className="w-16 h-16 rounded-full border-4 border-amber-400 border-t-transparent animate-spin flex items-center justify-center">
              <Swords className="w-6 h-6 text-amber-400" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-black text-white uppercase tracking-wider">MATCHING CHALLENGER...</h3>
              <p className="text-xs text-slate-400 mt-1">
                Searching Lv.{playerStatsSnapshot.level} • {pvpStats.elo} ELO Division
              </p>
            </div>
          </div>
        )}

        {/* DUEL VIEW */}
        {view === 'DUEL' && opponent && (
          <div className="flex-1 flex flex-col justify-between p-3 [@media(max-height:500px)]:p-1.5 overflow-hidden relative">
            {/* Round & Timer Header */}
            <div className="flex items-center justify-between px-3 py-1 bg-slate-950/80 rounded-lg border border-slate-800 text-xs">
              <div className="flex items-center space-x-1.5 font-black text-amber-300">
                <span>ROUND {currentRound} / 3</span>
                <span className="text-slate-600">•</span>
                <span className="font-mono text-white">[{playerRoundsWon} - {opponentRoundsWon}]</span>
                {parriesCount > 0 && (
                  <span className="text-[9px] text-cyan-300 bg-cyan-950 border border-cyan-500/40 px-1.5 rounded">
                    ⚡ {parriesCount} Parries
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-1.5 font-mono text-slate-300">
                <span className="text-[10px] text-slate-400">TIME:</span>
                <span className={`font-black ${roundTimer <= 10 ? 'text-rose-400 animate-ping' : 'text-amber-400'}`}>
                  {Math.ceil(roundTimer)}s
                </span>
              </div>
            </div>

            {oppCastingUlt && (
              <div className="mt-1.5 px-3 py-1 rounded-lg bg-rose-950/90 border border-rose-400 text-rose-200 text-[10.5px] font-black text-center animate-pulse">
                ⚠️ {opponent.name} CHARGING ULTIMATE! PRESS GUARD [SPACE] FOR PERFECT PARRY!
              </div>
            )}

            {/* Duel Combat Arena Stage with Colosseum Background & Strike Effects */}
            <div
              className="flex-1 flex items-center justify-between px-4 sm:px-6 relative my-1.5 [@media(max-height:500px)]:my-0.5 rounded-xl overflow-hidden border border-amber-500/30 shadow-inner bg-cover bg-center"
              style={{
                backgroundImage: `url('./battlegrounds/${currentRound === 3 ? 'FFBE Castle Hein.jpg' : 'FFBE Main Colosseum.jpg'}')`,
              }}
            >
              {/* Atmospheric Arena Vignette */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(2,6,23,0.72) 0%, rgba(15,23,42,0.28) 45%, rgba(2,6,23,0.82) 100%)',
                }}
              />

              {/* Opponent (Left) */}
              <div className="flex flex-col items-center space-y-1 [@media(max-height:500px)]:space-y-0.5 [@media(max-height:500px)]:scale-[0.80] relative z-10">
                <div className="flex items-center gap-1">
                  <span className="text-[8px] font-bold text-amber-300 bg-slate-950/75 px-1 rounded">[{opponent.title}]</span>
                  {oppEnraged && (
                    <span className="text-[8px] font-black text-rose-200 bg-rose-700/90 border border-rose-400 px-1 rounded animate-pulse">
                      🔥 FRENZY
                    </span>
                  )}
                </div>
                <div className="w-36 flex flex-col items-center bg-slate-950/70 backdrop-blur-[2px] p-1 rounded-lg border border-slate-800/80">
                  <div className="flex items-center justify-between w-full text-[9px] font-bold text-slate-200 px-0.5">
                    <span className="truncate max-w-[85px]">{opponent.name}</span>
                    <span className="text-amber-400 font-mono">Lv.{opponent.level}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-950 rounded-full border border-slate-700 overflow-hidden mt-0.5">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-150"
                      style={{ width: `${(oppHp / oppMaxHp) * 100}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-mono text-slate-300 mt-0.5">
                    {Math.round(oppHp)} / {Math.round(oppMaxHp)} • {opponent.element}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleTapToStrike}
                  aria-label="Tap to attack opponent"
                  className={`relative flex flex-col items-center cursor-pointer select-none group active:scale-95 focus:outline-none transition-transform duration-150 ${oppHitFlash ? '-translate-x-1 brightness-150' : ''}`}
                >
                  {oppIsGuarding && (
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.2 rounded bg-cyan-500/25 text-cyan-200 border border-cyan-400 text-[8px] font-black uppercase">
                      🛡️ GUARD ({oppStamina}%)
                    </span>
                  )}
                  {oppIsStaggered && (
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.2 rounded bg-amber-500/25 text-amber-200 border border-amber-400 text-[8px] font-black uppercase animate-pulse">
                      ⚡ STAGGERED (+50%)
                    </span>
                  )}
                  <div className="w-16 h-4 bg-black/55 rounded-full blur-[2px] absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none" />
                  <SpriteRenderer
                    job={opponent.job}
                    skin={opponent.skin}
                    scale={1.15}
                    mirrored={false}
                    isAttacking={oppAttacking || oppCastingUlt}
                    isDead={oppHp <= 0}
                  />
                  <span
                    className={`mt-1 text-[8.5px] font-black px-2 py-0.5 rounded-full border transition-all ${
                      coupBlancLock
                        ? 'text-rose-200 bg-rose-950/90 border-rose-400 animate-pulse'
                        : 'text-amber-200 bg-slate-950/85 border-amber-500/50 group-hover:border-amber-300 group-hover:bg-amber-950/80 shadow-[0_0_8px_rgba(245,158,11,0.3)]'
                    }`}
                  >
                    {coupBlancLock ? '💨 COUP BLANC' : '⚔️ TAP TO STRIKE'}
                  </span>
                </button>
              </div>

              <div className="flex flex-col items-center justify-center relative z-10">
                <span className="text-xl font-black text-amber-400 italic drop-shadow-[0_0_10px_rgba(0,0,0,0.95)]">VS</span>
                {playerIsGuarding && (
                  <span className="text-[8px] font-black uppercase text-cyan-200 bg-cyan-950/90 border border-cyan-400 px-1.5 py-0.5 rounded mt-1 animate-pulse">
                    PARRY READY
                  </span>
                )}
              </div>

              {/* Player (Right) */}
              <div className="flex flex-col items-center space-y-1 [@media(max-height:500px)]:space-y-0.5 [@media(max-height:500px)]:scale-[0.80] relative z-10">
                <span className={`text-[8px] font-black bg-slate-950/75 px-1 rounded ${equippedTitle.textColorClass}`}>
                  [{equippedTitle.label}]
                </span>
                <div className="w-36 flex flex-col items-center bg-slate-950/70 backdrop-blur-[2px] p-1 rounded-lg border border-slate-800/80">
                  <div className="flex items-center justify-between w-full text-[9px] font-bold text-slate-200 px-0.5">
                    <span className="truncate max-w-[85px]">{store.player.name}</span>
                    <span className="text-amber-400 font-mono">{pvpStats.elo}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-950 rounded-full border border-slate-700 overflow-hidden mt-0.5">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-150"
                      style={{ width: `${(playerHp / playerMaxHp) * 100}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-mono text-slate-300 mt-0.5">
                    {Math.round(playerHp)} / {Math.round(playerMaxHp)}
                  </span>
                </div>

                <div className={`relative transition-transform duration-150 ${playerHitFlash ? 'translate-x-1 brightness-150' : ''}`}>
                  <div className="w-16 h-4 bg-black/55 rounded-full blur-[2px] absolute -bottom-1 left-1/2 -translate-x-1/2 pointer-events-none" />
                  <SpriteRenderer
                    job={store.player.currentJob}
                    skin={store.player.equippedSkins?.[store.player.currentJob]}
                    scale={1.15}
                    mirrored={true}
                    isAttacking={playerAttacking}
                    isDead={playerHp <= 0}
                  />
                </div>
              </div>

              {/* Weapon Attack Slash Visuals */}
              {activeStrikes.map(strike => (
                <WeaponStrikeVisual key={strike.id} strike={strike} centered={false} />
              ))}

              {hitPopups.map(p => (
                <div
                  key={p.id}
                  className={`font-fighter-damage absolute z-30 pointer-events-none font-black uppercase animate-bounce whitespace-nowrap ${
                    p.isCrit
                      ? 'text-[clamp(14px,4vw,21px)] [@media(max-height:500px)]:text-[14px]'
                      : 'text-[clamp(12px,3.2vw,17px)] [@media(max-height:500px)]:text-[12px]'
                  }`}
                  style={{
                    left: `${p.x}%`,
                    top: `${p.y}%`,
                    color: p.color || (p.isCrit ? '#fbbf24' : '#ffffff'),
                    textShadow: '1.5px 2px 0 #020617, 0 2px 6px rgba(0,0,0,0.95)',
                    WebkitTextStroke: p.isCrit ? '0.85px #020617' : '0.65px #020617',
                  }}
                >
                  {p.text}
                </div>
              ))}
            </div>

            {combatLogs[0] && (
              <div className="[@media(max-height:500px)]:hidden text-[9.5px] text-slate-300 bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1 mb-1.5 truncate">
                {combatLogs[0]}
              </div>
            )}

            {/* Bottom Weapon Skills Bar + Anti-Spam Coup Blanc Heat Meter */}
            <div className="bg-slate-950/90 rounded-xl p-2 [@media(max-height:500px)]:p-1.5 border border-slate-800 shrink-0">
              <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[9px] font-bold text-slate-400 hidden sm:inline">Tap Enemy • Skills [1]-[5] • Guard [SPACE]</span>
                  <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-full">
                    <span className="text-[8px] font-black uppercase tracking-wider text-slate-400">Rhythm</span>
                    <div className="w-16 h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                      <div
                        className={`h-full transition-all duration-150 ${
                          attackHeat >= 80 ? 'bg-rose-500 animate-pulse' : attackHeat >= 55 ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${attackHeat}%` }}
                      />
                    </div>
                    <span className={`text-[8px] font-black ${
                      coupBlancLock || attackHeat >= 80 ? 'text-rose-400' : attackHeat >= 55 ? 'text-amber-300' : 'text-emerald-300'
                    }`}>
                      {coupBlancLock ? 'COUP BLANC!' : attackHeat >= 80 ? 'SPAM RISK' : 'STEADY'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={handlePlayerGuard}
                  disabled={playerGuardCooldown > 0}
                  className={`px-3 py-1 rounded text-[10px] font-black border transition-all flex items-center gap-1 shrink-0 ${
                    playerGuardCooldown > 0
                      ? 'bg-slate-800 text-slate-500 border-slate-700'
                      : 'bg-cyan-950/80 text-cyan-300 border-cyan-400 hover:bg-cyan-900 shadow-[0_0_8px_rgba(6,182,212,0.4)]'
                  }`}
                >
                  <Shield className="w-3 h-3 text-cyan-400" />
                  <span>GUARD {playerGuardCooldown > 0 ? `(${playerGuardCooldown.toFixed(1)}s)` : '[SPACE]'}</span>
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
                      className={`h-16 [@media(max-height:500px)]:h-12 [@media(max-height:500px)]:py-0.5 rounded-lg border p-1 flex flex-col justify-between items-center transition-all ${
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
                      <AnimatedWeaponIcon weapon={w} className="w-6 h-6 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4" />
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
          <div className="flex-1 flex flex-col items-center justify-center p-5 space-y-3.5">
            <div className={`w-18 h-18 p-4 rounded-2xl flex items-center justify-center border-2 ${
              matchResult === 'VICTORY'
                ? 'bg-emerald-950/80 border-emerald-400 text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.6)]'
                : 'bg-rose-950/80 border-rose-500 text-rose-400 shadow-[0_0_30px_rgba(239,68,68,0.6)]'
            }`}>
              {matchResult === 'VICTORY' ? <Trophy className="w-9 h-9" /> : <Skull className="w-9 h-9" />}
            </div>

            <div className="text-center">
              <h2 className={`text-xl font-black tracking-wider uppercase ${
                matchResult === 'VICTORY' ? 'text-emerald-400' : 'text-rose-400'
              }`}>
                {matchResult === 'VICTORY' ? 'COLOSSEUM VICTORY!' : 'DUEL DEFEAT'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Score {playerRoundsWon} - {opponentRoundsWon} vs {opponent.name}#{opponent.hunterTag}
              </p>
            </div>

            <div className="bg-slate-950/85 rounded-xl p-3 border border-slate-800 w-72 space-y-2 text-center">
              <div className="flex items-center justify-around">
                <div>
                  <span className="text-[9px] text-slate-400 uppercase font-bold block">Rating Change</span>
                  <span className={`text-sm font-black font-mono ${(matchSummary?.eloDelta ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {(matchSummary?.eloDelta ?? 0) >= 0 ? `+${matchSummary?.eloDelta ?? 25}` : matchSummary?.eloDelta} ELO
                  </span>
                </div>
                <div className="w-[1px] h-8 bg-slate-800" />
                <div>
                  <span className="text-[9px] text-slate-400 uppercase font-bold block">Honor Earned</span>
                  <span className="text-sm font-black text-amber-400 font-mono">
                    +{matchSummary?.earnedCoins ?? (matchResult === 'VICTORY' ? 50 : 15)} Coins
                  </span>
                </div>
              </div>
              {(matchSummary?.streakBonusCoins || matchSummary?.firstWinBonusCoins || matchSummary?.rankUpCoins || parriesCount > 0) && (
                <div className="text-[9.5px] text-emerald-300 font-bold border-t border-slate-800 pt-1.5 flex flex-wrap justify-center gap-2">
                  {matchSummary && matchSummary.winStreak >= 2 && <span>🔥 {matchSummary.winStreak}x Streak (+{matchSummary.streakBonusCoins})</span>}
                  {matchSummary && matchSummary.firstWinBonusCoins > 0 && <span>★ 1st Win (+{matchSummary.firstWinBonusCoins})</span>}
                  {matchSummary && matchSummary.rankUpCoins > 0 && <span>🎖️ Rank Up (+{matchSummary.rankUpCoins})</span>}
                  {parriesCount > 0 && <span>⚡ {parriesCount} Parries</span>}
                </div>
              )}
            </div>

            <div className="flex items-center space-x-2 w-full max-w-xs">
              <button
                onClick={launchBotDuel}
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

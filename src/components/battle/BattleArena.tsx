import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { BattleInstance, Combatant, DamagePopupItem, Weapon, ElementType, WeaponCategory } from '../../types/game';
import { SpriteRenderer } from '../common/SpriteRenderer';
import { PmdWeatherOverlay } from '../map/PmdWeatherOverlay';
import { ClassIcon } from '../common/ClassIcon';
import { DamagePopup } from './DamagePopup';
import { BottomDock } from '../layout/BottomDock';
import {
  ANIME_ELEMENTS,
  calculateBattleRewards,
  computeEnemyArmorMitigation,
  computeLevelGapModifiers,
  getElementBgClass,
  getElementColor,
  getElementalMultiplier,
  getWeaknessElement,
  getWeaponRefinementPerks,
} from '../../utils/combatUtils';
import { getTierDropOdds } from '../../utils/lootUtils';
import { TITLE_MAP } from '../../data/titles';
import { WeaponStrikeVisual, WeaponStrikeData } from './WeaponStrikeVisual';
import { Shield, Sparkles, Swords, Trophy, AlertTriangle, UserPlus, Heart, Zap, Flame, Crosshair, HelpCircle, X } from 'lucide-react';
import { WEAPON_MAP } from '../../data/weapons';
import { CRAFTING_MATERIALS } from '../../data/materials';
import { AnimatedWeaponIcon } from '../common/AnimatedWeaponIcon';
import { ENEMY_TEMPLATES } from '../../data/enemies';
import { DUNGEONS } from '../../data/dungeons';
import { soundManager } from '../../utils/audioManager';
import { getBattlegroundForCombat } from '../../data/battlegrounds';
import { getRealmById } from '../../data/realms';
import { getBigMapForRealm } from '../../data/bigMaps';
import { usePerformanceProfile } from '../../utils/performanceMode';
import {
  broadcastBattleHeal,
  broadcastBattleHit,
  broadcastCoopEmote,
  getCoopState,
  subscribeCoopEmotes,
  subscribeCoopHeals,
  subscribeCoopHits,
  subscribeCoopState,
} from '../../services/coopMultiplayer';

interface BattleArenaProps {
  battleId: string;
}

/** Diminishing-returns armor/resistance mitigation so level-scaled DEF & MDEF protect hunters cleanly in battle. */
function computeDefMitigation(defStat: number): number {
  const safeDef = Math.max(0, defStat || 0);
  return Math.min(0.6, safeDef / (safeDef + 450));
}

const TANK_JOBS = new Set<string>(['VANGUARD', 'GUARDIAN', 'PALADIN']);
function isTankJobRole(job: string): boolean {
  return TANK_JOBS.has(job);
}

const CASTER_WEAPON_CATS = new Set<string>(['STAFF', 'TOME', 'RELIC', 'MACE']);
function computeBasicAttackPower(hunter: { atk?: number; matk?: number }, weapon: Weapon): number {
  const atk = hunter.atk || 40;
  const matk = hunter.matk || 40;
  if (weapon.id === '__unarmed__') return Math.max(atk, matk);
  return CASTER_WEAPON_CATS.has(weapon.category)
    ? Math.floor(matk + atk * 0.25)
    : Math.floor(atk + matk * 0.25);
}

function getUnarmedFallbackWeapon(job: string): Weapon {
  const isMage = job === 'MAGE' || job === 'ARCHMAGE' || job === 'WARLOCK' || job === 'SPELLWEAVER';
  const isPriest = job === 'PRIEST' || job === 'PALADIN' || job === 'DRUID' || job === 'SHAMAN' || job === 'EVOKER' || job === 'LIGHTBEARER';
  return {
    id: '__unarmed__',
    name: isMage ? 'Arcane Spark' : isPriest ? 'Sacred Palm' : 'Unarmed Strike',
    rarity: 1,
    element: isMage ? 'FIRE' : isPriest ? 'LIGHT' : 'WIND',
    category: isMage ? 'STAFF' : isPriest ? 'MACE' : 'GREATBLADE',
    baseAtk: 0,
    baseMatk: 0,
    cooldownSec: 1.5,
    etherGain: 0,
    activeSkillName: isMage ? 'Arcane Spark' : isPriest ? 'Sacred Palm' : 'Unarmed Strike',
    activeMultiplier: 1.0,
    ultimateSkillName: 'Novice Focus',
    ultimateMultiplier: 1.0,
    effectType: 'DAMAGE',
  };
}

const AFFLICTION_BADGE_MAP: Record<
  'CHILLED' | 'OILED' | 'CYCLONE' | 'SACRED_MARK',
  { label: string; classes: string }
> = {
  CHILLED: {
    label: '❄️ CHILLED (Weak Wind/GB)',
    classes: 'bg-slate-950/95 text-cyan-300 border-cyan-400/80',
  },
  OILED: {
    label: '💧 OILED (Weak Fire)',
    classes: 'bg-slate-950/95 text-purple-300 border-purple-400/80',
  },
  CYCLONE: {
    label: '🌪️ CYCLONE (Weak Water/Fire)',
    classes: 'bg-slate-950/95 text-emerald-300 border-emerald-400/80',
  },
  SACRED_MARK: {
    label: '☀️ SACRED (Weak Dark)',
    classes: 'bg-slate-950/95 text-amber-300 border-amber-400/80',
  },
};

export const BattleArena: React.FC<BattleArenaProps> = ({ battleId }) => {
  const store = useGameStore();
  const perf = usePerformanceProfile();
  const battle = store.battles[battleId];
  const [popups, setPopups] = useState<DamagePopupItem[]>([]);
  const [animatingAttackers, setAnimatingAttackers] = useState<Record<string, number>>({});
  const attackAnimTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const [weaponStrikes, setWeaponStrikes] = useState<WeaponStrikeData[]>([]);
  const [battleResult, setBattleResult] = useState<'VICTORY' | 'DEFEAT' | null>(null);
  const [playerEmote, setPlayerEmote] = useState<string | null>(null);
  const [waveClearNotice, setWaveClearNotice] = useState<string | null>(null);
  const [showTacticsSheet, setShowTacticsSheet] = useState(false);
  const [showCombatTip, setShowCombatTip] = useState(false);
  const countedTipBattleRef = useRef<string | null>(null);
  const [ultimateCutIn, setUltimateCutIn] = useState<{ weaponName: string; skillName: string; element: ElementType } | null>(null);

  // Show Quick Tip only for the first 3 combats, auto-hiding after 5s each time
  useEffect(() => {
    if (!battleId) return;
    let dismissed = false;
    let views = 0;
    try {
      dismissed = localStorage.getItem('pentavow_combat_tip_dismissed') === 'true';
      views = Number(localStorage.getItem('pentavow_combat_tip_views') || '0') || 0;
    } catch {}

    if (dismissed || (views >= 3 && countedTipBattleRef.current !== battleId)) {
      setShowCombatTip(false);
      return;
    }

    if (countedTipBattleRef.current !== battleId) {
      countedTipBattleRef.current = battleId;
      try {
        localStorage.setItem('pentavow_combat_tip_views', String(views + 1));
      } catch {}
    }

    setShowCombatTip(true);
    const hideTimer = setTimeout(() => {
      if (isMountedRef.current) setShowCombatTip(false);
    }, 5000);
    return () => clearTimeout(hideTimer);
  }, [battleId]);
  
  // Samkin-inspired Combat State: Combo Streaks & Boss Stance Break
  const [comboCount, setComboCount] = useState<number>(0);
  const comboCountRef = useRef<number>(0);
  comboCountRef.current = comboCount;
  const comboTimerRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const battleResultRef = useRef<'VICTORY' | 'DEFEAT' | null>(null);
  battleResultRef.current = battleResult;
  const aiHuntersRef = useRef(store.aiHunters);
  aiHuntersRef.current = store.aiHunters;
  const autoBattleRef = useRef(store.autoBattle);
  autoBattleRef.current = store.autoBattle;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      Object.values(attackAnimTimersRef.current).forEach(clearTimeout);
      attackAnimTimersRef.current = {};
    };
  }, []);

  const triggerAttackerAnim = useCallback((hunterId: string, durationMs = 380) => {
    if (!hunterId) return;
    if (attackAnimTimersRef.current[hunterId]) {
      clearTimeout(attackAnimTimersRef.current[hunterId]);
    }
    setAnimatingAttackers(prev => (prev[hunterId] ? prev : { ...prev, [hunterId]: 1 }));
    attackAnimTimersRef.current[hunterId] = setTimeout(() => {
      delete attackAnimTimersRef.current[hunterId];
      if (!isMountedRef.current) return;
      setAnimatingAttackers(prev => {
        if (!prev[hunterId]) return prev;
        const next = { ...prev };
        delete next[hunterId];
        return next;
      });
    }, durationMs);
  }, []);

  const [bossStagger, setBossStagger] = useState<number>(0); // 0 to 100
  const bossStaggerRef = useRef<number>(0);
  const [isBossStaggered, setIsBossStaggered] = useState<boolean>(false);
  const isBossStaggeredRef = useRef<boolean>(false);
  const hasEnragedRef = useRef<boolean>(false);
  const dropInTimerRef = useRef<number>(0);

  // Pillar 1: Boss Multi-Phase Stagger Break & Counterplay States
  const [breakPhaseActive, setBreakPhaseActive] = useState<boolean>(false);
  const breakPhaseActiveRef = useRef<boolean>(false);
  const [breakTimeRemaining, setBreakTimeRemaining] = useState<number>(0);
  const breakTimeRemainingRef = useRef<number>(0);
  const [breakDamageRequired, setBreakDamageRequired] = useState<number>(0);
  const breakDamageRequiredRef = useRef<number>(0);
  const [breakDamageAccumulated, setBreakDamageAccumulated] = useState<number>(0);
  const breakDamageAccumulatedRef = useRef<number>(0);
  const breakPhaseTriggeredRef = useRef<boolean>(false);

  // Active Reaction Counterplay (Parry / Guard)
  const [isPlayerGuarded, setIsPlayerGuarded] = useState<boolean>(false);
  const isPlayerGuardedRef = useRef<boolean>(false);
  const [guardCooldown, setGuardCooldown] = useState<number>(0);
  const [parryFeedback, setParryFeedback] = useState<string | null>(null);

  // Pillar 3: Cross-Class Elemental Afflictions & Combos + Party Target
  const [elementalAffliction, setElementalAffliction] = useState<{
    element: ElementType;
    type: 'CHILLED' | 'OILED' | 'CYCLONE' | 'SACRED_MARK';
    durationSec: number;
  } | null>(null);
  const [activeBurnTicks, setActiveBurnTicks] = useState<number>(0);
  const burnTimerRef = useRef<number>(0);
  const [selectedAllyId, setSelectedAllyId] = useState<string | null>(null);
  const [holyAuraTimer, setHolyAuraTimer] = useState<number>(0); // Holy Cross buff duration
  const [arenaGroundTileUrl, setArenaGroundTileUrl] = useState<string>('');
  const [coopState, setCoopState] = useState(getCoopState);

  useEffect(() => {
    return subscribeCoopState(() => setCoopState(getCoopState()));
  }, []);

  const currentRealmTilesetId = getBigMapForRealm(store.currentRealmId).tilesetId;

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 24;
      const ctx = c.getContext('2d');
      if (ctx) {
        // Slice center interior Ground tile (col 4, row 3) directly from this map's Tiles/ atlas
        ctx.drawImage(img, 96, 72, 24, 24, 0, 0, 24, 24);
        setArenaGroundTileUrl(c.toDataURL('image/png'));
      }
    };
    img.src = `./pmd_tilesets/${currentRealmTilesetId}/atlas.png`;
    return () => {
      cancelled = true;
    };
  }, [currentRealmTilesetId]);

  // Check victory or advance dungeon wave (guarded against double-trigger on simultaneous bot/co-op hits)
  const checkEnemyDefeated = useCallback(() => {
    if (!isMountedRef.current || !battle || !battle.active || battleResultRef.current) return;
    if (battle.isDungeon && battle.currentWave && battle.totalWaves && battle.currentWave < battle.totalWaves) {
      soundManager.playHeal();
      setWaveClearNotice(`WAVE ${battle.currentWave} CLEARED! +30% Party HP`);
      setTimeout(() => {
        if (isMountedRef.current) setWaveClearNotice(null);
      }, 1800);
      gameActions.advanceDungeonWave(battle.id);
    } else {
      battleResultRef.current = 'VICTORY';
      soundManager.playVictory();
      gameActions.claimVictoryLoot(battle.id);
      setBattleResult('VICTORY');
    }
  }, [battle]);

  // Auto-dismiss drop-in notifications after 1.8s
  useEffect(() => {
    if (store.dropInNotifications.length > 0) {
      const timer = setTimeout(() => {
        gameActions.clearNotification();
      }, 1800);
      return () => clearTimeout(timer);
    }
  }, [store.dropInNotifications]);

  // Quick Emote Trigger
  const sendEmote = (emoteText: string) => {
    soundManager.playClick();
    setPlayerEmote(emoteText);
    battle?.combatLogs.push(`[${store.player.name}]: ${emoteText}`);
    broadcastCoopEmote(store.currentRealmId, emoteText, store.player.name);
    setTimeout(() => setPlayerEmote(null), 2000);
  };

  // Helper to add floating damage/heal popup (trimmed in Phone Eco Mode)
  const addPopup = useCallback((value: number | string, type: DamagePopupItem['type'], x: number, y: number, element?: ElementType) => {
    const id = `popup-${Date.now()}-${Math.random()}`;
    const cap = perf.ecoActive ? -5 : -15;
    setPopups(prev => [...prev.slice(cap), { id, value, type, x, y, element, createdAt: Date.now() }]);
  }, [perf.ecoActive]);

  const displayParticipants = React.useMemo(() => {
    const base = (battle?.participants || []).filter(Boolean).map(p => ({
      ...p,
      hp: p.isPlayer ? store.currentHp : p.hp,
      maxHp: p.isPlayer ? store.maxHp : p.maxHp,
      isCoop: false as const,
      skin: p.isPlayer ? store.player.equippedSkins?.[p.job] : undefined,
      title: p.isPlayer ? store.player.customization?.title : undefined,
      emote: p.isPlayer ? playerEmote : null,
      level: p.isPlayer ? (store.player.jobs[p.job]?.level || 1) : undefined,
    }));
    if (!battle || battle.isDungeon) return base;

    const slotsLeft = Math.max(0, 5 - base.length);
    const remoteCoop = Object.values(coopState.peers)
      .filter(peer => peer.realmId === store.currentRealmId && peer.activeEnemyId === battle.enemyId)
      .slice(0, slotsLeft)
      .map(peer => ({
        id: `coop-${peer.peerId}`,
        name: peer.name,
        isPlayer: false,
        isCoop: true as const,
        job: peer.job,
        skin: peer.skin,
        title: peer.title,
        level: peer.level,
        hp: peer.hp,
        maxHp: Math.max(1, peer.maxHp),
        threat: 0,
        equippedWeapons: [] as Weapon[],
        cooldowns: {},
        ether: {},
        buffs: [],
        autoAttackTimer: 0,
        isDead: peer.hp <= 0,
        avatarSeed: 0,
        emote: peer.lastEmote?.text || null,
      }));

    return [...base, ...remoteCoop];
  }, [battle, battle?.participants, coopState.peers, store.currentRealmId, store.currentHp, store.maxHp, store.player.equippedSkins, store.player.customization?.title, store.player.jobs, playerEmote]);

  // Helper to compute hunter coordinates in battle arena percentages
  const getHunterCoords = useCallback((hunterId: string): { x: number; y: number } => {
    const idx = displayParticipants.findIndex(p => p.id === hunterId);
    if (idx === -1) return { x: 76, y: 45 };

    const total = displayParticipants.length;
    const staggerOffset = (idx % 2) * 2.5;
    const x = 76 - staggerOffset;

    if (total === 1) return { x, y: 45 };
    const startY = total <= 3 ? 32 : 24;
    const endY = total <= 3 ? 58 : 64;
    const step = (endY - startY) / (total - 1);
    const y = startY + idx * step;

    return { x, y };
  }, [displayParticipants]);

  // Handler for enemy attacks landing on targeted hunter(s) (popup only, zero heavy claw/explosion SVGs)
  const executeBossAttackOnHunter = useCallback((
    target: Combatant,
    incomingDmg: number,
    element: ElementType,
    _isAoE: boolean = false,
    _isHeavy: boolean = false
  ) => {
    const coords = getHunterCoords(target.id);
    addPopup(incomingDmg, 'damage', coords.x, coords.y - 6, element);
  }, [getHunterCoords, addPopup]);

  // Pillar 1: Active Reaction Counterplay (Parry / Guard)
  const executeReactionCounter = useCallback(() => {
    if (!battle || !battle.active || battleResult || guardCooldown > 0) return;
    const enemy = battle.enemy;
    const currentCast = enemy.currentCast;

    // Check if within the active window (last 0.85s of the cast)
    if (currentCast && (currentCast.totalSec - currentCast.elapsedSec) <= 0.85) {
      soundManager.playParry();
      isPlayerGuardedRef.current = true;
      setIsPlayerGuarded(true);
      gameActions.completeNoviceStep(4);
      setParryFeedback('⚡ PERFECT GUARD! +35% ETHER');
      setTimeout(() => setParryFeedback(null), 900);
      setTimeout(() => {
        isPlayerGuardedRef.current = false;
        setIsPlayerGuarded(false);
      }, 900);

      // Award +35 Ether to all player weapons!
      const player = battle.participants.find(p => p.isPlayer);
      if (player) {
        (player.equippedWeapons || []).forEach(w => {
          player.ether[w.id] = Math.min(100, (player.ether[w.id] || 0) + 35);
        });
        const coords = getHunterCoords(player.id);
        addPopup('⚡ PERFECT GUARD! +35% ETHER', 'guard', coords.x, coords.y - 10, 'LIGHT');
      }
      battle.combatLogs.push(`[PARRY] ⚡ ${store.player.name} executed a PERFECT GUARD! Damage negated & Ether surged!`);
      // Interrupt and clear the boss cast so boss attack is negated
      battle.enemy.currentCast = undefined;
    } else {
      // Mistimed: 1.2s lockout
      soundManager.playDebuff();
      setGuardCooldown(1.2);
      setParryFeedback('MISTIMED!');
      setTimeout(() => setParryFeedback(null), 700);
    }
  }, [battle, battleResult, guardCooldown, store.player.name, getHunterCoords, addPopup]);

  // Centralized Enemy Damage Application (Defense Mitigation, Level-Gap Suppression, Combos, Stagger & Defeat Checks)
  const applyDamageToEnemy = useCallback((rawDmg: number, element: ElementType, isCrit: boolean, weaponCat?: WeaponCategory, isPlayerHit: boolean = false): number => {
    if (!battle || battle.enemy.hp <= 0) return 0;

    // Rupture enemy armor mitigation to 0 during Stagger Break (single canonical DEF mitigation pass)
    const enemyDefMit = isBossStaggeredRef.current
      ? 0
      : computeEnemyArmorMitigation(battle.enemy.def || (battle.isBoss ? 120 : 40));
    const pLvl = store.player.jobs?.[store.player.currentJob]?.level || 1;
    const eLvl = battle.enemy.level ?? battle.enemyLevel ?? 5;
    const isHard = Boolean(battle.isBoss || battle.enemy.isBoss || battle.isCornerGuardian || battle.isElite);
    const gapMods = computeLevelGapModifiers(pLvl, eLvl, isHard);

    let finalDmg = Math.max(
      1,
      Math.floor(rawDmg * (1 - enemyDefMit) * (isPlayerHit ? gapMods.outgoingDmgMult : 1.0))
    );

    // Pillar 3: Cross-Class Elemental Affliction Combos
    if (elementalAffliction) {
      if (elementalAffliction.type === 'CHILLED' && (weaponCat === 'GREATBLADE' || element === 'WIND')) {
        finalDmg = Math.floor(finalDmg * 1.5);
        addPopup('SHATTER BURST! +50%', 'crit', 19, 30, 'WATER');
        battle.combatLogs.push(`[COMBO] ❄️ Shatter Burst! Greatblade shattered frozen defenses!`);
        setElementalAffliction(null);
      } else if (elementalAffliction.type === 'OILED' && element === 'FIRE') {
        finalDmg = Math.floor(finalDmg * 1.4);
        addPopup('CONFLAGRATION! 🔥', 'crit', 19, 30, 'FIRE');
        setActiveBurnTicks(4);
        battle.combatLogs.push(`[COMBO] 🔥 Conflagration ignited! Target engulfed in flames!`);
        setElementalAffliction(null);
      } else if (elementalAffliction.type === 'CYCLONE' && (element === 'WATER' || element === 'FIRE')) {
        finalDmg = Math.floor(finalDmg * 1.6);
        addPopup('SUPERCONDUCT! 🌪️ +60%', 'crit', 19, 30, 'WIND');
        setBossStagger(prev => Math.min(100, prev + 25));
        battle.combatLogs.push(`[COMBO] 🌪️ Cyclone Burst unleashed! Gale force staggered defenses!`);
        setElementalAffliction(null);
      } else if (elementalAffliction.type === 'SACRED_MARK' && element === 'DARK') {
        finalDmg = Math.floor(finalDmg * 1.5);
        addPopup('DIVINE SMITE! ☀️ +50%', 'crit', 19, 30, 'LIGHT');
        const playerActor = battle.participants.find(p => p.isPlayer);
        const healPowerMult = 1 + (playerActor?.healPowerBonus || 0);
        const healAmt = Math.round(store.maxHp * 0.12 * healPowerMult);
        battle.participants.forEach(p => {
          if (p && !p.isDead) {
            p.hp = Math.min(p.maxHp, Math.round(p.hp + healAmt));
          }
        });
        if (playerActor) {
          gameActions.syncPlayerHp(playerActor.hp);
        }
        addPopup(`+${healAmt}`, 'heal', 76, 45);
        battle.combatLogs.push(`[COMBO] ☀️ Divine Smite activated! Light resonance healed party for +${healAmt} HP!`);
        setElementalAffliction(null);
      }
    } else {
      if (element === 'WATER') {
        setElementalAffliction({ element: 'WATER', type: 'CHILLED', durationSec: 6 });
      } else if (element === 'DARK') {
        setElementalAffliction({ element: 'DARK', type: 'OILED', durationSec: 6 });
      } else if (element === 'WIND') {
        setElementalAffliction({ element: 'WIND', type: 'CYCLONE', durationSec: 6 });
      } else if (element === 'LIGHT') {
        setElementalAffliction({ element: 'LIGHT', type: 'SACRED_MARK', durationSec: 6 });
      }
    }

    // Boss Level Disparity Mitigation: If boss is > 5 levels higher than player,
    // player cannot win easily: attacks glance off hardened defenses (scaling 20% penalty per level over 5)
    const playerLevel = store.player.jobs[store.player.currentJob]?.level || 1;
    const enemyLevel = battle.enemy.level ?? battle.enemyLevel ?? (battle.isBoss ? (getRealmById(store.currentRealmId)?.recommendedLevel ?? 5) : 1);
    const levelDiff = enemyLevel - playerLevel;
    const isBossCombat = Boolean(battle.isBoss || battle.enemy.isBoss || battle.isCornerGuardian);

    if (isBossCombat && levelDiff > 5) {
      const levelGap = levelDiff - 5;
      const disparityMultiplier = Math.max(0.12, Math.pow(0.80, levelGap));
      finalDmg = Math.max(1, Math.floor(finalDmg * disparityMultiplier));
      if (Math.random() < 0.28) {
        addPopup(`GLANCING! -${Math.round((1 - disparityMultiplier) * 100)}%`, 'resist', 19, 26, 'DARK');
      }
    }

    battle.enemy.hp = Math.max(0, battle.enemy.hp - finalDmg);

    // Pillar 1: Accumulate Break damage during Break Phase (Safely tracked via ref + state outside updater)
    if (breakPhaseActiveRef.current) {
      const nextAcc = breakDamageAccumulatedRef.current + finalDmg;
      breakDamageAccumulatedRef.current = nextAcc;
      setBreakDamageAccumulated(nextAcc);

      if (nextAcc >= breakDamageRequiredRef.current && !isBossStaggeredRef.current) {
        breakPhaseActiveRef.current = false;
        setBreakPhaseActive(false);
        isBossStaggeredRef.current = true;
        setIsBossStaggered(true);
        hasEnragedRef.current = true;
        soundManager.playBossBreak();
        addPopup('STAGGER BROKEN!', 'crit', 19, 32);
        battle.combatLogs.push(`[BREAK SUCCESS] ⚡ Boss Stance Ruptured! ${battle.enemy.name} is STAGGERED for 6s (+50% DMG VULNERABILITY)!`);
        setTimeout(() => {
          isBossStaggeredRef.current = false;
          setIsBossStaggered(false);
        }, 6000);
      }
    }

    if (battle.enemy.hp <= 0 && !battleResult) {
      checkEnemyDefeated();
    }

    if (isPlayerHit && !battle.isDungeon && finalDmg > 0) {
      broadcastBattleHit(store.currentRealmId, battle.enemyId, finalDmg, store.player.name, isCrit);
    }

    return finalDmg;
  }, [battle, battleResult, elementalAffliction, addPopup, checkEnemyDefeated, store.currentRealmId, store.player.name, store.player.currentJob, store.player.jobs]);

  // Clean expired popups and decay combo
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setPopups(prev => prev.filter(p => now - p.createdAt < 1200));

      // Decay combo streak if idle for > 3.5s
      if (comboTimerRef.current > 0 && now > comboTimerRef.current) {
        setComboCount(0);
        comboTimerRef.current = 0;
      }
    }, 250);
    return () => clearInterval(interval);
  }, []);

  // Common Attack Trigger Handler (Sword appearance only + single throttled SFX, zero heavy hit VFX)
  const executeAttackFeedback = useCallback((
    weapon: Weapon,
    targetX: number,
    targetY: number,
    elemMult: number,
    isCrit: boolean,
    isUlt: boolean = false,
    playSound: boolean = true
  ) => {
    const isWeakness = elemMult > 1.2;

    if (playSound) {
      soundManager.playSlash(weapon.element);
    }

    if (isWeakness) {
      const pLvl = store.player.jobs?.[store.player.currentJob]?.level || 1;
      const eLvl = battle?.enemy.level ?? battle?.enemyLevel ?? 5;
      const gapMods = computeLevelGapModifiers(pLvl, eLvl, Boolean(battle?.isBoss || battle?.enemy.isBoss));
      // Increase boss stagger stance (slowed when severely under-leveled)
      const baseGain = isUlt ? 35 : 20;
      const nextStagger = Math.min(100, bossStaggerRef.current + Math.max(5, Math.round(baseGain * gapMods.staggerBuildMult)));
      bossStaggerRef.current = nextStagger;
      setBossStagger(nextStagger);

      if (nextStagger >= 100 && !isBossStaggeredRef.current) {
        bossStaggerRef.current = 0;
        setBossStagger(0);
        isBossStaggeredRef.current = true;
        setIsBossStaggered(true);
        soundManager.playBossBreak();
        setTimeout(() => {
          isBossStaggeredRef.current = false;
          setIsBossStaggered(false);
        }, 4500);
      }
    }

    // Trigger Weapon Physical Strike Visual (Sword appearance only, max 2 overlapping)
    const strikeId = `strike-${Date.now()}-${Math.random()}`;
    const newStrike: WeaponStrikeData = {
      id: strikeId,
      weaponIcon: weapon.icon || './swords/sword_1.png',
      animatedIcon: weapon.animatedIcon,
      animFrames: weapon.animFrames,
      weaponName: weapon.name,
      element: weapon.element,
      x: targetX,
      y: targetY,
      isUltimate: isUlt,
      isCrit: isCrit
    };

    setWeaponStrikes(prev => [...prev.slice(-1), newStrike]);
    setTimeout(() => {
      setWeaponStrikes(prev => prev.filter(s => s.id !== strikeId));
    }, isUlt ? 480 : 380);

    // Increment Combo Counter silently (no repetitive tick sound)
    setComboCount(prev => prev + 1);
    comboTimerRef.current = Date.now() + 3500;
  }, [battle?.enemy.level, battle?.enemyLevel, battle?.isBoss, battle?.enemy.isBoss, store.player.jobs, store.player.currentJob]);

  // Direct Tap-to-Strike on Boss/Enemy (Interactive Attack UX)
  const lastManualTapRef = useRef<number>(0);
  const handleManualBossTap = useCallback(() => {
    const now = Date.now();
    if (now - lastManualTapRef.current < 280) return; // Prevent excessive spam
    lastManualTapRef.current = now;

    if (!battle || !battle.active || battleResult) return;
    const playerCombatant = battle.participants.find(p => p.isPlayer);
    if (!playerCombatant || playerCombatant.isDead) return;

    const mainWeaponId = store.player.equippedWeaponIds[0];
    const mainWeapon = (mainWeaponId && WEAPON_MAP[mainWeaponId]) || getUnarmedFallbackWeapon(playerCombatant.job);

    const upg = mainWeapon.id === '__unarmed__' ? 0 : (store.player.weaponUpgrades[mainWeapon.id] || 0);
    const perks = getWeaponRefinementPerks(upg, mainWeapon.isMythic);
    const elemMult = getElementalMultiplier(mainWeapon.element, battle.enemy.element, playerCombatant.job);
    const comboBonus = 1.0 + Math.min(0.30, comboCount * 0.01);
    const staggerBonus = isBossStaggered ? 2.0 : 1.0;
    const holyCrit = holyAuraTimer > 0 ? 0.25 : 0;
    const isCrit = Math.random() < (playerCombatant.critRate + holyCrit + perks.mythicCritRateBonus);
    const critMult = 1.5 + perks.critDamageBonus + (playerCombatant.critDamageBonus || 0);
    const offensivePower = computeBasicAttackPower(playerCombatant, mainWeapon);
    const rawDmg = Math.max(5, Math.floor(offensivePower * elemMult * comboBonus * staggerBonus * (1 + perks.mythicDamageBonus) * (isCrit ? critMult : 1.0)));
    const dmg = applyDamageToEnemy(rawDmg, mainWeapon.element, isCrit, mainWeapon.category, true);

    playerCombatant.threat += dmg * (isTankJobRole(playerCombatant.job) ? 2.5 : 1.0);
    const isWeak = elemMult > 1.2;
    const isResist = elemMult < 0.9;
    const popupType = isWeak ? 'weakness' : isResist ? 'resist' : isCrit ? 'crit' : 'damage';

    addPopup(dmg, popupType, 20 + (Math.random() - 0.5) * 4, 50 + (Math.random() - 0.5) * 4, mainWeapon.element);
    executeAttackFeedback(mainWeapon, 20, 50, elemMult, isCrit, false);
    triggerAttackerAnim(playerCombatant.id, 380);

    if (battle.enemy.hp <= 0 && !battleResult) {
      checkEnemyDefeated();
    }
  }, [battle, battleResult, store.player.equippedWeaponIds, store.player.weaponUpgrades, comboCount, isBossStaggered, holyAuraTimer, applyDamageToEnemy, addPopup, executeAttackFeedback, triggerAttackerAnim, checkEnemyDefeated]);

  // Trigger weapon skill (Active or Ultimate)
  const triggerSkill = useCallback((weaponId: string) => {
    if (!battle || !battle.active || battleResult) return;
    const playerCombatant = battle.participants.find(p => p.isPlayer);
    if (!playerCombatant || playerCombatant.isDead) return;

    gameActions.completeNoviceStep(3);

    if (weaponId === '__unarmed__') {
      handleManualBossTap();
      return;
    }

    const weapon = WEAPON_MAP[weaponId];
    if (!weapon) return;

    const currentEther = playerCombatant.ether[weaponId] || 0;
    const currentCd = playerCombatant.cooldowns[weaponId] || 0;

    const weaponUpg = store.player.weaponUpgrades[weaponId] || 0;
    const perks = getWeaponRefinementPerks(weaponUpg, weapon.isMythic);

    // Check if Ultimate is ready (100% Ether)
    if (currentEther >= 100) {
      // Cast Ultimate Skill with weapon element (single Ult sound)
      soundManager.playUltimate(weapon.element);
      setUltimateCutIn({ weaponName: weapon.name, skillName: weapon.ultimateSkillName, element: weapon.element });
      setTimeout(() => setUltimateCutIn(null), 1400);
      playerCombatant.ether[weaponId] = 0;
      triggerAttackerAnim(playerCombatant.id, 420);

      if (weapon.effectType === 'HEAL') {
        soundManager.playHeal();
        setHolyAuraTimer(12.0); // Party holy crit buff
        const healPowerMult = 1 + (playerCombatant.healPowerBonus || 0);
        const healAmt = Math.floor(playerCombatant.maxHp * weapon.ultimateMultiplier * healPowerMult);
        battle.participants.forEach(p => {
          if (p.isDead) {
            p.isDead = false;
            p.hp = healAmt;
          } else {
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
          }
          const c = getHunterCoords(p.id);
          addPopup(healAmt, 'heal', c.x - 2, c.y - 8, 'LIGHT');
        });
        displayParticipants.forEach(dp => {
          if (dp.isCoop) {
            const c = getHunterCoords(dp.id);
            addPopup(healAmt, 'heal', c.x - 2, c.y - 8, 'LIGHT');
          }
        });
        battle.combatLogs.push(`[HOLY CROSS] ✨ Full party empowered with Holy Cross (+25% Crit Rate for 12s)!`);
        battle.combatLogs.push(`[HEAL] ${playerCombatant.name} cast ULTIMATE ${weapon.ultimateSkillName}! Full party healed!`);
        gameActions.syncPlayerHp(playerCombatant.hp);
        if (!battle.isDungeon) broadcastBattleHeal(store.currentRealmId, battle.enemyId, healAmt, playerCombatant.name);
      } else if (weapon.effectType === 'BUFF_DEF') {
        soundManager.playShield();
        playerCombatant.buffs.push({
          id: `buff-${Date.now()}`,
          name: weapon.ultimateSkillName,
          type: 'SHIELD',
          value: 0.50,
          durationSec: 10,
          remainingSec: 10,
          shieldHp: Math.floor(playerCombatant.maxHp * 0.4)
        });
        const pCoords = getHunterCoords(playerCombatant.id);
        addPopup('SHIELD +50%', 'shield', pCoords.x - 2, pCoords.y - 8, 'LIGHT');
        battle.combatLogs.push(`[SHIELD] ${playerCombatant.name} cast ULTIMATE ${weapon.ultimateSkillName}! Massive shield activated!`);
      } else {
        // Damage Ultimate
        const hits = weapon.ultHits || 5;
        const elemMult = getElementalMultiplier(weapon.element, battle.enemy.element, playerCombatant.job);
        const comboBonus = 1.0 + Math.min(0.30, comboCount * 0.01);
        const staggerBonus = isBossStaggered ? 2.0 : 1.0;
        const baseDmg = Math.max(10, Math.floor((playerCombatant.atk + playerCombatant.matk * 0.8) * (weapon.ultimateMultiplier / hits) * elemMult * comboBonus * staggerBonus * (1 + perks.mythicDamageBonus)));

        for (let i = 0; i < hits; i++) {
          setTimeout(() => {
            if (!isMountedRef.current || !battle.active || battleResultRef.current || battle.enemy.hp <= 0) return;
            const holyCrit = holyAuraTimer > 0 ? 0.25 : 0;
            const isCrit = Math.random() < (playerCombatant.critRate + 0.25 + holyCrit + perks.mythicCritRateBonus);
            const critMult = 1.75 + perks.critDamageBonus + (playerCombatant.critDamageBonus || 0);
            const rawHitDmg = Math.floor(baseDmg * (isCrit ? critMult : 1.0));
            const hitDmg = applyDamageToEnemy(rawHitDmg, weapon.element, isCrit, weapon.category, true);

            const isWeak = elemMult > 1.2;
            const isResist = elemMult < 0.9;
            const popupType = isWeak ? 'weakness' : isResist ? 'resist' : isCrit ? 'crit' : 'damage';

            addPopup(hitDmg, popupType, 20 + (Math.random() - 0.5) * 5, 50 + (Math.random() - 0.5) * 5, weapon.element);
            executeAttackFeedback(weapon, 20, 50, elemMult, isCrit, true, false);

            const threatMod = isTankJobRole(playerCombatant.job) ? 2.5 : 1.0;
            playerCombatant.threat += hitDmg * threatMod;
          }, i * 120);
        }

        battle.combatLogs.push(`[ULTIMATE] ${playerCombatant.name} unleashed [${weapon.ultimateSkillName}]!`);
      }

      return;
    }

    // Active Skill
    if (currentCd <= 0) {
      const effCd = Math.max(1.0, weapon.cooldownSec - perks.cooldownReductionSec);
      playerCombatant.cooldowns[weaponId] = effCd;
      const effEtherGain = Math.round(weapon.etherGain * (1 + perks.mythicEtherGainBonus));
      playerCombatant.ether[weaponId] = Math.min(100, currentEther + effEtherGain);
      triggerAttackerAnim(playerCombatant.id, 380);

      if (weapon.effectType === 'HEAL') {
        soundManager.playHeal();
        setHolyAuraTimer(8.0); // Holy Cross buff
        const healPowerMult = 1 + (playerCombatant.healPowerBonus || 0);
        const healAmt = Math.floor(playerCombatant.maxHp * weapon.activeMultiplier * healPowerMult);

        // Prioritize targeted ally (local AI or remote Co-op teammate)
        const targeted = battle.participants.find(p => p.id === selectedAllyId && !p.isDead);
        const targetedCoop = !targeted ? displayParticipants.find(p => p.id === selectedAllyId && p.isCoop) : null;
        if (targeted) {
          const bonusHeal = Math.floor(healAmt * 1.5);
          targeted.hp = Math.min(targeted.maxHp, targeted.hp + bonusHeal);
          const c = getHunterCoords(targeted.id);
          addPopup(bonusHeal, 'heal', c.x - 2, c.y - 8, 'LIGHT');
        } else if (targetedCoop) {
          const bonusHeal = Math.floor(healAmt * 1.5);
          const c = getHunterCoords(targetedCoop.id);
          addPopup(bonusHeal, 'heal', c.x - 2, c.y - 8, 'LIGHT');
        }

        battle.participants.forEach(p => {
          if (!p.isDead && p.id !== selectedAllyId) {
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            const c = getHunterCoords(p.id);
            addPopup(healAmt, 'heal', c.x - 2, c.y - 8, 'LIGHT');
          }
        });
        displayParticipants.forEach(dp => {
          if (dp.isCoop && dp.id !== selectedAllyId) {
            const c = getHunterCoords(dp.id);
            addPopup(healAmt, 'heal', c.x - 2, c.y - 8, 'LIGHT');
          }
        });
        battle.combatLogs.push(`[HOLY CROSS] ✨ Divine radiance empowers the party (+25% Crit Rate for 8s)!`);
        battle.combatLogs.push(`[HEAL] ${playerCombatant.name} used ${weapon.activeSkillName} (+${healAmt} HP)`);
        gameActions.syncPlayerHp(playerCombatant.hp);
        if (!battle.isDungeon) broadcastBattleHeal(store.currentRealmId, battle.enemyId, healAmt, playerCombatant.name);
      } else if (weapon.effectType === 'BUFF_DEF') {
        soundManager.playShield();
        playerCombatant.buffs.push({
          id: `buff-${Date.now()}`,
          name: weapon.activeSkillName,
          type: 'DEF',
          value: 0.30,
          durationSec: 8,
          remainingSec: 8
        });
        const pCoords = getHunterCoords(playerCombatant.id);
        addPopup('DEF +30%', 'buff', pCoords.x - 2, pCoords.y - 8, 'LIGHT');
        battle.combatLogs.push(`[SHIELD] ${playerCombatant.name} activated ${weapon.activeSkillName}!`);
      } else {
        // Damage Active
        const elemMult = getElementalMultiplier(weapon.element, battle.enemy.element, playerCombatant.job);
        const holyCrit = holyAuraTimer > 0 ? 0.25 : 0;
        const isCrit = Math.random() < (playerCombatant.critRate + holyCrit + perks.mythicCritRateBonus);
        const critMult = 1.5 + perks.critDamageBonus + (playerCombatant.critDamageBonus || 0);
        const comboBonus = 1.0 + Math.min(0.30, comboCount * 0.01);
        const staggerBonus = isBossStaggered ? 2.0 : 1.0;
        const rawDmg = Math.max(10, Math.floor((playerCombatant.atk + playerCombatant.matk * 0.7) * weapon.activeMultiplier * elemMult * comboBonus * staggerBonus * (1 + perks.mythicDamageBonus) * (isCrit ? critMult : 1.0)));

        const dmg = applyDamageToEnemy(rawDmg, weapon.element, isCrit, weapon.category, true);
        const threatMod = isTankJobRole(playerCombatant.job) ? 2.5 : 1.0;
        playerCombatant.threat += dmg * threatMod;

        const isWeak = elemMult > 1.2;
        const isResist = elemMult < 0.9;
        const popupType = isWeak ? 'weakness' : isResist ? 'resist' : isCrit ? 'crit' : 'damage';

        addPopup(dmg, popupType, 20 + (Math.random() - 0.5) * 4, 50 + (Math.random() - 0.5) * 4, weapon.element);
        executeAttackFeedback(weapon, 20, 50, elemMult, isCrit, false);

        battle.combatLogs.push(`[ATTACK] ${playerCombatant.name} used ${weapon.activeSkillName} (${dmg} DMG)`);

        // Refinement Milestone Perk +10: Awakened Double-Strike / Mythic Overdrive
        if (perks.awakenedDoubleStrike && Math.random() < perks.echoChance) {
          setTimeout(() => {
            if (!isMountedRef.current || !battle.active || battleResultRef.current || battle.enemy.hp <= 0) return;
            const echoDmg = Math.floor(dmg * perks.echoDamageScale);
            applyDamageToEnemy(echoDmg, weapon.element, true, weapon.category);
            if (perks.mythicOverdrive) {
              const etherGain = perks.echoEtherRefund || 12;
              playerCombatant.ether[weaponId] = Math.min(100, (playerCombatant.ether[weaponId] || 0) + etherGain);
              addPopup(`✦ OVERDRIVE: ${echoDmg}`, 'crit', 20, 46, weapon.element);
              battle.combatLogs.push(`[MYTHIC OVERDRIVE] 👑 ${weapon.name} unleashed a Full Echo Strike & refunded +${etherGain} Ether!`);
            } else {
              addPopup(`⚡ ECHO: ${echoDmg}`, 'crit', 20, 46, weapon.element);
              battle.combatLogs.push(`[AWAKENED] ⚡ ${weapon.name} triggered an Awakened Double-Strike!`);
            }
          }, 180);
        }
      }
    }
  }, [battle, battleResult, comboCount, isBossStaggered, getHunterCoords, addPopup, executeAttackFeedback, triggerAttackerAnim, checkEnemyDefeated, applyDamageToEnemy, selectedAllyId, holyAuraTimer, store.player.weaponUpgrades]);

  // Desktop Battle Keyboard Controls: 1-5 for Weapon Skills, Space for Guard/Parry
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') return;

      if (['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        const slotIdx = parseInt(e.key, 10) - 1;
        const equippedIds = store.player.equippedWeaponIds || [];
        const weaponId = equippedIds[slotIdx];
        if (weaponId) {
          triggerSkill(weaponId);
        } else if (slotIdx === 0) {
          triggerSkill('__unarmed__');
        }
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        executeReactionCounter();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerSkill, executeReactionCounter, store.player.equippedWeaponIds]);

  // Main Combat Loop Tick (Runs every 100ms)
  useEffect(() => {
    if (!battle || !battle.active || battleResult) return;

    const interval = setInterval(() => {
      const dt = 0.1; // 100ms

      // Tick Reaction Guard cooldown & Holy Cross Aura
      setGuardCooldown(prev => Math.max(0, prev - dt));
      setHolyAuraTimer(prev => Math.max(0, prev - dt));

      // Tick Elemental Affliction duration
      setElementalAffliction(prev => {
        if (!prev) return null;
        const remaining = prev.durationSec - dt;
        return remaining > 0 ? { ...prev, durationSec: remaining } : null;
      });

      // Tick Conflagration burn ticks on enemy
      burnTimerRef.current += dt;
      if (burnTimerRef.current >= 1.0 && activeBurnTicks > 0) {
        burnTimerRef.current = 0;
        setActiveBurnTicks(prev => prev - 1);
        const burnDmg = Math.max(25, Math.floor(battle.enemy.maxHp * 0.012));
        applyDamageToEnemy(burnDmg, 'FIRE', false);
        addPopup(burnDmg, 'damage', 19, 36, 'FIRE');
      }

      // Check Boss Stagger Break Phase trigger (<50% HP)
      if (battle.enemy.isBoss && !breakPhaseTriggeredRef.current && battle.enemy.hp <= battle.enemy.maxHp * 0.5) {
        breakPhaseTriggeredRef.current = true;
        soundManager.playBossRoar();
        breakPhaseActiveRef.current = true;
        setBreakPhaseActive(true);
        breakTimeRemainingRef.current = 5.0;
        setBreakTimeRemaining(5.0);
        const req = Math.max(3000, Math.floor(battle.enemy.maxHp * 0.22));
        breakDamageRequiredRef.current = req;
        setBreakDamageRequired(req);
        breakDamageAccumulatedRef.current = 0;
        setBreakDamageAccumulated(0);
        battle.combatLogs.push(`[PHASE 2 BREAK] ⚠️ ${battle.enemy.name} channels [Cataclysmic Rupture]! Deal ${req.toLocaleString()} DMG within 5s to STAGGER!`);
      }

      // Tick Break Phase countdown (Safely managed via ref + clean state sync)
      if (breakPhaseActiveRef.current) {
        const nextTime = Math.max(0, breakTimeRemainingRef.current - dt);
        breakTimeRemainingRef.current = nextTime;
        setBreakTimeRemaining(nextTime);

        if (nextTime <= 0) {
          // Break phase expired: boss detonates Cataclysmic Rupture!
          breakPhaseActiveRef.current = false;
          setBreakPhaseActive(false);
          hasEnragedRef.current = true;
          soundManager.playHeavyBlow(battle.enemy.element || 'FIRE');
          (battle.participants || []).forEach(p => {
            if (p && !p.isDead) {
              const nukeDmg = Math.max(1, Math.floor((p.hp || 1) * 0.45));
              p.hp = Math.max(1, p.hp - nukeDmg);
              const c = getHunterCoords(p.id);
              addPopup(nukeDmg, 'damage', c.x - 2, c.y - 8, battle.enemy.element || 'FIRE');
            }
          });
          battle.combatLogs.push(`[BREAK FAILED] 💥 ${battle.enemy.name} detonates [Cataclysmic Rupture] dealing 45% HP damage! Berserk Enrage unleashed!`);
        }
      }

      // 1. Tick Drop-In mechanism for AI Allies (disabled in True Solo Dungeons and starter tutorial fight)
      const isStarterTutorial =
        !battle.isBoss && !gameActions.getState().player.noviceGuide?.completedSteps?.includes(3);
      dropInTimerRef.current += dt;
      if (!battle.isTrueSolo && !isStarterTutorial && dropInTimerRef.current >= 4.5 && (battle.participants || []).length < 5) {
        dropInTimerRef.current = 0;
        const freeAI = (aiHuntersRef.current || []).find(h => h && h.state !== 'IN_BATTLE');
        if (freeAI) {
          gameActions.aiJoinBattle(freeAI.id, battle.id);
          soundManager.playDropIn();
        }
      }

      // 2. Tick Player & AI Combatants
      (battle.participants || []).forEach(hunter => {
        if (!hunter || hunter.isDead) return;

        // Ensure collections are initialized
        if (!hunter.buffs) hunter.buffs = [];
        if (!hunter.cooldowns) hunter.cooldowns = {};
        if (!hunter.ether) hunter.ether = {};
        if (!hunter.equippedWeapons) hunter.equippedWeapons = [];

        // Tick buffs
        hunter.buffs.forEach(b => {
          b.remainingSec -= dt;
        });
        hunter.buffs = hunter.buffs.filter(b => b.remainingSec > 0);

        // Tick cooldowns
        Object.keys(hunter.cooldowns).forEach(wId => {
          if (hunter.cooldowns[wId] > 0) {
            hunter.cooldowns[wId] = Math.max(0, hunter.cooldowns[wId] - dt);
          }
        });

        // Tick Auto-Attack (scales with refinement Haste perk, falls back cleanly to Unarmed Strike)
        const mainWeapon = hunter.equippedWeapons[0] || getUnarmedFallbackWeapon(hunter.job);
        const upg = hunter.isPlayer && mainWeapon.id !== '__unarmed__' ? (store.player.weaponUpgrades[mainWeapon.id] || 0) : 0;
        const perks = getWeaponRefinementPerks(upg, mainWeapon.isMythic);
        const attackInterval = 2.0 * (1 - perks.hasteBonus);

        hunter.autoAttackTimer += dt;
        if (hunter.autoAttackTimer >= attackInterval) {
          hunter.autoAttackTimer = 0;
          const elemMult = getElementalMultiplier(mainWeapon.element, battle.enemy.element || 'FIRE', hunter.job);
          const comboBonus = 1.0 + Math.min(0.30, comboCountRef.current * 0.01);
          const staggerBonus = isBossStaggeredRef.current ? 2.0 : 1.0;

          // Shadowblade hits twice per passive
          const hits = hunter.job === 'SHADOWBLADE' ? 2 : 1;
          const baseStat = computeBasicAttackPower(hunter, mainWeapon);
          for (let h = 0; h < hits; h++) {
            const holyCrit = holyAuraTimer > 0 ? 0.25 : 0;
            const isCrit = Math.random() < ((hunter.critRate || 0.05) + holyCrit + perks.mythicCritRateBonus);
            const critMult = 1.5 + perks.critDamageBonus + (hunter.critDamageBonus || 0);
            const rawDmg = Math.max(5, Math.floor(baseStat * elemMult * comboBonus * staggerBonus * (1 + perks.mythicDamageBonus) * (isCrit ? critMult : 1.0)));
            const dmg = applyDamageToEnemy(rawDmg, mainWeapon.element, isCrit, mainWeapon.category, hunter.isPlayer);

            const threatMod = isTankJobRole(hunter.job) ? 2.5 : 1.0;
            hunter.threat = (hunter.threat || 0) + (dmg * threatMod);

            const isWeak = elemMult > 1.2;
            const isResist = elemMult < 0.9;
            const popupType = isWeak ? 'weakness' : isResist ? 'resist' : isCrit ? 'crit' : 'damage';

            addPopup(dmg, popupType, 20 + (Math.random() - 0.5) * 4, 50 + (Math.random() - 0.5) * 4, mainWeapon.element);
            executeAttackFeedback(mainWeapon, 20, 50, elemMult, isCrit, false, hunter.isPlayer);
          }

          triggerAttackerAnim(hunter.id, 380);

          if (battle.enemy.hp <= 0 && !battleResult) {
            checkEnemyDefeated();
            return;
          }
        }

        // Auto-Battle for Player OR Autonomous behavior for AI
        if ((hunter.isPlayer && autoBattleRef.current) || (!hunter.isPlayer)) {
          (hunter.equippedWeapons || []).forEach(w => {
            if (!w) return;
            const eth = hunter.ether[w.id] || 0;
            const cd = hunter.cooldowns[w.id] || 0;

            if (eth >= 100) {
              if (hunter.isPlayer) {
                triggerSkill(w.id);
              } else {
                // AI casts Ultimate
                hunter.ether[w.id] = 0;
                if (w.effectType === 'HEAL') {
                  soundManager.playHeal();
                  const healAmt = Math.floor((hunter.maxHp || 1000) * (w.ultimateMultiplier || 0.4));
                  (battle.participants || []).forEach(p => {
                    if (p && !p.isDead) {
                      p.hp = Math.min(p.maxHp, Math.round(p.hp + healAmt));
                      if (p.isPlayer) gameActions.syncPlayerHp(p.hp);
                      const c = getHunterCoords(p.id);
                      addPopup(healAmt, 'heal', c.x - 2, c.y - 8, 'LIGHT');
                    }
                  });
                  battle.combatLogs.push(`[HEAL] Ally ${hunter.name} cast ULTIMATE ${w.ultimateSkillName}!`);
                } else {
                  const elemMult = getElementalMultiplier(w.element, battle.enemy.element || 'FIRE', hunter.job);
                  const rawDmg = Math.floor(((hunter.atk || 50) + (hunter.matk || 50)) * (w.ultimateMultiplier || 2.0) * elemMult * (isBossStaggeredRef.current ? 2.0 : 1.0));
                  const dmg = applyDamageToEnemy(rawDmg, w.element, true, w.category);
                  hunter.threat = (hunter.threat || 0) + dmg;
                  addPopup(dmg, 'crit', 20, 50, w.element);
                  executeAttackFeedback(w, 20, 50, elemMult, true, true, false);
                  triggerAttackerAnim(hunter.id, 420);
                  battle.combatLogs.push(`[ULTIMATE] Ally ${hunter.name} cast ULTIMATE ${w.ultimateSkillName} (${dmg} DMG)!`);
                }
              }
            } else if (cd <= 0 && Math.random() < 0.25) {
              if (hunter.isPlayer) {
                triggerSkill(w.id);
              } else {
                // AI casts active skill
                hunter.cooldowns[w.id] = w.cooldownSec || 6;
                hunter.ether[w.id] = Math.min(100, eth + (w.etherGain || 15));
                const elemMult = getElementalMultiplier(w.element, battle.enemy.element || 'FIRE', hunter.job);
                const rawDmg = Math.floor((hunter.atk || 50) * (w.activeMultiplier || 1.4) * elemMult * (isBossStaggeredRef.current ? 2.0 : 1.0));
                const dmg = applyDamageToEnemy(rawDmg, w.element, false, w.category);
                hunter.threat = (hunter.threat || 0) + (dmg * (isTankJobRole(hunter.job) ? 2.5 : 1.0));
                addPopup(dmg, elemMult > 1.2 ? 'weakness' : 'damage', 20, 50, w.element);
                executeAttackFeedback(w, 20, 50, elemMult, false, false, false);
                triggerAttackerAnim(hunter.id, 380);
              }
            }
          });
        }
      });

      // 3. Tick Enemy Attack & Telegraphing Cast Bar
      const enemy = battle.enemy;
      const tmpl = ENEMY_TEMPLATES[enemy.templateId] || ENEMY_TEMPLATES['moss-slime'];

      const playerLvl = store.player.jobs[store.player.currentJob]?.level || 1;
      const bLvl = battle.enemy.level ?? battle.enemyLevel ?? (battle.isBoss ? (getRealmById(store.currentRealmId)?.recommendedLevel ?? 5) : 5);
      const isHardTarget = Boolean(battle.isBoss || battle.enemy.isBoss || battle.isCornerGuardian || battle.isElite);
      const gapMods = computeLevelGapModifiers(playerLvl, bLvl, isHardTarget);
      const isLethalBoss = gapMods.isUnderLeveled;
      const bossDmgAmp = gapMods.incomingDmgAmp;

      // If currently casting a telegraphed skill
      if (enemy.currentCast) {
        enemy.currentCast.elapsedSec += dt;
        if (enemy.currentCast.elapsedSec >= enemy.currentCast.totalSec) {
          // Cast finished! Execute heavy skill attack!
          const skill = enemy.currentCast;
          enemy.currentCast = undefined;

          const aliveHunters = (battle.participants || []).filter(p => p && !p.isDead);
          if (aliveHunters.length === 0) {
            setBattleResult('DEFEAT');
            return;
          }

          if (skill.isAoE) {
            aliveHunters.forEach(h => {
              let dmgRed = isTankJobRole(h.job) ? 0.20 : 0.0;
              const defBuff = (h.buffs || []).find(b => b.type === 'DEF');
              if (defBuff) dmgRed += defBuff.value;
              const statMit = computeDefMitigation(h.mdef || 0);

              let incomingDmg = Math.max(
                10,
                Math.floor((enemy.matk || 50) * (skill.multiplier || 1.5) * (1 - statMit) * Math.max(0.15, 1 - dmgRed))
              );
              if (h.isPlayer && isLethalBoss) {
                incomingDmg = Math.floor(incomingDmg * bossDmgAmp);
              }

              // Perfect Guard / Evade Reaction mitigation (heavy under-leveled boss hits partially pierce Guard)
              if (h.isPlayer && isPlayerGuardedRef.current) {
                const blockedPct = Math.round(gapMods.guardBlockRatio * 100);
                incomingDmg = Math.max(1, Math.floor(incomingDmg * (1 - gapMods.guardBlockRatio)));
                const c = getHunterCoords(h.id);
                addPopup(`GUARDED! -${blockedPct}%`, 'shield', c.x - 2, c.y - 12, 'LIGHT');
              } else if (h.isPlayer && isLethalBoss && Math.random() < 0.40) {
                const c = getHunterCoords(h.id);
                addPopup('CRUSHING BLOW! 💀', 'crit', c.x, c.y - 14, 'DARK');
              }

              h.hp = Math.max(0, Math.round(h.hp - incomingDmg));
              if (h.hp <= 0) h.isDead = true;
              if (h.isPlayer) gameActions.syncPlayerHp(h.hp);

              executeBossAttackOnHunter(h, incomingDmg, enemy.element || 'FIRE', true, true);
            });
            soundManager.playHeavyBlow(enemy.element || 'FIRE');
            battle.combatLogs.push(`[AOE] ${enemy.name} unleashed [${skill.skillName || 'Cataclysm'}] AoE on all hunters!`);
          } else {
            const target = [...aliveHunters].sort((a, b) => (b.threat || 0) - (a.threat || 0))[0];
            if (target) {
              let dmgRed = isTankJobRole(target.job) ? 0.20 : 0.0;
              const defBuff = (target.buffs || []).find(b => b.type === 'DEF');
              if (defBuff) dmgRed += defBuff.value;
              const statMit = computeDefMitigation(target.def || 0);

              let incomingDmg = Math.max(
                10,
                Math.floor((enemy.atk || 50) * (skill.multiplier || 1.5) * (1 - statMit) * Math.max(0.15, 1 - dmgRed))
              );
              if (target.isPlayer && isLethalBoss) {
                incomingDmg = Math.floor(incomingDmg * bossDmgAmp);
              }

              // Perfect Guard / Evade Reaction mitigation (heavy under-leveled boss hits partially pierce Guard)
              if (target.isPlayer && isPlayerGuardedRef.current) {
                const blockedPct = Math.round(gapMods.guardBlockRatio * 100);
                incomingDmg = Math.max(1, Math.floor(incomingDmg * (1 - gapMods.guardBlockRatio)));
                const c = getHunterCoords(target.id);
                addPopup(`GUARDED! -${blockedPct}%`, 'guard', c.x, c.y - 8, 'LIGHT');
              } else if (target.isPlayer && isLethalBoss && Math.random() < 0.40) {
                const c = getHunterCoords(target.id);
                addPopup('CRUSHING BLOW! 💀', 'crit', c.x, c.y - 14, 'DARK');
              }

              target.hp = Math.max(0, Math.round(target.hp - incomingDmg));
              if (target.hp <= 0) target.isDead = true;
              if (target.isPlayer) gameActions.syncPlayerHp(target.hp);

              soundManager.playHeavyBlow(enemy.element || 'FIRE');
              executeBossAttackOnHunter(target, incomingDmg, enemy.element || 'FIRE', false, true);
              battle.combatLogs.push(`[HEAVY] ${enemy.name} slammed [${target.name}] with ${skill.skillName || 'Heavy Strike'}!`);
            }
          }

          if (battle.participants.every(p => p.isDead)) {
            setBattleResult('DEFEAT');
          }
        }
      } else {
        // Tick regular enemy attack
        enemy.attackTimer += dt;
        const intervalModifier = hasEnragedRef.current ? 0.75 : 1.0;
        if (enemy.attackTimer >= (tmpl.attackInterval || 2.5) * intervalModifier) {
          enemy.attackTimer = 0;

          // Check if boss starts casting a telegraphed skill
          if (tmpl.skills && tmpl.skills.length > 0 && Math.random() < 0.4) {
            const skill = tmpl.skills[Math.floor(Math.random() * tmpl.skills.length)];
            soundManager.playTelegraphWarning();
            enemy.currentCast = {
              skillName: skill.name,
              totalSec: skill.castTime || 2.0,
              elapsedSec: 0,
              isAoE: Boolean(skill.isAoE),
              multiplier: skill.multiplier || 1.5
            };
            battle.combatLogs.push(`[WARNING] ${enemy.name} is preparing [${skill.name}]! (${skill.castTime || 2}s cast)`);
          } else {
            const aliveHunters = (battle.participants || []).filter(p => p && !p.isDead);
            if (aliveHunters.length === 0) {
              soundManager.playDefeat();
              setBattleResult('DEFEAT');
              return;
            }

            const target = [...aliveHunters].sort((a, b) => (b.threat || 0) - (a.threat || 0))[0];
            if (target) {
              let dmgRed = isTankJobRole(target.job) ? 0.20 : 0.0;
              const defBuff = (target.buffs || []).find(b => b.type === 'DEF');
              if (defBuff) dmgRed += defBuff.value;
              const statMit = computeDefMitigation(target.def || 0);
              let dmg = Math.max(
                5,
                Math.floor((enemy.atk || 50) * (1 - statMit) * Math.max(0.15, 1 - dmgRed))
              );
              if (target.isPlayer && isLethalBoss) {
                dmg = Math.floor(dmg * bossDmgAmp);
              }
              target.hp = Math.max(0, Math.round(target.hp - dmg));
              if (target.hp <= 0) target.isDead = true;
              if (target.isPlayer) gameActions.syncPlayerHp(target.hp);

              soundManager.playSlash(enemy.element || 'FIRE');
              executeBossAttackOnHunter(target, dmg, enemy.element || 'FIRE', false, false);
              battle.combatLogs.push(`${enemy.name} attacked ${target.name} for ${dmg} DMG`);

              if (battle.participants.every(p => p.isDead)) {
                soundManager.playDefeat();
                setBattleResult('DEFEAT');
              }
            }
          }
        }
      }

      // Cap combat log growth during multi-ally fights
      if (battle.combatLogs && battle.combatLogs.length > 80) {
        battle.combatLogs.splice(0, battle.combatLogs.length - 80);
      }

      // Sync live player battle HP with TopHud bar every combat tick
      const playerPart = (battle.participants || []).find(p => p && p.isPlayer);
      if (playerPart) {
        gameActions.syncPlayerHp(playerPart.hp);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [battle?.id, battle?.active, battleResult, triggerSkill, addPopup, executeAttackFeedback, triggerAttackerAnim, executeBossAttackOnHunter, getHunterCoords, checkEnemyDefeated]);

  // Listen for live P2P / Multi-Tab Co-op teammate hits, heals & emotes
  useEffect(() => {
    if (!battle || !battle.active || battleResult || battle.isDungeon) return;
    const unsubHits = subscribeCoopHits(ev => {
      if (ev.realmId !== store.currentRealmId || ev.enemyId !== battle.enemyId || battle.enemy.hp <= 0) return;
      battle.enemy.hp = Math.max(0, battle.enemy.hp - ev.damage);
      triggerAttackerAnim(`coop-${ev.peerId}`, 380);
      addPopup(`[CO-OP] ${ev.damage}`, ev.isCrit ? 'crit' : 'damage', 20 + (Math.random() - 0.5) * 4, 46, 'LIGHT');
      battle.combatLogs.push(`[CO-OP] 🤝 ${ev.playerName} struck ${battle.enemy.name} for ${ev.damage} DMG!`);
      if (battle.enemy.hp <= 0) {
        checkEnemyDefeated();
      }
    });
    const unsubHeals = subscribeCoopHeals(ev => {
      if (ev.realmId !== store.currentRealmId || ev.enemyId !== battle.enemyId) return;
      const p = battle.participants.find(part => part.isPlayer);
      if (p && !p.isDead) {
        p.hp = Math.min(p.maxHp, p.hp + ev.amount);
        gameActions.syncPlayerHp(p.hp);
        const c = getHunterCoords(p.id);
        addPopup(ev.amount, 'heal', c.x - 2, c.y - 8, 'LIGHT');
        battle.combatLogs.push(`[CO-OP HEAL] ✨ ${ev.healerName} healed you (+${ev.amount} HP)!`);
      }
    });
    const unsubEmotes = subscribeCoopEmotes(ev => {
      if (ev.realmId !== store.currentRealmId) return;
      battle.combatLogs.push(`[CO-OP ${ev.playerName}]: ${ev.text}`);
    });
    return () => {
      unsubHits();
      unsubHeals();
      unsubEmotes();
    };
  }, [battle, battleResult, store.currentRealmId, addPopup, checkEnemyDefeated, getHunterCoords]);

  if (!battle) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-950 text-slate-400">
        Battle concluded.
      </div>
    );
  }

  const playerCombatant = (battle.participants || []).find(p => p && p.isPlayer);
  const tmpl = ENEMY_TEMPLATES[battle.enemy.templateId] || ENEMY_TEMPLATES[battle.enemyId] || ENEMY_TEMPLATES['moss-slime'] || { name: battle.enemy.name, expReward: 100, goldReward: 100, shardReward: 10 };
  const enemyMaxHp = Math.max(1, battle.enemy.maxHp || 1000);
  const enemyHpPercent = Math.max(0, Math.min(100, ((battle.enemy.hp || 0) / enemyMaxHp) * 100));
  const bossWeakness = getWeaknessElement(battle.enemy.element || 'FIRE');
  const isCastingSkill = !!ultimateCutIn;

  const dungeonDef = battle.isDungeon && battle.dungeonId ? DUNGEONS.find(d => d.id === battle.dungeonId) : undefined;
  const encLevel = battle.enemy.level ?? battle.enemyLevel ?? dungeonDef?.recommendedLevel ?? getRealmById(store.currentRealmId)?.recommendedLevel ?? 5;
  const coopAllyCount = battle.isDungeon
    ? 0
    : displayParticipants.filter(dp => dp.isCoop).length;
  const victoryRewards = calculateBattleRewards({
    enemyLevel: encLevel,
    baseTemplateExp: tmpl?.expReward,
    baseTemplateGold: tmpl?.goldReward,
    baseTemplateShards: tmpl?.shardReward,
    isBoss: Boolean(tmpl?.isBoss || battle.isBoss),
    isElite: Boolean(battle.isElite),
    isCornerGuardian: Boolean(battle.isCornerGuardian),
    isDungeon: Boolean(battle.isDungeon),
    dungeonRewardExp: dungeonDef?.rewardExp,
    dungeonRewardGold: dungeonDef?.rewardGold,
    dungeonRewardShards: dungeonDef?.rewardShards,
    isTrueSolo: Boolean(battle.isTrueSolo),
    coopAllyCount,
  });

  return (
    <div className="flex-1 w-full h-full flex flex-col justify-between bg-slate-950 relative overflow-hidden select-none">
      
      {/* ======================================================== */}
      {/* 2.5D PARALLAX BATTLEFIELD */}
      {/* ======================================================== */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        
        {/* LAYER 0: AUTHENTIC HIGH-RES BATTLEGROUND (Final Fantasy Brave Exvius) */}
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={battle.background || getBattlegroundForCombat(store.currentRealmId, battle.isBoss, battle.enemyElement)}
            alt={battle.enemyName}
            className="w-full h-full object-cover object-center transform scale-105 transition-transform duration-1000 ease-out"
            style={{
              filter: 'brightness(0.82) contrast(1.1) saturate(1.15)',
              imageRendering: 'auto'
            }}
          />
          {/* Subtle Dynamic Ambient Lighting Gradient */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/80" />
          {battle.isBoss && (
            <div className="absolute inset-0 bg-radial-vignette opacity-60 mix-blend-multiply" />
          )}
        </div>

        {/* LAYER 2: AUTHENTIC PMD WEATHER OVERLAY */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <PmdWeatherOverlay
            weatherEffect={getBigMapForRealm(store.currentRealmId).weatherEffect}
            width={640}
            height={480}
            variant="battle"
          />
        </div>

        {/* LAYER 3: 2.5D PIXEL-MATCHED ARENA GROUND STAGE */}
        <div className="absolute bottom-0 w-full h-[42%] overflow-hidden pointer-events-none">
          {/* Subtle 16-bit native Tiles/ ground texture strip harmonizing combat floor with current map */}
          {arenaGroundTileUrl && (
            <div
              className="absolute inset-x-0 bottom-0 h-full opacity-25"
              style={{
                backgroundImage: `url(${arenaGroundTileUrl})`,
                backgroundSize: '24px 24px',
                imageRendering: 'pixelated',
                maskImage: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 90%)',
                WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 90%)',
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent">
            <div
              className="absolute left-1/2 bottom-8 w-[380px] h-[130px] rounded-[50%] border border-amber-400/30 transform -translate-x-1/2 pointer-events-none animate-pulse"
              style={{
                boxShadow: '0 0 35px rgba(245, 158, 11, 0.25), inset 0 0 25px rgba(245, 158, 11, 0.15)'
              }}
            >
              <div className="absolute inset-2 rounded-[50%] border border-amber-300/20 border-dashed" />
            </div>
            <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />
          </div>
        </div>

        {/* LAYER 4: COMBAT FOCUS DIMMER VIGNETTE (SamkinAttackBackgroundAnim_back) */}
        <div
          className={`absolute inset-0 transition-opacity duration-300 pointer-events-none ${
            isCastingSkill ? 'opacity-70 bg-black/75' : 'opacity-0'
          }`}
          style={{
            backgroundImage: 'radial-gradient(circle at 50% 50%, transparent 20%, rgba(0,0,0,0.92) 85%)'
          }}
        />

        {/* SIDE LACQUER BORDER FRAMING (bg_side inspired - frames wide desktop displays) */}
        <div className="hidden sm:block absolute left-0 top-0 bottom-0 w-3 bg-gradient-to-r from-amber-600/30 via-amber-400/20 to-transparent border-r border-amber-500/30" />
        <div className="hidden sm:block absolute right-0 top-0 bottom-0 w-3 bg-gradient-to-l from-amber-600/30 via-amber-400/20 to-transparent border-l border-amber-500/30" />
      </div>

      {/* Floating Damage & Healing Popups */}
      <DamagePopup
        popups={popups}
        damageTextMode={store.player.settings?.damageTextMode}
      />

      {/* Cinematic Anime Ultimate Cut-In Banner */}
      {ultimateCutIn && (
        <div className="absolute inset-x-0 top-16 z-40 pointer-events-none flex flex-col items-center animate-fadeIn">
          <div className="w-full bg-gradient-to-r from-transparent via-slate-950/95 to-transparent py-2.5 px-4 border-y-2 border-amber-400/80 shadow-[0_0_35px_rgba(245,158,11,0.7)] flex flex-col items-center text-center backdrop-blur-sm">
            <span className="text-[9px] font-black uppercase tracking-widest text-amber-300 animate-pulse flex items-center space-x-1">
              <Zap className="w-3 h-3 text-amber-400" />
              <span>{ANIME_ELEMENTS[ultimateCutIn.element]?.breathingStyle || 'ELEMENTAL TECHNIQUE'} - {ultimateCutIn.element}</span>
              <Zap className="w-3 h-3 text-amber-400" />
            </span>
            <h2 className="text-base font-black text-white tracking-wider drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {ultimateCutIn.skillName}
            </h2>
            <span className="text-[8px] font-bold text-slate-300">
              {ultimateCutIn.weaponName}
            </span>
          </div>
        </div>
      )}

      {/* Header: Single-Row Battle Title + Party Counter & Guide (Clean Solid Dark Pill) */}
      <div className="relative z-20 px-3 pt-2 flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center space-x-1.5 bg-slate-950/95 border border-slate-700/80 px-2.5 py-0.5 rounded-full shadow-md max-w-[calc(100%-82px)]">
          <span className={`shrink-0 text-[10px] font-bold px-1.5 rounded ${getElementBgClass(battle.enemy.element)}`}>
            {battle.enemy.element}
          </span>
          <span className="text-xs font-bold text-slate-100 truncate">{battle.enemy.name}</span>
          {battle.isDungeon ? (
            <span className="shrink-0 whitespace-nowrap text-[9px] font-black uppercase text-purple-300 bg-slate-950/95 border border-purple-500/60 px-1.5 rounded">
              WAVE {battle.currentWave}/{battle.totalWaves}
            </span>
          ) : battle.isBoss ? (
            <span className="shrink-0 whitespace-nowrap text-[9px] font-black uppercase text-amber-300 bg-slate-950/95 border border-amber-500/60 px-1.5 rounded flex items-center space-x-0.5">
              <Flame className="w-2.5 h-2.5 text-amber-400" />
              <span>BOSS</span>
            </span>
          ) : null}
        </div>

        {/* Right: Hunter Party Counter & Quick Tactics Button */}
        <div className="shrink-0 flex items-center space-x-1.5">
          <div className="flex items-center space-x-1 bg-slate-950/95 border border-blue-500/40 px-2 py-0.5 rounded-full shadow">
            <UserPlus className="w-3 h-3 text-cyan-400" />
            <span className="text-[10px] font-bold text-cyan-300">
              {displayParticipants.length}/5
            </span>
          </div>

          <button
            onClick={() => {
              soundManager.playClick();
              setShowTacticsSheet(true);
            }}
            title="Combat Quick Guide"
            className="p-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:text-amber-100 hover:bg-amber-500/30 transition-all active:scale-95 shadow-sm"
          >
            <HelpCircle className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Quick In-Battle Tactics Cheat Sheet Modal */}
      {showTacticsSheet && (
        <div className="absolute inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 animate-fadeIn">
          <div className="w-full max-w-[340px] bg-slate-900 border-2 border-amber-500/80 rounded-2xl p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-black text-amber-300 uppercase flex items-center gap-1.5">
                <span>⚔️ Combat Tactics Guide</span>
              </span>
              <button
                onClick={() => {
                  soundManager.playClick();
                  setShowTacticsSheet(false);
                }}
                className="p-1 rounded-full text-slate-400 hover:text-white bg-slate-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2 text-[10px] text-slate-300">
              <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800">
                <strong className="text-amber-300 block mb-0.5">1. Tap Cards to Attack</strong>
                <span>Auto-strikes occur every 2s. Tap equipped weapon cards to trigger skills on separate cooldowns.</span>
              </div>

              <div className="p-2 rounded-lg bg-slate-950/70 border border-amber-500/30">
                <strong className="text-amber-300 block mb-0.5">2. Exploit Weakness (+50% DMG / 1.5x)</strong>
                <span className="font-mono text-cyan-300 block text-[9px] mb-0.5">Fire &gt; Wind &gt; Earth &gt; Thunder &gt; Water &gt; Fire</span>
                <span>Current Enemy Weakness: <strong className="text-amber-400 uppercase">{bossWeakness}</strong></span>
              </div>

              <div className="p-2 rounded-lg bg-slate-950/70 border border-cyan-500/30">
                <strong className="text-cyan-300 block mb-0.5">3. Tap [GUARD] to Parry</strong>
                <span>Watch the enemy attack timer! Tap GUARD right before incoming strikes to block damage.</span>
              </div>
            </div>

            <button
              onClick={() => {
                soundManager.playClick();
                setShowTacticsSheet(false);
              }}
              className="w-full py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow transition-all active:scale-95"
            >
              Resume Battle
            </button>
          </div>
        </div>
      )}

      {/* First-Time Battle Tip Banner (Floats over top margin so disappearing never shifts arena) */}
      {showCombatTip && (
        <div className="absolute top-11 inset-x-3 z-30 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-950/95 via-slate-900/95 to-amber-950/95 border border-amber-500/50 shadow-lg flex items-center justify-between animate-fadeIn text-[10px]">
          <div className="flex items-center space-x-1.5 min-w-0 pr-1">
            <span className="text-amber-400 font-bold shrink-0">💡 Quick Tip:</span>
            <span className="text-slate-200 truncate">
              Tap weapon cards below to strike! Match <strong className="text-amber-300">{bossWeakness}</strong> for <strong className="text-emerald-400">+50% DMG (1.5x)</strong>.
            </span>
          </div>
          <button
            onClick={() => {
              soundManager.playClick();
              setShowCombatTip(false);
              try {
                localStorage.setItem('pentavow_combat_tip_dismissed', 'true');
              } catch {}
            }}
            className="p-0.5 text-slate-400 hover:text-white rounded shrink-0"
            title="Dismiss Tip"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Dynamic Combat Floating Combo Counter (Always docked right across mobile and desktop) */}
      {comboCount > 1 && (
        <div
          className={`absolute ${showCombatTip ? 'top-[76px]' : 'top-[40px]'} right-3 z-30 pointer-events-none flex items-center space-x-1 bg-slate-950/95 border border-amber-400/90 px-2 py-0.5 rounded-full shadow-[0_0_10px_rgba(245,158,11,0.45)]`}
        >
          <Zap className="w-3 h-3 text-amber-400" />
          <span className="text-[10px] font-black text-amber-300 font-mono tracking-wider whitespace-nowrap">
            {comboCount} HITS! (+{Math.min(30, Math.floor(comboCount * 1.5))}%)
          </span>
        </div>
      )}

      {/* Mid-Battle Wave Clear Notice */}
      {waveClearNotice && (
        <div className="absolute top-1/4 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-amber-400 text-slate-950 font-black px-4 py-1.5 rounded-xl shadow-2xl z-40 text-xs animate-bounce border-2 border-white">
          {waveClearNotice}
        </div>
      )}

      {/* Mid-Battle Drop-In Toast Alerts (Docked right to avoid center combo collisions) */}
      {store.dropInNotifications.length > 0 && (
        <div className="absolute top-24 right-3 z-30 pointer-events-none flex flex-col items-end space-y-1 max-w-[280px]">
          {store.dropInNotifications.slice(-1).map((msg, i) => (
            <div
              key={i}
              className="bg-cyan-950/95 border border-cyan-400/80 text-cyan-200 text-[10px] font-bold px-2.5 py-1 rounded-full shadow-[0_0_12px_rgba(6,182,212,0.6)] animate-fadeIn whitespace-normal text-right leading-tight"
            >
              {msg}
            </div>
          ))}
        </div>
      )}

      {/* Side-View JRPG Battle Field */}
      <div className="relative flex-1 w-full flex items-center justify-between px-3 z-10">
        
        {/* Boss / Monster Floating Status (Pinned cleanly at top-left; dynamic bars float below without shifting layout) */}
        <div className="absolute top-1.5 left-3 z-20 w-full max-w-[148px] sm:max-w-[168px] flex flex-col items-center pointer-events-none">
          {/* Boss Name + Percentage */}
          <div className="w-full flex items-center justify-between text-[10px] font-mono text-slate-300 px-0.5 mb-0.5 pointer-events-auto">
            <span className="font-bold truncate text-[11px] text-white drop-shadow">{battle.enemy.name}</span>
            <span className="font-bold text-slate-400">{Math.floor(enemyHpPercent)}%</span>
          </div>

          {/* Elemental Affinities & Weakness Clue Badge */}
          <div className="w-full flex items-center flex-wrap gap-1.5 mb-1 px-0.5 pointer-events-auto">
            <span className={`text-[8px] font-black px-1.5 py-0.2 rounded-full border shadow-sm ${getElementBgClass(battle.enemy.element)}`}>
              {battle.enemy.element}
            </span>
            <span className="text-[7.5px] text-slate-400 font-bold uppercase tracking-wider ml-0.5">WEAK:</span>
            <span
              className="text-[8px] font-black px-1.5 py-0.2 rounded-full border shadow-sm animate-pulse flex items-center space-x-1"
              style={{
                backgroundColor: `${getElementColor(bossWeakness)}22`,
                color: getElementColor(bossWeakness),
                borderColor: `${getElementColor(bossWeakness)}80`
              }}
            >
              <span>{bossWeakness}</span>
              <span className="text-[7px]">1.5x</span>
            </span>
          </div>

          {/* Boss HP Bar */}
          <div className="w-full h-3 sm:h-3.5 bg-slate-950 rounded-full border border-slate-700 overflow-hidden shadow-inner relative pointer-events-auto">
            <div
              className="h-full bg-gradient-to-r from-rose-600 via-red-500 to-rose-600 transition-all duration-300"
              style={{ width: `${enemyHpPercent}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-center text-[8px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {battle.enemy.hp.toLocaleString()} / {battle.enemy.maxHp.toLocaleString()}
            </span>
          </div>

          {/* Level Disparity Danger Badge (If Boss has > 5 levels over player) */}
          {(() => {
            const pLvl = store.player.jobs[store.player.currentJob]?.level || 1;
            const bLvl = battle.enemy.level ?? battle.enemyLevel ?? (battle.isBoss ? (getRealmById(store.currentRealmId)?.recommendedLevel ?? 5) : 1);
            const lDiff = bLvl - pLvl;
            const isBoss = Boolean(battle.isBoss || battle.enemy.isBoss || battle.isCornerGuardian);
            if (!isBoss || lDiff <= 5) return null;
            const penPct = Math.round((1 - Math.pow(0.80, lDiff - 5)) * 100);
            return (
              <div className="w-full mt-1 flex items-center justify-between bg-red-950/95 border border-red-500/80 px-2 py-0.5 rounded-lg text-[8px] font-black text-red-200 shadow-[0_0_12px_rgba(239,68,68,0.7)] animate-pulse pointer-events-auto">
                <div className="flex items-center space-x-1">
                  <span className="text-red-400">💀</span>
                  <span>LETHAL LEVEL GAP (+{lDiff} Lvls)</span>
                </div>
                <span className="text-amber-300 font-mono">-{penPct}% Dmg Dealt</span>
              </div>
            );
          })()}

          {/* Fixed-Height Stagger Gauge (Inline BREAK 2.0x badge — zero height jump when triggered) */}
          <div className="w-full mt-1 flex flex-col pointer-events-auto">
            <div className="flex items-center justify-between text-[7px] text-slate-400 font-mono px-1">
              <span className={isBossStaggered ? 'text-cyan-300 font-black' : ''}>
                {isBossStaggered ? '⚡ BREAK! 2.0x DMG' : 'STAGGER GAUGE'}
              </span>
              <span className={isBossStaggered ? 'text-cyan-300 font-black animate-pulse' : 'text-amber-400 font-bold'}>
                {isBossStaggered ? 'STAGGERED!' : `${bossStagger}%`}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-950 rounded-full border border-slate-800 overflow-hidden mt-0.5">
              <div
                className={`h-full transition-all duration-200 ${
                  isBossStaggered ? 'bg-cyan-400 animate-pulse shadow-[0_0_8px_#22d3ee]' : 'bg-gradient-to-r from-amber-600 to-amber-400'
                }`}
                style={{ width: `${isBossStaggered ? 100 : bossStagger}%` }}
              />
            </div>
          </div>

          {/* Non-Shifting Overlay Slot for Affliction Status, Holy Aura, Break Phase & Cast Warning Bars */}
          {(elementalAffliction || holyAuraTimer > 0 || breakPhaseActive || battle.enemy.currentCast) && (
            <div className="absolute top-full left-0 w-full mt-1.5 flex flex-col gap-1 pointer-events-none">
              {elementalAffliction && (
                <div
                  className={`w-full text-[7.5px] font-black uppercase px-2 py-0.5 rounded-lg border shadow-md flex items-center justify-between pointer-events-auto ${AFFLICTION_BADGE_MAP[elementalAffliction.type].classes}`}
                >
                  <span className="truncate">{AFFLICTION_BADGE_MAP[elementalAffliction.type].label}</span>
                  <span className="font-mono text-[7px] opacity-80 ml-1 shrink-0">{Math.ceil(elementalAffliction.durationSec)}s</span>
                </div>
              )}

              {holyAuraTimer > 0 && (
                <div className="w-full text-[7.5px] font-black uppercase text-amber-300 bg-slate-950/95 border border-amber-400/80 px-2 py-0.5 rounded-lg shadow-md flex items-center justify-between pointer-events-auto">
                  <span className="flex items-center space-x-1 truncate">
                    <Sparkles className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                    <span className="truncate">HOLY CROSS +25% CRIT</span>
                  </span>
                  <span className="font-mono text-[7px] opacity-80 ml-1 shrink-0">{Math.ceil(holyAuraTimer)}s</span>
                </div>
              )}

              {breakPhaseActive && (
                <div className="w-full bg-gradient-to-r from-red-950/95 via-rose-900/90 to-amber-950/95 border border-rose-500 rounded-lg p-1.5 shadow-[0_0_15px_rgba(244,63,94,0.7)] animate-pulse pointer-events-auto">
                  <div className="flex items-center justify-between text-[8px] font-black text-rose-300">
                    <span className="flex items-center space-x-1">
                      <Flame className="w-2.5 h-2.5 text-rose-400" />
                      <span>STAGGER BREAK</span>
                    </span>
                    <span className="font-mono text-amber-300">{breakTimeRemaining.toFixed(1)}s</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-950 rounded-full border border-rose-500/60 overflow-hidden mt-0.5">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-150"
                      style={{ width: `${Math.min(100, (breakDamageAccumulated / Math.max(1, breakDamageRequired)) * 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[7px] text-slate-300 font-mono mt-0.5">
                    <span>BREAK GAUGE</span>
                    <span>{breakDamageAccumulated.toLocaleString()} / {breakDamageRequired.toLocaleString()}</span>
                  </div>
                </div>
              )}

              {battle.enemy.currentCast && (
                <div className="w-full flex flex-col items-center animate-pulse bg-slate-950/85 border border-amber-500/50 rounded-lg px-1.5 py-1 pointer-events-auto">
                  <div className="w-full flex items-center justify-between text-[8.5px] text-amber-400 font-bold">
                    <div className="flex items-center space-x-1 min-w-0">
                      <AlertTriangle className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                      <span className="truncate">{battle.enemy.currentCast.skillName}</span>
                    </div>
                    <span className="font-mono shrink-0 ml-1">
                      {(battle.enemy.currentCast.totalSec - battle.enemy.currentCast.elapsedSec).toFixed(1)}s
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-950 rounded-full border border-amber-500/80 overflow-hidden mt-0.5">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all"
                      style={{
                        width: `${(battle.enemy.currentCast.elapsedSec / battle.enemy.currentCast.totalSec) * 100}%`
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Left Side: Boss / Monster Combatant */}
        <div className="w-[38%] sm:w-[40%] flex flex-col items-center justify-center relative pt-16 [@media(max-height:500px)]:pt-8">
          {/* Interactive Monster Sprite with Direct Tap-to-Strike (Grounded, No Vertical Jump) */}
          <div
            onClick={handleManualBossTap}
            className={`cursor-pointer group relative flex flex-col items-center ${isBossStaggered ? 'opacity-90' : ''}`}
            title="Tap boss to strike with Main Weapon!"
          >
            {/* Invisible click target wrapper (no red border or reticle) */}
            <div className="relative flex items-center justify-center">
              <SpriteRenderer
                spriteType={battle.enemy.spriteType}
                element={battle.enemy.element}
                scale={battle.isBoss ? 1.4 : 1.32}
                isEnraged={battle.enemy.isBoss && (battle.enemy.hp < battle.enemy.maxHp * 0.5 || hasEnragedRef.current)}
                isAttacking={!!battle.enemy.currentCast || battle.enemy.attackTimer <= 0.4}
                isDead={battle.enemy.hp <= 0}
              />

              {/* Direct Sword Strikes: Always 100% centered on Boss Sprite */}
              {weaponStrikes.map(strike => (
                <WeaponStrikeVisual key={strike.id} strike={strike} centered={true} />
              ))}
            </div>

            {/* Direct Tap Attack Cue */}
            <div className="mt-1 flex items-center space-x-1 text-[7.5px] font-bold text-slate-400 bg-slate-900/80 border border-slate-700/60 px-2 py-0.5 rounded-full shadow group-hover:text-amber-300 group-hover:border-amber-400/60 transition-colors">
              <Swords className="w-2.5 h-2.5 text-amber-400" />
              <span>TAP TO STRIKE</span>
            </div>
          </div>
        </div>

        {/* Right Side: Player + AI + Live Co-op Allies Formation */}
        <div className="w-[62%] sm:w-[60%] flex flex-col items-end space-y-2 [@media(max-height:500px)]:space-y-1 pr-0.5 sm:pr-1">
          {displayParticipants.map((hunter, idx) => {
            if (!hunter) return null;
            const isHighestThreat =
              !hunter.isDead &&
              !hunter.isCoop &&
              hunter.threat > 0 &&
              (battle.participants || []).filter(p => p && !p.isDead).every(p => (hunter.threat || 0) >= (p.threat || 0));

            const hpPct = Math.max(0, Math.min(100, ((hunter.hp || 0) / Math.max(1, hunter.maxHp || 1)) * 100));

            const isTargeted = selectedAllyId === hunter.id;

            return (
              <div
                key={hunter.id}
                onClick={() => {
                  soundManager.playClick();
                  setSelectedAllyId(prev => prev === hunter.id ? null : hunter.id);
                }}
                className={`flex items-center space-x-1.5 sm:space-x-2 transition-all cursor-pointer rounded-lg p-0.5 sm:p-1 ${
                  isTargeted
                    ? 'bg-cyan-950/70 border border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.6)]'
                    : 'hover:bg-slate-900/50 border border-transparent'
                }`}
                style={{
                  transform: `translateX(-${(idx % 2) * 8}px)`
                }}
              >
                {/* Hunter Status Bar (Compact width & slim HP bar so arena stays clean) */}
                <div className="flex flex-col items-end w-[78px] sm:w-36 min-w-0 shrink">
                  <div className="h-3 flex items-center justify-end w-full mb-0.5">
                    {isTargeted ? (
                      <span className="text-[7px] font-black text-cyan-300 bg-cyan-950/95 border border-cyan-400 px-1 rounded flex items-center space-x-0.5 animate-pulse">
                        <Crosshair className="w-2 h-2 text-cyan-400" />
                        <span>PRIORITY TARGET</span>
                      </span>
                    ) : hunter.title ? (
                      <span className={`text-[7px] font-bold leading-none truncate max-w-[76px] sm:max-w-[140px] ${hunter.isCoop ? 'text-sky-300' : 'text-amber-300'}`}>
                        [{hunter.title}]
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center space-x-1 justify-end w-full">
                    <ClassIcon job={hunter.job} size="sm" showTooltip={false} />
                    {isHighestThreat && (
                      <span className="text-[7px] font-black text-rose-300 bg-rose-950 border border-rose-500 px-1 rounded animate-pulse shrink-0">
                        AGGRO
                      </span>
                    )}
                    <span className={`text-[9.5px] sm:text-[10px] font-bold truncate max-w-[44px] sm:max-w-[88px] ${hunter.isCoop ? 'text-sky-200' : 'text-slate-200'}`}>
                      {hunter.name}
                    </span>
                    {hunter.isPlayer && (
                      <span className="text-[7px] font-black text-amber-300 bg-amber-950 px-1 rounded shrink-0">
                        YOU
                      </span>
                    )}
                    {hunter.isCoop && (
                      <span className="text-[7px] font-black text-emerald-300 bg-sky-950 border border-sky-400/50 px-1 rounded shrink-0">
                        CO-OP
                      </span>
                    )}
                  </div>

                  {/* Slimmer HP Bar */}
                  <div className="w-full h-1 sm:h-1.5 bg-slate-950 rounded-full border border-slate-700 overflow-hidden shadow-inner mt-0.5">
                    <div
                      className={`h-full transition-all duration-300 ${
                        hpPct > 50
                           ? 'bg-emerald-500'
                           : hpPct > 20
                           ? 'bg-amber-500'
                           : 'bg-rose-500'
                      }`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                </div>

                {/* Hunter Chibi Sprite (shrink-0 preserves full crisp size on mobile) */}
                <div className="relative shrink-0">
                  {hunter.emote && (
                    <div className="absolute -top-7 -right-2 bg-white text-slate-900 font-bold text-[9px] px-2 py-0.5 rounded-full shadow-lg border border-slate-300 animate-bounce whitespace-nowrap z-30">
                      {hunter.emote}
                    </div>
                  )}
                  <SpriteRenderer
                    job={hunter.job}
                    skin={hunter.skin}
                    scale={hunter.isPlayer ? 1.05 : 0.92}
                    mirrored={true}
                    isPlayer={hunter.isPlayer}
                    isDead={hunter.isDead}
                    isAttacking={Boolean(animatingAttackers[hunter.id])}
                    name={hunter.name}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick-Chat Emotes Bar */}
      <div className="relative z-20 w-full px-2 py-1 bg-slate-900/90 border-t border-slate-800 flex items-center justify-between text-[9px]">
        <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider">Chat Emotes:</span>
        <div className="flex items-center space-x-1">
          {['Heal Me!', 'Aggro On Me!', 'Ult Ready!', 'Great Job!'].map(em => (
            <button
              key={em}
              onClick={() => sendEmote(em)}
              className="bg-slate-950/80 hover:bg-slate-800 text-slate-300 hover:text-white px-2 py-0.5 rounded border border-slate-700/80 transition-all active:scale-95"
            >
              {em}
            </button>
          ))}
        </div>
      </div>

      {/* Combat Activity Log Marquee */}
      <div className="relative z-20 w-full bg-slate-950/80 border-t border-slate-800/80 px-2 py-0.5 text-[9px] text-slate-400 font-mono truncate flex items-center space-x-1">
        <Swords className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
        <span className="truncate">
          {battle.combatLogs[battle.combatLogs.length - 1] || 'Battle in progress...'}
        </span>
      </div>

      {/* Active Reaction Counterplay Button (Floating Overlay - Zero Layout Reflow) */}
      {(battle.enemy.currentCast || parryFeedback) && (
        <div className="absolute bottom-[212px] inset-x-4 z-30 flex items-center justify-center pointer-events-auto animate-fadeIn">
          {(() => {
            const timeRemaining = battle.enemy.currentCast
              ? battle.enemy.currentCast.totalSec - battle.enemy.currentCast.elapsedSec
              : 0;
            const isTimingWindow = battle.enemy.currentCast && timeRemaining <= 0.85;
            const isParrySuccess = parryFeedback && parryFeedback.includes('PERFECT');
            const isParryFail = parryFeedback === 'MISTIMED!';

            return (
              <button
                onClick={executeReactionCounter}
                disabled={guardCooldown > 0 && !isTimingWindow}
                className={`w-full max-w-sm py-2 px-3 rounded-xl border-2 font-black text-xs uppercase tracking-wider flex items-center justify-center space-x-2 transition-all shadow-xl active:scale-95 ${
                  isParrySuccess
                    ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 text-slate-950 border-emerald-300 shadow-[0_0_25px_rgba(16,185,129,0.9)] animate-pulse'
                    : isParryFail
                    ? 'bg-rose-950 text-rose-300 border-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.6)]'
                    : isTimingWindow
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 border-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.9)] animate-bounce'
                    : guardCooldown > 0
                    ? 'bg-slate-900 text-slate-600 border-slate-800'
                    : 'bg-slate-900/95 text-amber-400 border-amber-500/60 hover:border-amber-400 backdrop-blur-md shadow-2xl'
                }`}
              >
                <Shield className={`w-4 h-4 ${isTimingWindow ? 'text-slate-950 animate-spin' : isParrySuccess ? 'text-slate-950' : 'text-amber-400'}`} />
                <span>
                  {parryFeedback
                    ? parryFeedback
                    : isTimingWindow
                    ? '⚡ PERFECT GUARD! TAP NOW! (0.4s)'
                    : battle.enemy.currentCast
                    ? `INCOMING: ${battle.enemy.currentCast.skillName} (${timeRemaining.toFixed(1)}s)`
                    : 'GUARD / PARRY'}
                </span>
                <span className="hidden sm:inline-block font-mono text-[8px] font-black bg-slate-950/80 border border-slate-700/80 px-1.5 py-0.2 rounded text-amber-300 ml-1">
                  [SPACE]
                </span>
              </button>
            );
          })()}
        </div>
      )}

      {/* 5-Slot Weapon Hotbar & Battle Dock */}
      <BottomDock
        onTriggerSkill={triggerSkill}
        playerCombatantCooldowns={playerCombatant?.cooldowns}
        playerCombatantEther={playerCombatant?.ether}
      />

      {/* Victory / Defeat Modal Overlay */}
      {battleResult && (
        <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6 select-none animate-fadeIn">
          {battleResult === 'VICTORY' ? (
            <div className="w-full max-w-sm bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-amber-400 rounded-2xl p-5 shadow-[0_0_30px_rgba(245,158,11,0.5)] flex flex-col items-center text-center max-h-[92%] overflow-y-auto dark-scrollbar">
              <Trophy className="w-12 h-12 text-amber-400 mb-2 animate-bounce shrink-0" />
              <h2 className="text-xl font-black text-amber-300 tracking-wider uppercase mb-1">
                VICTORY!
              </h2>
              <p className="text-xs text-slate-400 mb-3">{battle.enemy.name} has been vanquished!</p>

              {/* Rewards Summary (Exact level-scaled EXP, Gold & Shards + Bonus) */}
              {(() => {
                const loot = store.lastVictoryLoot?.battleId === battle.id ? store.lastVictoryLoot : null;
                const totalGold = (loot?.gold ?? victoryRewards.gold) + (loot?.bonusGold ?? 0);
                const totalShards = (loot?.shards ?? victoryRewards.shards) + (loot?.bonusShards ?? 0);
                const totalExp = loot?.exp ?? victoryRewards.exp;
                return (
                  <>
                    <div className="w-full bg-slate-950/80 rounded-xl p-3 border border-slate-800 flex justify-around mb-3">
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] text-slate-400">EXP</span>
                        <span className="text-xs font-bold text-cyan-400">+{totalExp.toLocaleString()}</span>
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] text-slate-400">GOLD</span>
                        <span className="text-xs font-bold text-amber-400">+{totalGold.toLocaleString()}</span>
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] text-slate-400">SHARDS</span>
                        <span className="text-xs font-bold text-emerald-400">+{totalShards.toLocaleString()}</span>
                      </div>
                    </div>

                    {/* Dropped Materials & Weapons Acquired */}
                    {loot && (
                      <div className="w-full bg-slate-950/85 rounded-xl p-2.5 border border-cyan-500/35 mb-3 text-left space-y-2">
                        <span className="text-[9.5px] font-black text-cyan-300 uppercase tracking-wider block">
                          Loot Obtained
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {loot.materials.map(drop => {
                            const mat = CRAFTING_MATERIALS[drop.id];
                            if (!mat) return null;
                            return (
                              <div
                                key={drop.id}
                                className="flex items-center space-x-1.5 bg-slate-900 border border-slate-700/80 rounded-lg px-2 py-1"
                              >
                                <img
                                  src={mat.icon}
                                  alt={mat.name}
                                  className="w-6 h-6 object-contain shrink-0"
                                  style={{ imageRendering: 'pixelated' }}
                                />
                                <div className="leading-tight">
                                  <span className="text-[10px] font-bold text-slate-100 block">{mat.name}</span>
                                  <span className="text-[9.5px] font-black text-cyan-300 font-mono">+{drop.count}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {loot.weapon ? (
                          <div
                            className={`p-2 rounded-lg border flex items-center space-x-2 ${
                              loot.weapon.rarity === 5
                                ? 'bg-amber-950/50 border-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                                : 'bg-slate-900/90 border-cyan-500/40'
                            }`}
                          >
                            {WEAPON_MAP[loot.weapon.id] ? (
                              <AnimatedWeaponIcon
                                weapon={WEAPON_MAP[loot.weapon.id]}
                                className="w-8 h-8 shrink-0"
                              />
                            ) : loot.weapon.icon ? (
                              <img
                                src={loot.weapon.icon}
                                alt={loot.weapon.name}
                                className="w-8 h-8 object-contain shrink-0"
                                style={{ imageRendering: 'pixelated' }}
                              />
                            ) : null}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center space-x-1 flex-wrap">
                                <span className="text-[10.5px] font-black text-slate-100 truncate">
                                  {loot.weapon.name}
                                </span>
                                <span className="text-[9px] font-black text-amber-300">{loot.weapon.rarity}★</span>
                              </div>
                              <span className="text-[9px] font-bold block text-emerald-300">
                                {loot.weapon.isNew
                                  ? loot.weapon.autoEquipped
                                    ? '★ NEW WEAPON DROP (Auto-Equipped!)'
                                    : '★ NEW WEAPON ADDED TO ARMORY'
                                  : `Duplicate Converted: +${loot.bonusShards} Shards & +${loot.bonusGold} Gold`}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[9.5px] text-slate-400">
                            No bonus weapon rolled this encounter.
                          </p>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
              {(victoryRewards.coopBonusPct > 0 || victoryRewards.soloBonusPct > 0) && (
                <div className="mb-3 text-[9.5px] font-black text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 px-2.5 py-1 rounded-full">
                  {victoryRewards.soloBonusPct > 0 ? `+${victoryRewards.soloBonusPct}% EXP/Gold • +20% Shards • +5★/Relic Boost ` : ''}
                  {victoryRewards.coopBonusPct > 0 ? `+${victoryRewards.coopBonusPct}% Co-op Party Bonus` : ''}
                </div>
              )}

              {(battle.isBoss || battle.isCornerGuardian || battle.isDungeon) && (() => {
                const loot = store.lastVictoryLoot?.battleId === battle.id ? store.lastVictoryLoot : null;
                const oddsKind = battle.isCornerGuardian ? 'CORNER' : battle.isDungeon ? 'DUNGEON' : 'BOSS';
                const encLv = battle.enemy.level ?? battle.enemyLevel ?? 5;
                const liveOdds = getTierDropOdds({
                  kind: oddsKind,
                  level: encLv,
                  isTrueSolo: Boolean(battle.isTrueSolo),
                });
                const pct = (n: number) => `${Math.round(n * 100)}%`;
                const prefix = battle.isCornerGuardian ? '👑 Guardian' : battle.isDungeon ? '🏰 Dungeon' : '🏆 Boss';
                return (
                  <div className="w-full mb-4 px-3 py-1.5 rounded-xl bg-amber-950/60 border border-amber-400/70 text-[10px] font-black text-amber-200 tracking-wide space-y-0.5">
                    <div>
                      {prefix} Drops (100%): 5★ {pct(liveOdds.fiveStar)} • 4★ {pct(liveOdds.fourStar)} • 3★ {pct(liveOdds.threeStar)} • 2★ {pct(liveOdds.twoStar)}
                    </div>
                    {loot?.pityProgress && (
                      <div className="text-[9px] font-bold text-amber-300/90">
                        {loot.pityTriggered
                          ? '✨ 5★ Pity Guarantee Triggered This Clear!'
                          : `5★ Pity Progress: ${loot.pityProgress.current}/${loot.pityProgress.max}`}
                      </div>
                    )}
                  </div>
                );
              })()}

              {store.lastVictoryLoot?.battleId === battle.id &&
                store.lastVictoryLoot.newlyUnlockedTitles &&
                store.lastVictoryLoot.newlyUnlockedTitles.length > 0 && (
                  <div className="w-full mb-3 px-3 py-1.5 rounded-xl bg-emerald-950/75 border border-emerald-400/70 text-[10px] font-black text-emerald-200 tracking-wide">
                    🏅 Unlocked Title: {store.lastVictoryLoot.newlyUnlockedTitles.map(id => `[${TITLE_MAP[id]?.label || id}]`).join(', ')} — Claim in Hunter Passport!
                  </div>
                )}

              <button
                onClick={() => gameActions.endBattle(battle.id, true)}
                className="w-full py-2.5 rounded-xl font-black text-xs uppercase tracking-wider bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-lg hover:brightness-110 active:scale-95 transition-all"
              >
                Claim Rewards & Continue
              </button>
            </div>
          ) : (
            <div className="w-full max-w-xs bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-rose-600 rounded-2xl p-5 shadow-[0_0_30px_rgba(239,68,68,0.5)] flex flex-col items-center text-center">
              <Shield className="w-14 h-14 text-rose-500 mb-2" />
              <h2 className="text-xl font-black text-rose-400 tracking-wider uppercase mb-1">
                DEFEATED
              </h2>
              <p className="text-xs text-slate-400 mb-5">
                The party was overwhelmed. Retreating to the Safe Haven to recuperate...
              </p>

              <button
                onClick={() => {
                  gameActions.endBattle(battle.id, false);
                  gameActions.setPlayerPosition(1452, 2628);
                }}
                className="w-full py-2.5 rounded-xl font-black text-xs uppercase tracking-wider bg-rose-600 hover:bg-rose-500 text-white shadow-lg active:scale-95 transition-all"
              >
                Return to Sanctuary
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

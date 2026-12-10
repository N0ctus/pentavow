import { ElementType, JobType, Weapon } from '../types/game';
import { EXP_TABLE, MAX_JOB_LEVEL } from '../data/jobs';

export function getElementalMultiplier(attacker: ElementType, defender: ElementType, job?: JobType): number {
  let mult = 1.0;

  if (attacker === defender) {
    mult = 1.0;
  } else if (
    (attacker === 'FIRE' && defender === 'WIND') ||
    (attacker === 'WIND' && defender === 'WATER') ||
    (attacker === 'WATER' && defender === 'FIRE') ||
    (attacker === 'LIGHT' && defender === 'DARK') ||
    (attacker === 'DARK' && defender === 'LIGHT')
  ) {
    mult = 1.5;
    if (job === 'SPELLWEAVER') {
      mult = 1.75; // Arcane Surge passive: +25% elemental weakness damage
    }
  } else if (
    (attacker === 'FIRE' && defender === 'WATER') ||
    (attacker === 'WATER' && defender === 'WIND') ||
    (attacker === 'WIND' && defender === 'FIRE')
  ) {
    mult = 0.75; // Resisted
  }

  return mult;
}

export function getWeaknessElement(defender: ElementType): ElementType {
  switch (defender) {
    case 'FIRE': return 'WATER';
    case 'WATER': return 'WIND';
    case 'WIND': return 'FIRE';
    case 'DARK': return 'LIGHT';
    case 'LIGHT': return 'DARK';
  }
}

export function getElementColor(element: ElementType): string {
  switch (element) {
    case 'FIRE': return '#ef4444';
    case 'WATER': return '#3b82f6';
    case 'WIND': return '#10b981';
    case 'LIGHT': return '#f59e0b';
    case 'DARK': return '#8b5cf6';
  }
}

export function getElementBgClass(element: ElementType): string {
  const meta = ANIME_ELEMENTS[element];
  return meta ? meta.badgeClass : 'bg-slate-800 text-slate-200 border-slate-700';
}

export interface AnimeElementInfo {
  type: ElementType;
  name: string;
  breathingStyle: string;
  techniqueSub: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  bgGradientClass: string;
  badgeClass: string;
}

export const ANIME_ELEMENTS: Record<ElementType, AnimeElementInfo> = {
  FIRE: {
    type: 'FIRE',
    name: 'Fire',
    breathingStyle: 'Flame Technique',
    techniqueSub: 'En-do Crimson Arc',
    primaryColor: '#ef4444',
    secondaryColor: '#f59e0b',
    glowColor: 'rgba(239, 68, 68, 0.7)',
    bgGradientClass: 'from-red-600 via-orange-500 to-amber-400',
    badgeClass: 'bg-gradient-to-r from-red-950/90 via-red-900/60 to-orange-950/80 text-orange-200 border border-red-500/60 shadow-[0_0_10px_rgba(239,68,68,0.5)]',
  },
  WATER: {
    type: 'WATER',
    name: 'Water',
    breathingStyle: 'Tidal Technique',
    techniqueSub: 'Sui-ryu Constant Flow',
    primaryColor: '#0ea5e9',
    secondaryColor: '#38bdf8',
    glowColor: 'rgba(14, 165, 233, 0.7)',
    bgGradientClass: 'from-blue-600 via-cyan-500 to-sky-300',
    badgeClass: 'bg-gradient-to-r from-blue-950/90 via-cyan-900/60 to-sky-950/80 text-cyan-200 border border-cyan-400/60 shadow-[0_0_10px_rgba(6,182,212,0.5)]',
  },
  WIND: {
    type: 'WIND',
    name: 'Wind',
    breathingStyle: 'Tempest Technique',
    techniqueSub: 'Fusha-jin Gale Slashes',
    primaryColor: '#10b981',
    secondaryColor: '#34d399',
    glowColor: 'rgba(16, 185, 129, 0.7)',
    bgGradientClass: 'from-emerald-600 via-teal-500 to-green-300',
    badgeClass: 'bg-gradient-to-r from-emerald-950/90 via-teal-900/60 to-emerald-950/80 text-emerald-200 border border-emerald-400/60 shadow-[0_0_10px_rgba(16,185,129,0.5)]',
  },
  LIGHT: {
    type: 'LIGHT',
    name: 'Light',
    breathingStyle: 'Solar Technique',
    techniqueSub: 'Nichirin Radiant Starburst',
    primaryColor: '#f59e0b',
    secondaryColor: '#fde047',
    glowColor: 'rgba(245, 158, 11, 0.75)',
    bgGradientClass: 'from-amber-500 via-yellow-400 to-amber-100',
    badgeClass: 'bg-gradient-to-r from-amber-950/90 via-yellow-900/60 to-amber-950/80 text-amber-200 border border-amber-400/70 shadow-[0_0_12px_rgba(245,158,11,0.6)]',
  },
  DARK: {
    type: 'DARK',
    name: 'Dark',
    breathingStyle: 'Abyssal Technique',
    techniqueSub: 'Kuro-kage Nether Fissure',
    primaryColor: '#a855f7',
    secondaryColor: '#c084fc',
    glowColor: 'rgba(168, 85, 247, 0.75)',
    bgGradientClass: 'from-purple-600 via-violet-500 to-fuchsia-400',
    badgeClass: 'bg-gradient-to-r from-purple-950/90 via-violet-900/60 to-purple-950/80 text-purple-200 border border-purple-400/70 shadow-[0_0_12px_rgba(168,85,247,0.6)]',
  },
};

export function getRarityBorderClass(rarity: number, isMythic?: boolean): string {
  if (isMythic) {
    return 'border-rose-400 mythic-card-glow ring-1 ring-amber-300/60';
  }
  switch (rarity) {
    case 5: return 'border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.6)]';
    case 4: return 'border-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.45)]';
    case 3: return 'border-sky-400/85';
    case 2: return 'border-emerald-400/75';
    default: return 'border-slate-500/80';
  }
}

export function getRarityLabel(rarity: number, isMythic?: boolean): string {
  if (isMythic) return '✦ MYTHIC';
  switch (rarity) {
    case 5: return '5★ Legendary';
    case 4: return '4★ Epic';
    case 3: return '3★ Rare';
    case 2: return '2★ Uncommon';
    default: return '1★ Common';
  }
}

/**
 * Dynamic HP Scaling for Boss Encounters based on active party combatants.
 * Base HP scales by +45% per additional party member beyond 1.
 */
export function getScaledBossHp(baseHp: number, participantCount: number): number {
  if (participantCount <= 1) return baseHp;
  const scale = 1.0 + 0.45 * Math.max(0, participantCount - 1);
  return Math.round(baseHp * scale);
}

export interface RefinementMilestone {
  level: number;
  name: string;
  jpName: string;
  description: string;
  icon: string;
  badgeClass: string;
}

export const REFINEMENT_MILESTONES: RefinementMilestone[] = [
  {
    level: 3,
    name: 'Haste Edge',
    jpName: '疾風の刃',
    description: '+10% Attack Cadence (Auto-attack cooldown reduced)',
    icon: '⚡',
    badgeClass: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50'
  },
  {
    level: 5,
    name: 'Swift Core',
    jpName: '瞬影の核',
    description: '-1.0s Weapon Active Skill Cooldown',
    icon: '⏳',
    badgeClass: 'bg-cyan-950/80 text-cyan-300 border-cyan-500/50'
  },
  {
    level: 7,
    name: 'Razor Edge',
    jpName: '覇気の切尖',
    description: '+20% Critical Strike Damage Multiplier',
    icon: '💥',
    badgeClass: 'bg-purple-950/80 text-purple-300 border-purple-500/50'
  },
  {
    level: 10,
    name: 'Awakened Soul',
    jpName: '神威覚醒',
    description: '15% chance on skill cast to trigger an Echo Double-Strike',
    icon: '🔥',
    badgeClass: 'bg-amber-950/90 text-amber-300 border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.6)]'
  }
];

export interface ForgeUpgradeRecipe {
  goldCost: number;
  shardCost: number;
  materials: Array<{ matId: string; count: number }>;
  isMythicOverforge: boolean;
}

export function getMaxWeaponUpgradeLevel(isMythic?: boolean): number {
  return isMythic ? 15 : 10;
}

export function getWeaponUpgradeStatMultiplier(upgradeLevel: number, isMythic?: boolean): number {
  const lvl = Math.max(0, upgradeLevel);
  if (!isMythic || lvl <= 10) {
    return 1 + lvl * 0.1;
  }
  return 2.0 + (lvl - 10) * 0.2;
}

export function getWeaponUpgradeRecipe(curLevel: number, isMythic?: boolean): ForgeUpgradeRecipe {
  if (curLevel >= 10 && isMythic) {
    const stage = Math.max(1, curLevel - 9); // 1 (+11) .. 5 (+15)
    return {
      goldCost: 3500 + stage * 1500,
      shardCost: 15 + stage * 10,
      isMythicOverforge: true,
      materials: [
        { matId: 'mat-slime-essence', count: stage },
        { matId: 'mat-thorn-fang', count: 1 + stage },
        { matId: 'mat-gale-feather', count: 1 + stage },
        { matId: 'mat-abyssal-core', count: stage },
        { matId: 'mat-sovereign-crest', count: stage },
      ],
    };
  }

  let reqMatId = 'mat-slime-essence';
  let reqCount = 2;
  if (curLevel >= 8) {
    reqMatId = 'mat-abyssal-core';
    reqCount = 1;
  } else if (curLevel >= 5) {
    reqMatId = 'mat-gale-feather';
    reqCount = 2;
  } else if (curLevel >= 3) {
    reqMatId = 'mat-thorn-fang';
    reqCount = 2;
  }

  return {
    goldCost: (curLevel + 1) * 350,
    shardCost: 0,
    isMythicOverforge: false,
    materials: [{ matId: reqMatId, count: reqCount }],
  };
}

export interface DissolveYield {
  gold: number;
  shards: number;
  materials: Array<{ matId: string; count: number }>;
}

/**
 * Computes material, gold, and shard yield returned when dissolving an unneeded weapon.
 */
export function getWeaponDissolveYield(weapon: Weapon, upgradeLevel = 0): DissolveYield {
  const matCounts: Record<string, number> = {};
  const addMat = (matId: string, amt: number) => {
    if (amt > 0) matCounts[matId] = (matCounts[matId] || 0) + amt;
  };

  let gold = 120;
  let shards = 0;

  if (weapon.rarity >= 5) {
    gold = 1500;
    shards = 20;
    addMat('mat-gale-feather', 3);
    addMat('mat-abyssal-core', 2);
  } else if (weapon.rarity === 4) {
    gold = 800;
    shards = 10;
    addMat('mat-gale-feather', 2);
    addMat('mat-abyssal-core', 1);
  } else if (weapon.rarity === 3) {
    gold = 450;
    shards = 5;
    addMat('mat-thorn-fang', 2);
    addMat('mat-gale-feather', 2);
  } else if (weapon.rarity === 2) {
    gold = 260;
    shards = 2;
    addMat('mat-slime-essence', 2);
    addMat('mat-thorn-fang', 2);
  } else {
    gold = 120;
    shards = 0;
    addMat('mat-slime-essence', 2);
  }

  // Partial refinement material & gold refund if dissolved weapon had upgrades
  const upg = Math.max(0, upgradeLevel);
  if (upg > 0) {
    gold += upg * 180;
    addMat('mat-slime-essence', Math.min(4, upg));
    if (upg >= 4) addMat('mat-thorn-fang', Math.min(4, upg - 3));
    if (upg >= 6) addMat('mat-gale-feather', Math.min(4, upg - 5));
    if (upg >= 9) addMat('mat-abyssal-core', 1);
  }

  return {
    gold,
    shards,
    materials: Object.entries(matCounts).map(([matId, count]) => ({ matId, count })),
  };
}

export const MYTHIC_FORGE_BLESSINGS: RefinementMilestone[] = [
  {
    level: 3,
    name: 'Crimson Flow',
    jpName: '紅蓮の流動',
    description: '+15% Ether Charge Gain per skill on this Mythic relic',
    icon: '🔮',
    badgeClass: 'bg-rose-950/85 text-rose-200 border-rose-400/60'
  },
  {
    level: 5,
    name: 'Sovereign Edge',
    jpName: '覇王の刃',
    description: '+12% All Attack, Skill & Ultimate Power Surge',
    icon: '⚔️',
    badgeClass: 'bg-fuchsia-950/85 text-fuchsia-200 border-fuchsia-400/60'
  },
  {
    level: 7,
    name: 'Celestial Tempest',
    jpName: '天嵐の威光',
    description: '+12% Bonus Critical Strike Rate when wielding this Mythic',
    icon: '🌠',
    badgeClass: 'bg-amber-950/85 text-amber-200 border-amber-400/70'
  },
  {
    level: 10,
    name: 'Pentavow Overdrive',
    jpName: '五誓超越',
    description: '35% Echo Strike at 100% DMG + refunds +12 Ether on proc!',
    icon: '👑',
    badgeClass: 'bg-gradient-to-r from-rose-950 via-amber-950 to-rose-950 text-amber-200 border-amber-300 shadow-[0_0_14px_rgba(244,63,94,0.65)]'
  },
  {
    level: 12,
    name: 'Astral Apotheosis',
    jpName: '星界昇華',
    description: 'Mythic Surge +22% DMG, +25% Bonus Crit DMG & +15% Attack Haste',
    icon: '💠',
    badgeClass: 'bg-gradient-to-r from-purple-950 via-rose-950 to-indigo-950 text-cyan-200 border-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.55)]'
  },
  {
    level: 15,
    name: 'Sovereign Infinity',
    jpName: '極限無双',
    description: '3.0x Base Stats, +35% DMG, +20% Crit Rate, -1.5s CD & 50% Full Overdrive (+18 Ether)',
    icon: '🌟',
    badgeClass: 'bg-gradient-to-r from-amber-500/30 via-rose-600/35 to-amber-500/30 text-amber-100 border-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.75)]'
  }
];

export function getWeaponRefinementPerks(upgradeLevel: number, isMythic = false) {
  const mythic = Boolean(isMythic);
  const mythicOverdrive = mythic && upgradeLevel >= 10;
  const mythicApotheosis = mythic && upgradeLevel >= 12;
  const mythicInfinity = mythic && upgradeLevel >= 15;
  return {
    hasteBonus: mythicInfinity ? 0.22 : mythicApotheosis ? 0.16 : upgradeLevel >= 3 ? 0.10 : 0,
    cooldownReductionSec: mythicInfinity ? 1.5 : upgradeLevel >= 5 ? 1.0 : 0,
    critDamageBonus: mythicApotheosis ? 0.45 : upgradeLevel >= 7 ? 0.20 : 0,
    awakenedDoubleStrike: upgradeLevel >= 10,
    mythicEtherGainBonus: mythicInfinity ? 0.28 : mythic && upgradeLevel >= 3 ? 0.15 : 0,
    mythicDamageBonus: mythicInfinity ? 0.35 : mythicApotheosis ? 0.22 : mythic && upgradeLevel >= 5 ? 0.12 : 0,
    mythicCritRateBonus: mythicInfinity ? 0.20 : mythic && upgradeLevel >= 7 ? 0.12 : 0,
    mythicOverdrive,
    echoChance: mythicInfinity ? 0.50 : mythicOverdrive ? 0.35 : 0.15,
    echoDamageScale: mythicInfinity ? 1.25 : mythicOverdrive ? 1.0 : 0.7,
    echoEtherRefund: mythicInfinity ? 18 : mythicOverdrive ? 12 : 0,
  };
}

export type EnemyScaleRole = 'NORMAL' | 'ELITE' | 'CORNER' | 'BOSS' | 'DUNGEON_BOSS';

/**
 * Dynamically scales field mobs, Elites, Corner Wardens, and Bosses by encounter level.
 */
export function scaleEnemyStatsByLevel(params: {
  baseHp: number;
  baseAtk: number;
  baseMatk: number;
  baseDef: number;
  level: number;
  role: EnemyScaleRole;
}): { maxHp: number; atk: number; matk: number; def: number } {
  const lv = Math.max(1, Math.min(MAX_JOB_LEVEL, Math.round(params.level || 5)));
  const mobDelta = Math.max(0, lv - 5);

  if (params.role === 'BOSS' || params.role === 'DUNGEON_BOSS') {
    const highDelta = Math.max(0, lv - 20);
    const dungeonMultHp = params.role === 'DUNGEON_BOSS' ? 1.38 : 1.0;
    const dungeonMultOff = params.role === 'DUNGEON_BOSS' ? 1.24 : 1.0;
    const hpMult = (1 + highDelta * 0.072) * dungeonMultHp;
    const offMult = (1 + highDelta * 0.045) * dungeonMultOff;
    const defMult = (1 + highDelta * 0.04) * (params.role === 'DUNGEON_BOSS' ? 1.2 : 1.0);
    return {
      maxHp: Math.round(params.baseHp * hpMult),
      atk: Math.round(params.baseAtk * offMult),
      matk: Math.round(params.baseMatk * offMult),
      def: Math.round(params.baseDef * defMult),
    };
  }

  let roleHp = 1.0;
  let roleOff = 1.0;
  let roleDef = 1.0;
  if (params.role === 'ELITE') {
    roleHp = 1.85;
    roleOff = 1.38;
    roleDef = 1.25;
  } else if (params.role === 'CORNER') {
    roleHp = 2.35;
    roleOff = 1.48;
    roleDef = 1.3;
  }

  const earlyNormalHpFloor =
    params.role === 'NORMAL' && params.level <= 11
      ? 1 + (12 - Math.max(1, params.level)) * 0.05
      : 1.0;

  const hpScale = (1 + mobDelta * 0.16) * roleHp * earlyNormalHpFloor;
  const offScale = (1 + mobDelta * 0.095) * roleOff;
  const defScale = (1 + mobDelta * 0.09) * roleDef;

  return {
    maxHp: Math.round(params.baseHp * hpScale),
    atk: Math.round(params.baseAtk * offScale),
    matk: Math.round(params.baseMatk * offScale),
    def: Math.round(params.baseDef * defScale),
  };
}

export function computeEnemyArmorMitigation(enemyDef: number): number {
  const safeDef = Math.max(0, enemyDef || 0);
  return Math.min(0.55, safeDef / (safeDef + 350));
}

export function computeLevelGapModifiers(playerLevel: number, enemyLevel: number, isHardTarget: boolean) {
  const gap = (enemyLevel || 1) - (playerLevel || 1);
  if (gap <= 4) {
    return {
      levelDiff: gap,
      outgoingDmgMult: 1.0,
      staggerBuildMult: 1.0,
      incomingDmgAmp: 1.0,
      guardBlockRatio: 0.90,
      isUnderLeveled: false,
    };
  }
  const overGap = gap - 4;
  return {
    levelDiff: gap,
    outgoingDmgMult: Math.max(0.25, 1.0 - overGap * 0.08),
    staggerBuildMult: Math.max(0.25, 1.0 - overGap * 0.065),
    incomingDmgAmp: 1.0 + overGap * (isHardTarget ? 0.22 : 0.12),
    guardBlockRatio: gap > 6 ? Math.max(0.55, 0.90 - (gap - 6) * 0.035) : 0.90,
    isUnderLeveled: true,
  };
}

export function getDungeonMinEntryLevel(recommendedLevel: number, explicitMin?: number): number {
  if (typeof explicitMin === 'number' && explicitMin >= 1) return explicitMin;
  return Math.max(1, recommendedLevel - 6);
}

export interface ComputedBattleRewards {
  exp: number;
  gold: number;
  shards: number;
  coopBonusPct: number;
  soloBonusPct: number;
}

/**
 * Single source of truth for level-scaled battle & dungeon clear rewards.
 * Ensures EXP scales naturally with EXP_TABLE up to Lv. 60 and matches the Victory screen.
 */
export function calculateBattleRewards(params: {
  enemyLevel: number;
  baseTemplateExp?: number;
  baseTemplateGold?: number;
  baseTemplateShards?: number;
  isBoss?: boolean;
  isElite?: boolean;
  isCornerGuardian?: boolean;
  isDungeon?: boolean;
  dungeonRewardExp?: number;
  dungeonRewardGold?: number;
  dungeonRewardShards?: number;
  isTrueSolo?: boolean;
  coopAllyCount?: number;
}): ComputedBattleRewards {
  const lv = Math.max(1, Math.min(MAX_JOB_LEVEL, Math.round(params.enemyLevel || 5)));
  const lvReq = EXP_TABLE[lv] || 350;

  let exp = Math.max(params.baseTemplateExp || 100, Math.round(lvReq * 0.065));
  let roleGoldMult = 1.0;
  let roleShardMult = 1.0;

  if (params.isDungeon) {
    const clearExp = Math.max(params.dungeonRewardExp || 0, Math.round(lvReq * 0.50));
    const bossExp = Math.max(params.baseTemplateExp || 0, Math.round(lvReq * 0.14));
    exp = clearExp + bossExp;
    roleGoldMult = 3.2;
    roleShardMult = 3.5;
  } else if (params.isBoss) {
    exp = Math.max(params.baseTemplateExp || 1200, Math.round(lvReq * 0.36));
    roleGoldMult = 2.6;
    roleShardMult = 2.8;
  } else if (params.isCornerGuardian) {
    exp = Math.max((params.baseTemplateExp || 150) + 450, Math.round(lvReq * 0.17));
    roleGoldMult = 2.0;
    roleShardMult = 2.2;
  } else if (params.isElite) {
    exp = Math.max(Math.round((params.baseTemplateExp || 150) * 1.5), Math.round(lvReq * 0.105));
    roleGoldMult = 1.45;
    roleShardMult = 1.5;
  }

  let gold = Math.max(
    params.baseTemplateGold || 80,
    Math.round((75 + lv * 55) * roleGoldMult),
    params.isDungeon ? params.dungeonRewardGold || 0 : 0
  );
  let shards = Math.max(
    params.baseTemplateShards || 8,
    Math.round((6 + lv * 2.1) * roleShardMult),
    params.isDungeon ? params.dungeonRewardShards || 0 : 0
  );

  const soloBonusPct = params.isDungeon && params.isTrueSolo ? 25 : 0;
  const soloShardBonusPct = params.isDungeon && params.isTrueSolo ? 20 : 0;
  const coopBonusPct = (params.coopAllyCount || 0) > 0 ? 15 : 0;
  const totalMult = 1 + (soloBonusPct + coopBonusPct) / 100;
  const totalShardMult = 1 + (soloShardBonusPct + coopBonusPct) / 100;

  exp = Math.round(exp * totalMult);
  gold = Math.round(gold * totalMult);
  shards = Math.round(shards * totalShardMult);

  return {
    exp,
    gold,
    shards,
    coopBonusPct,
    soloBonusPct,
  };
}

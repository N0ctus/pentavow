import { useState, useEffect } from 'react';
import { 
  PlayerProfile, 
  JobType, 
  Weapon, 
  BattleInstance, 
  AIHunter, 
  OverworldEnemy,
  Combatant,
  EnemyCombatant,
  ScreenDisplayMode,
  VictoryLootSummary
} from '../types/game';
import { ALL_WEAPONS, WEAPON_MAP, STARTER_LOADOUTS } from '../data/weapons';
import { CRAFTING_MATERIALS } from '../data/materials';
import { MYTHIC_WEAPON_BY_JOB } from '../data/mythicWeapons';
import { JOB_DEFINITIONS, EXP_TABLE, CLASS_MASTERY_LEVEL, MAX_JOB_LEVEL } from '../data/jobs';
import { getEffectivePlayerLevel, getRealmRequiredLevel, isRealmUnlocked } from '../data/realmGates';
import { ENEMY_TEMPLATES } from '../data/enemies';
import { DUNGEONS } from '../data/dungeons';
import { NOVICE_GUIDE_STEPS } from '../data/noviceGuide';
import {
  QUESTS,
  QUEST_LOCKED_WEAPON_ID_SET,
  QuestTargetType,
  WEAPON_TO_QUEST_ID,
} from '../data/quests';
import { CustomizationPart, PartCategory, DEFAULT_UNLOCKED_PARTS } from '../data/customizationParts';
import { HeroSkin, ALL_HERO_SKINS, DEFAULT_UNLOCKED_SKINS, DEFAULT_EQUIPPED_SKINS } from '../data/skins';
import { REALMS, getRealmById } from '../data/realms';
import { getBattlegroundForCombat } from '../data/battlegrounds';
import { getBigMapForRealm } from '../data/bigMaps';
import {
  calculateBattleRewards,
  DissolveYield,
  EnemyScaleRole,
  getDungeonMinEntryLevel,
  getMaxWeaponUpgradeLevel,
  getScaledBossHp,
  getWeaponDissolveYield,
  getWeaponUpgradeRecipe,
  scaleEnemyStatsByLevel,
} from '../utils/combatUtils';
import {
  BOSS_PITY_THRESHOLD,
  CORNER_PITY_THRESHOLD,
  EncounterLootKind,
  getEnemyMaterialFamily,
  getMaterialIdForFamily,
  getRealmChestRewards,
  getTierDropOdds,
} from '../utils/lootUtils';
import { TITLE_DEFINITIONS, TITLE_MAP } from '../data/titles';
import { HONOR_SHOP_ITEMS } from '../data/pvpShop';
import {
  getTitleProgressValue,
  getTitleStatModifiers,
  resolveEquippedTitle,
} from '../utils/achievementUtils';
import { getCoopState } from '../services/coopMultiplayer';
import {
  findNearestWalkableTile,
  findTilePath,
  isBoxWalkable,
  MAP_TILE_SIZE,
  pickRandomWalkableTarget,
  resolveEntityMove,
} from '../utils/pmdTileEngine';
import { scheduleCloudUpload, getAccountState } from '../services/accountSyncService';
import { syncPerformanceSettings } from '../utils/performanceMode';
import {
  saveStateDigestCookie,
  readStateDigestCookie,
  readAuthCookie,
  generateUniqueHunterTag,
  getPartitionedSaveKey,
  clearAllPentavowCookies,
} from '../utils/cookiePersistence';
import { soundManager } from '../utils/audioManager';

const aiPaths = new Map<string, Array<{ x: number; y: number }>>();

const STORAGE_KEY = 'pentavow_save_v1';
const LEGACY_STORAGE_KEY = 'tessera_legacy_save_v1';

const INITIAL_AI_HUNTERS: AIHunter[] = [
  {
    id: 'ai-aiden',
    name: 'Aiden',
    job: 'VANGUARD',
    level: 14,
    x: 1320,
    y: 2380,
    targetX: 1360,
    targetY: 2220,
    state: 'WANDERING',
    equippedWeaponIds: STARTER_LOADOUTS['VANGUARD'],
    avatarSeed: 1,
    isWalking: true,
    facingLeft: false,
    idleTimer: 0
  },
  {
    id: 'ai-seraphina',
    name: 'Seraphina',
    job: 'SPELLWEAVER',
    level: 16,
    x: 1560,
    y: 2360,
    targetX: 1500,
    targetY: 2180,
    state: 'WANDERING',
    equippedWeaponIds: STARTER_LOADOUTS['SPELLWEAVER'],
    avatarSeed: 2,
    isWalking: true,
    facingLeft: true,
    idleTimer: 0
  },
  {
    id: 'ai-lyra',
    name: 'Lyra',
    job: 'LIGHTBEARER',
    level: 15,
    x: 1220,
    y: 2520,
    targetX: 1260,
    targetY: 2440,
    state: 'WANDERING',
    equippedWeaponIds: STARTER_LOADOUTS['LIGHTBEARER'],
    avatarSeed: 3,
    isWalking: false,
    facingLeft: false,
    idleTimer: 1.5
  },
  {
    id: 'ai-orion',
    name: 'Orion',
    job: 'ROGUE',
    level: 18,
    x: 1680,
    y: 2480,
    targetX: 1620,
    targetY: 2280,
    state: 'WANDERING',
    equippedWeaponIds: STARTER_LOADOUTS['ROGUE'] || STARTER_LOADOUTS['SHADOWBLADE'],
    avatarSeed: 4,
    isWalking: true,
    facingLeft: false,
    idleTimer: 0
  },
  {
    id: 'ai-kael',
    name: 'Kael',
    job: 'VANGUARD',
    level: 12,
    x: 1140,
    y: 2560,
    targetX: 1240,
    targetY: 2320,
    state: 'WANDERING',
    equippedWeaponIds: STARTER_LOADOUTS['VANGUARD'],
    avatarSeed: 5,
    isWalking: true,
    facingLeft: false,
    idleTimer: 0
  }
];

export function generateRealmEnemies(realmId: string): OverworldEnemy[] {
  const realm = getRealmById(realmId);
  const bigMap = getBigMapForRealm(realm.id);
  const bossTemplate = ENEMY_TEMPLATES[realm.bossTemplateId] || ENEMY_TEMPLATES['guardian-seiryu'];
  const scaledBoss = scaleEnemyStatsByLevel({
    baseHp: bossTemplate.maxHp,
    baseAtk: bossTemplate.atk,
    baseMatk: bossTemplate.matk,
    baseDef: bossTemplate.def,
    level: realm.recommendedLevel,
    role: 'BOSS',
  });

  const enemies: OverworldEnemy[] = [
    // Dedicated Realm World Boss stationed at the Archetype Sanctum North End of the 120x120 map
    {
      id: `mob-boss-${realm.id}`,
      templateId: bossTemplate.id,
      name: bossTemplate.name,
      element: bossTemplate.element,
      x: bigMap.bossCoords.x,
      y: bigMap.bossCoords.y,
      currentHp: scaledBoss.maxHp,
      maxHp: scaledBoss.maxHp,
      isBoss: true,
      level: realm.recommendedLevel,
      spriteType: bossTemplate.spriteType
    }
  ];

  // 20 guaranteed walkable add packs across the 120x120 world (final 4 are Vanguard Elites)
  const FIELD_SPAWNS = bigMap.mobSpawns;

  FIELD_SPAWNS.forEach((pos, idx) => {
    const templateId = realm.normalMobTemplateIds[idx % realm.normalMobTemplateIds.length];
    const tmpl = ENEMY_TEMPLATES[templateId] || ENEMY_TEMPLATES['frog-keroro'];
    const isVanguardElite = idx >= 16;
    const mobLevel = isVanguardElite
      ? Math.max(1, realm.recommendedLevel - 1)
      : Math.max(1, realm.recommendedLevel - 3);
    const scaledMob = scaleEnemyStatsByLevel({
      baseHp: tmpl.maxHp,
      baseAtk: tmpl.atk,
      baseMatk: tmpl.matk,
      baseDef: tmpl.def,
      level: mobLevel,
      role: isVanguardElite ? 'ELITE' : 'NORMAL',
    });
    enemies.push({
      id: `mob-${realm.id}-${idx + 1}`,
      templateId: tmpl.id,
      name: isVanguardElite ? `Elite ${tmpl.name}` : tmpl.name,
      element: tmpl.element,
      x: pos.x,
      y: pos.y,
      currentHp: scaledMob.maxHp,
      maxHp: scaledMob.maxHp,
      isBoss: false,
      level: mobLevel,
      spriteType: tmpl.spriteType
    });
  });

  // 4 Corner Guardians positioned at the 4 corners of the 120x120 map (drop exclusive 5★ Corner Swords!)
  bigMap.cornerSpawns.forEach((pos, cIdx) => {
    const templateId = realm.normalMobTemplateIds[cIdx % realm.normalMobTemplateIds.length];
    const tmpl = ENEMY_TEMPLATES[templateId] || ENEMY_TEMPLATES['thorn-wolf'];
    const scaledCorner = scaleEnemyStatsByLevel({
      baseHp: tmpl.maxHp,
      baseAtk: tmpl.atk,
      baseMatk: tmpl.matk,
      baseDef: tmpl.def,
      level: realm.recommendedLevel,
      role: 'CORNER',
    });
    enemies.push({
      id: `mob-corner-${realm.id}-${cIdx + 1}`,
      templateId: tmpl.id,
      name: `Corner Warden ${tmpl.name}`,
      element: tmpl.element,
      x: pos.x,
      y: pos.y,
      currentHp: scaledCorner.maxHp,
      maxHp: scaledCorner.maxHp,
      isBoss: false,
      level: realm.recommendedLevel,
      isCornerGuardian: true,
      spriteType: tmpl.spriteType,
    });
  });

  return enemies;
}

const STARTER_WEAPON_ID_SET = new Set<string>(Object.values(STARTER_LOADOUTS).flat());

const INITIAL_ENEMIES: OverworldEnemy[] = generateRealmEnemies('whispering-glade');

const getInitialScreenSize = (): ScreenDisplayMode => {
  if (typeof window === 'undefined') return 'EXPANDED';
  try {
    const saved = localStorage.getItem('pentavow_screen_mode') as ScreenDisplayMode;
    if (saved && ['COMPACT', 'STANDARD', 'EXPANDED', 'FULL'].includes(saved)) {
      return saved;
    }
  } catch (e) {
    // Ignore storage issues
  }
  if (window.innerWidth >= 1024) return 'EXPANDED';
  if (window.innerWidth >= 640) return 'STANDARD';
  return 'COMPACT';
};

function getInitialProfile(): PlayerProfile {
  // Check if auth cookie or Google session has an account
  const authCookie = typeof window !== 'undefined' ? readAuthCookie() : null;
  const initialInventory: Weapon[] = [];
  const initialEquipped: string[] = [];

  const hunterTag = authCookie?.hunterTag || generateUniqueHunterTag(authCookie?.accountUser?.username);
  const initialName = 'Valerius';

  return {
    name: initialName,
    hunterTag,
    currentJob: 'WARRIOR',
    jobs: {
      // 1. Martial Path
      WARRIOR: { level: 1, exp: 0 },
      GUARDIAN: { level: 1, exp: 0 },
      BERSERKER: { level: 1, exp: 0 },
      ROGUE: { level: 1, exp: 0 },
      ASSASSIN: { level: 1, exp: 0 },
      HUNTER: { level: 1, exp: 0 },
      // 2. Arcane Path
      MAGE: { level: 1, exp: 0 },
      ARCHMAGE: { level: 1, exp: 0 },
      WARLOCK: { level: 1, exp: 0 },
      DEATH_KNIGHT: { level: 1, exp: 0 },
      DEMON_HUNTER: { level: 1, exp: 0 },
      // 3. Divine & Primal Path
      PRIEST: { level: 1, exp: 0 },
      PALADIN: { level: 1, exp: 0 },
      DRUID: { level: 1, exp: 0 },
      SHAMAN: { level: 1, exp: 0 },
      MONK: { level: 1, exp: 0 },
      EVOKER: { level: 1, exp: 0 },
      // Legacy Aliases
      VANGUARD: { level: 1, exp: 0 },
      SPELLWEAVER: { level: 1, exp: 0 },
      LIGHTBEARER: { level: 1, exp: 0 },
      SHADOWBLADE: { level: 1, exp: 0 },
    },
    gold: 2500,
    tesseraShards: 500, // starting currency for gacha pulls!
    heroFeathers: 200, // astral summoning feather currency
    unlockedParts: { ...DEFAULT_UNLOCKED_PARTS },
    unlockedSkins: { ...DEFAULT_UNLOCKED_SKINS },
    equippedSkins: { ...DEFAULT_EQUIPPED_SKINS },
    inventory: initialInventory,
    weaponUpgrades: {},
    materials: {
      'mat-slime-essence': 8,
      'mat-thorn-fang': 4,
      'mat-gale-feather': 2,
      'mat-abyssal-core': 1,
    },
    questProgress: {
      'q-slime-cleanse': 0,
      'q-thorn-hunt': 0,
      'q-dungeon-trial': 0,
      'q-boss-calamity': 0,
    },
    questSecondaryProgress: {},
    completedQuests: [],
    customization: {
      hairstyle: 'spiky',
      hairColor: '#ef4444',
      skinTone: '#fed7aa',
      eyeStyle: 'determined',
      eyeColor: '#3b82f6',
      outfit: 'outfit_novice',
      cape: 'none',
      accessory: 'none',
      aura: 'none',
      title: 'Novice Hunter',
    },
    settings: {
      masterVolume: 80,
      sfxVolume: 85,
      bgmVolume: 65,
      screenShake: true,
      damageTextMode: 'ALL',
      controlMode: 'JOYSTICK',
      screenSize: getInitialScreenSize(),
      performanceMode: 'AUTO',
      lowDataCoop: false,
    },
    equippedWeaponIds: initialEquipped,
    defeatedRealmBosses: {},
    lootPity: { bossClears: 0, cornerClears: 0 },
    equippedTitleId: 'title-novice-hunter',
    unlockedTitleIds: ['title-novice-hunter'],
    claimedAchievementIds: ['title-novice-hunter'],
    achievementStats: {},
    hasCompletedOnboarding: false,
    noviceGuide: {
      currentStep: 1,
      completedSteps: [],
      claimedSteps: [],
      isMinimized: false,
      isCompleted: false,
    },
    pvpStats: {
      elo: 1000,
      wins: 0,
      losses: 0,
      honorCoins: 0,
      rankTier: 'INITIATE',
      winStreak: 0,
      bestWinStreak: 0,
      claimedRankTiers: ['INITIATE'],
      matchHistory: [],
    },
    x: 1452,
    y: 2628, // Spacious South Safe Haven courtyard spawn
  };
}

export interface GameState {
  player: PlayerProfile;
  currentHp: number; // player's current HP
  maxHp: number;
  currentRealmId: string;
  view: 'OVERWORLD' | 'BATTLE';
  activeTab: 'MAP' | 'EQUIP' | 'JOBS' | 'SUMMON';
  equipSubTab?: 'EQUIP' | 'FORGE';
  activeBattleId: string | null;
  battles: Record<string, BattleInstance>;
  aiHunters: AIHunter[];
  enemies: OverworldEnemy[];
  autoBattle: boolean;
  isInSafeHaven: boolean;
  dropInNotifications: string[];
  uiModalKeys?: string[];
  lastVictoryLoot?: VictoryLootSummary | null;
}

// Global Singleton State & Listeners
let state: GameState = loadInitialState();
const listeners = new Set<() => void>();

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let isResettingSave = false;
let hpRegenAccumulator = 0;

/**
 * Recomputes maxHp from profile (weapons, Mythic +11..+15, job passives, titles)
 * and keeps store.currentHp plus any active battle player combatant synchronized.
 */
function syncMaxHpAndCombatant(addPositiveDelta = true) {
  const prevMax = Math.max(100, state.maxHp || 100);
  const nextMax = calculateMaxHp(state.player);
  state.maxHp = nextMax;
  if (addPositiveDelta && nextMax > prevMax) {
    state.currentHp += nextMax - prevMax;
  }
  state.currentHp = Math.max(1, Math.min(nextMax, Math.round(state.currentHp)));

  const activeBattle = state.activeBattleId ? state.battles[state.activeBattleId] : null;
  const playerPart = activeBattle?.participants?.find(p => p && p.isPlayer);
  if (playerPart) {
    playerPart.maxHp = nextMax;
    playerPart.hp = Math.max(0, Math.min(nextMax, state.currentHp));
    playerPart.isDead = playerPart.hp <= 0;
  }
}

export function flushSaveState() {
  if (isResettingSave) return;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    const payload = JSON.stringify({
      updatedAt: Date.now(),
      player: state.player,
      currentRealmId: state.currentRealmId,
    });

    // 1. Primary local save
    localStorage.setItem(STORAGE_KEY, payload);

    // 2. Account-partitioned local save if logged into a registered Pentavow account
    const acct = getAccountState();
    if (acct.mode === 'account' && acct.user?.username) {
      const partKey = getPartitionedSaveKey(acct.user.username);
      localStorage.setItem(partKey, payload);
    }

    // 3. Resilient Cookie Save Digest (keeps game state alive even if cookies or localStorage are reset)
    saveStateDigestCookie(state.player, state.currentRealmId, acct.user?.username);

    // 4. Remote Cloud Save Sync (for registered/logged-in accounts)
    scheduleCloudUpload(state.player, state.currentRealmId);
  } catch (e) {
    console.error('Failed to save state', e);
  }
}

function saveState(immediate = false) {
  if (immediate) {
    flushSaveState();
    return;
  }
  if (!saveTimer) {
    saveTimer = setTimeout(() => {
      saveTimer = null;
      flushSaveState();
    }, 450);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    flushSaveState();
  });
}

function notify(immediateSave = false) {
  listeners.forEach(listener => listener());
  saveState(immediateSave);
}

export interface ComputedPlayerStats {
  level: number;
  maxHp: number;
  atk: number;
  matk: number;
  def: number;
  mdef: number;
  critRate: number;
  critDamageBonus: number;
  healPowerBonus: number;
}

/**
 * Single source of truth for level-scaled player stats (Max Lv. 60),
 * incorporating job growth, equipped weapon bonuses, upgrade scaling, and job passives.
 */
export function calculatePlayerStats(profile: PlayerProfile): ComputedPlayerStats {
  const jobDef = JOB_DEFINITIONS[profile.currentJob] || JOB_DEFINITIONS['WARRIOR'];
  const level = Math.max(1, Math.min(MAX_JOB_LEVEL, profile.jobs?.[profile.currentJob]?.level || 1));
  const lvlDelta = level - 1;

  const hpScale = 1 + lvlDelta * 0.05;
  const offScale = 1 + lvlDelta * 0.045;
  const defScale = 1 + lvlDelta * 0.04;

  let maxHp = Math.round(jobDef.baseHp * hpScale + lvlDelta * 85);
  let atk = Math.round(jobDef.baseAtk * offScale + lvlDelta * 6);
  let matk = Math.round(jobDef.baseMatk * offScale + lvlDelta * 6);
  let def = Math.round(jobDef.baseDef * defScale + lvlDelta * 5);
  let mdef = Math.round(jobDef.baseMdef * defScale + lvlDelta * 5);
  let critRate = Math.min(0.85, jobDef.baseCrit + lvlDelta * 0.0025);
  let critDamageBonus = 0;
  let healPowerBonus = 0;

  const equippedWeapons = (profile.equippedWeaponIds || [])
    .map(id => WEAPON_MAP[id])
    .filter(Boolean);

  equippedWeapons.forEach(w => {
    const upg = profile.weaponUpgrades?.[w.id] || 0;
    const isOverforgedMythic = Boolean(w.isMythic && upg > 10);
    const statMult = isOverforgedMythic
      ? 0.4 + 10 * 0.06 + (upg - 10) * 0.10 + lvlDelta * 0.01
      : 0.4 + upg * 0.06 + lvlDelta * 0.01;
    atk += Math.floor(w.baseAtk * statMult);
    matk += Math.floor(w.baseMatk * statMult);
    if (isOverforgedMythic) {
      maxHp += (upg - 10) * 140;
      if (upg >= 12) critRate += 0.04;
      if (upg >= 15) critRate += 0.05;
    }
    if (w.critBonus) critRate += w.critBonus * 0.1;
    if (upg >= 5) critRate += 0.03;
  });

  // Sum cross-class percentage passives additively so unlocking all jobs scales cleanly without exponential cliffs
  let hpBonusPct = 0;
  let atkBonusPct = 0;
  let matkBonusPct = 0;
  let defBonusPct = 0;
  let mdefBonusPct = 0;

  Object.entries(profile.jobs || {}).forEach(([jType, prog]) => {
    const defItem = JOB_DEFINITIONS[jType as JobType];
    if (defItem && defItem.unlockedLevelPassive) {
      const p = defItem.unlockedLevelPassive(Math.min(MAX_JOB_LEVEL, prog?.level || 1));
      if (p) {
        if (p.stat === 'Max HP') hpBonusPct += p.bonus;
        if (p.stat === 'ATK') atkBonusPct += p.bonus;
        if (p.stat === 'MATK') matkBonusPct += p.bonus;
        if (p.stat === 'DEF') defBonusPct += p.bonus;
        if (p.stat === 'MDEF') mdefBonusPct += p.bonus;
        if (p.stat === 'Crit Rate') critRate += p.bonus / 100;
        if (p.stat === 'Crit DMG') critDamageBonus += p.bonus / 100;
        if (p.stat === 'Heal Power') healPowerBonus += p.bonus / 100;
      }
    }
  });

  maxHp = Math.floor(maxHp * (1 + hpBonusPct / 100));
  atk = Math.floor(atk * (1 + atkBonusPct / 100));
  matk = Math.floor(matk * (1 + matkBonusPct / 100));
  def = Math.floor(def * (1 + defBonusPct / 100));
  mdef = Math.floor(mdef * (1 + mdefBonusPct / 100));

  // Apply Static Collection + Equipped Title bonuses additively on top of base+weapon stats
  const titleMods = getTitleStatModifiers(profile);
  maxHp = Math.floor(maxHp * (1 + (titleMods.hpPct || 0) / 100));
  atk = Math.floor(atk * (1 + (titleMods.atkPct || 0) / 100));
  matk = Math.floor(matk * (1 + (titleMods.matkPct || 0) / 100));
  def = Math.floor(def * (1 + (titleMods.defPct || 0) / 100));
  mdef = Math.floor(mdef * (1 + (titleMods.mdefPct || 0) / 100));
  critRate += (titleMods.critPct || 0) / 100;
  critDamageBonus += (titleMods.critDmgPct || 0) / 100;

  return {
    level,
    maxHp: Math.max(100, maxHp),
    atk: Math.max(10, atk),
    matk: Math.max(10, matk),
    def: Math.max(10, def),
    mdef: Math.max(10, mdef),
    critRate: Math.min(0.9, Math.max(0.01, critRate)),
    critDamageBonus,
    healPowerBonus,
  };
}

function calculateMaxHp(profile: PlayerProfile): number {
  return calculatePlayerStats(profile).maxHp;
}

function loadInitialState(): GameState {
  try {
    const authCookie = typeof window !== 'undefined' ? readAuthCookie() : null;
    const partKey = getPartitionedSaveKey(authCookie?.accountUser?.username);

    let saved = (typeof localStorage !== 'undefined' && authCookie?.mode === 'account' && authCookie.accountUser?.username ? localStorage.getItem(partKey) : null)
      || (typeof localStorage !== 'undefined' ? (localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY)) : null);

    let parsed: any = null;
    if (saved) {
      try {
        parsed = JSON.parse(saved);
      } catch {
        parsed = null;
      }
    }

    // Cookie recovery fallback if localStorage was cleared or empty
    if (!parsed?.player && typeof window !== 'undefined') {
      const digest = readStateDigestCookie();
      if (digest) {
        const fallbackProfile = getInitialProfile();
        fallbackProfile.name = digest.heroName || fallbackProfile.name;
        fallbackProfile.hunterTag = digest.hunterTag || fallbackProfile.hunterTag;
        if (digest.currentJob && fallbackProfile.jobs[digest.currentJob as JobType]) {
          fallbackProfile.currentJob = digest.currentJob as JobType;
          fallbackProfile.jobs[digest.currentJob as JobType].level = digest.level || 1;
        }
        fallbackProfile.gold = digest.gold || 2500;
        fallbackProfile.tesseraShards = digest.tesseraShards || 500;
        parsed = {
          player: fallbackProfile,
          currentRealmId: digest.currentRealmId || 'whispering-glade',
        };
      }
    }

    if (parsed && parsed.player) {
      // Ensure player has a unique hunter tag
      if (!parsed.player.hunterTag) {
        parsed.player.hunterTag = authCookie?.hunterTag || generateUniqueHunterTag(authCookie?.accountUser?.username);
      }
      // Validate and sanitize parsed
      if (parsed.player) {
        if (!parsed.player.completedQuests) {
          parsed.player.completedQuests = [];
        }
        if (!parsed.player.questSecondaryProgress) {
          parsed.player.questSecondaryProgress = {};
        }
        const completedQuestSet = new Set<string>(parsed.player.completedQuests);

        // Restore strictly weapons actually owned in saved inventory (Quest Artifacts & Mythics still require quest completion)
        const invMap = new Map<string, Weapon>();
        if (Array.isArray(parsed.player.inventory)) {
          parsed.player.inventory.forEach((w: Weapon) => {
            if (!WEAPON_MAP[w.id]) return;
            if (QUEST_LOCKED_WEAPON_ID_SET.has(w.id)) {
              const reqQid = WEAPON_TO_QUEST_ID[w.id];
              if (!reqQid || !completedQuestSet.has(reqQid)) return;
            }
            invMap.set(w.id, WEAPON_MAP[w.id]);
          });
        }
        parsed.player.inventory = Array.from(invMap.values());
        if (Array.isArray(parsed.player.equippedWeaponIds)) {
          parsed.player.equippedWeaponIds = parsed.player.equippedWeaponIds.filter(
            (wid: string) => invMap.has(wid)
          );
        } else {
          parsed.player.equippedWeaponIds = [];
        }

        if (!parsed.player.weaponUpgrades) {
          parsed.player.weaponUpgrades = {};
        }
        if (!parsed.player.materials) {
          parsed.player.materials = {
            'mat-slime-essence': 8,
            'mat-thorn-fang': 4,
            'mat-gale-feather': 2,
            'mat-abyssal-core': 1,
          };
        }
        if (!parsed.player.questProgress) {
          parsed.player.questProgress = {
            'q-slime-cleanse': 1,
            'q-thorn-hunt': 0,
            'q-dungeon-trial': 0,
            'q-boss-calamity': 0,
          };
        }
        if (!parsed.player.completedQuests) {
          parsed.player.completedQuests = [];
        }
        if (!parsed.player.defeatedRealmBosses) {
          parsed.player.defeatedRealmBosses = {};
        }
        if (!parsed.player.lootPity) {
          parsed.player.lootPity = { bossClears: 0, cornerClears: 0 };
        }
        if (parsed.player.hasCompletedOnboarding === undefined) {
          parsed.player.hasCompletedOnboarding = true;
        }
        if (!parsed.player.noviceGuide) {
          parsed.player.noviceGuide = {
            currentStep: 1,
            completedSteps: [],
            claimedSteps: [],
            isMinimized: false,
            isCompleted: false,
          };
        }
        if (parsed.player.heroFeathers === undefined) {
          parsed.player.heroFeathers = 200;
        }
        if (typeof parsed.player.name !== 'string' || !parsed.player.name.trim()) {
          parsed.player.name = 'Hero';
        }
        if (typeof parsed.player.gold !== 'number' || !Number.isFinite(parsed.player.gold)) {
          parsed.player.gold = 2500;
        }
        if (typeof parsed.player.tesseraShards !== 'number' || !Number.isFinite(parsed.player.tesseraShards)) {
          parsed.player.tesseraShards = 500;
        }
        if (!parsed.player.pvpStats) {
          parsed.player.pvpStats = {
            elo: 1000,
            wins: 0,
            losses: 0,
            honorCoins: 0,
            rankTier: 'INITIATE',
            winStreak: 0,
            bestWinStreak: 0,
            claimedRankTiers: ['INITIATE'],
            matchHistory: [],
          };
        } else {
          parsed.player.pvpStats.winStreak = parsed.player.pvpStats.winStreak || 0;
          parsed.player.pvpStats.bestWinStreak = parsed.player.pvpStats.bestWinStreak || 0;
          parsed.player.pvpStats.claimedRankTiers = parsed.player.pvpStats.claimedRankTiers || ['INITIATE'];
        }
        if (!parsed.player.achievementStats) parsed.player.achievementStats = {};
        if (!parsed.player.unlockedTitleIds) parsed.player.unlockedTitleIds = ['title-novice-hunter'];
        if (!parsed.player.claimedAchievementIds) parsed.player.claimedAchievementIds = ['title-novice-hunter'];
        const resolvedTitle = resolveEquippedTitle(parsed.player);
        parsed.player.equippedTitleId = resolvedTitle.id;
        if (!parsed.player.customization) {
          parsed.player.customization = {
            outfit: 'outfit_knight',
            hairstyle: 'anime_spiky',
            eyeStyle: 'anime_heroic',
            hairColor: 'amber',
            cape: 'none',
            accessory: 'none',
            aura: 'none',
            title: resolvedTitle.label,
          };
        } else {
          parsed.player.customization.title = resolvedTitle.label;
        }
        if (parsed.player.customization?.title === 'Sanctuary Pioneer' && !parsed.player.unlockedTitleIds.includes('title-sanctuary-pioneer')) {
          parsed.player.unlockedTitleIds.push('title-sanctuary-pioneer');
        }
        TITLE_DEFINITIONS.forEach(td => {
          if (td.shopHonorCost === undefined && getTitleProgressValue(parsed.player, td.id) >= td.targetCount) {
            if (!parsed.player.unlockedTitleIds.includes(td.id)) {
              parsed.player.unlockedTitleIds.push(td.id);
            }
          }
        });
        if (typeof parsed.player.x !== 'number' || !Number.isFinite(parsed.player.x)) {
          parsed.player.x = 1452;
        }
        if (typeof parsed.player.y !== 'number' || !Number.isFinite(parsed.player.y)) {
          parsed.player.y = 2628;
        }
        if (!parsed.player.unlockedSkins) {
          parsed.player.unlockedSkins = { ...DEFAULT_UNLOCKED_SKINS };
        } else {
          // Guarantee all default class skins are always unlocked
          Object.keys(DEFAULT_UNLOCKED_SKINS).forEach(id => {
            parsed.player.unlockedSkins[id] = true;
          });
        }
        const validSkinFolders = new Set(ALL_HERO_SKINS.map(s => s.folderName));
        if (!parsed.player.equippedSkins) {
          parsed.player.equippedSkins = { ...DEFAULT_EQUIPPED_SKINS };
        } else {
          (Object.keys(parsed.player.equippedSkins) as JobType[]).forEach(job => {
            const folder = parsed.player.equippedSkins[job];
            if (folder && !validSkinFolders.has(folder)) {
              parsed.player.equippedSkins[job] = DEFAULT_EQUIPPED_SKINS[job];
            }
          });
        }
        if (!parsed.player.unlockedParts) {
          parsed.player.unlockedParts = { ...DEFAULT_UNLOCKED_PARTS };
        } else {
          // Ensure all categories exist
          parsed.player.unlockedParts = {
            OUTFIT: parsed.player.unlockedParts.OUTFIT || [...DEFAULT_UNLOCKED_PARTS.OUTFIT],
            HAIRSTYLE: parsed.player.unlockedParts.HAIRSTYLE || [...DEFAULT_UNLOCKED_PARTS.HAIRSTYLE],
            CAPE: parsed.player.unlockedParts.CAPE || [...DEFAULT_UNLOCKED_PARTS.CAPE],
            ACCESSORY: parsed.player.unlockedParts.ACCESSORY || [...DEFAULT_UNLOCKED_PARTS.ACCESSORY],
            AURA: parsed.player.unlockedParts.AURA || [...DEFAULT_UNLOCKED_PARTS.AURA],
          };
        }
        if (!parsed.player.customization) {
          parsed.player.customization = {
            hairstyle: 'spiky',
            hairColor: '#ef4444',
            skinTone: '#fed7aa',
            eyeStyle: 'determined',
            eyeColor: '#3b82f6',
            outfit: 'outfit_novice',
            cape: 'none',
            accessory: 'none',
            aura: 'none',
            title: 'Novice Hunter',
          };
        } else {
          if (!parsed.player.customization.outfit) parsed.player.customization.outfit = 'outfit_novice';
          if (!parsed.player.customization.cape) parsed.player.customization.cape = 'none';
          if (!parsed.player.customization.accessory) parsed.player.customization.accessory = 'none';
          if (!parsed.player.customization.aura) parsed.player.customization.aura = 'none';
          if (!parsed.player.customization.eyeColor) parsed.player.customization.eyeColor = '#3b82f6';
        }
        if (!parsed.player.settings) {
          parsed.player.settings = {
            masterVolume: 80,
            sfxVolume: 85,
            bgmVolume: 65,
            screenShake: true,
            damageTextMode: 'ALL',
            controlMode: 'JOYSTICK',
            screenSize: getInitialScreenSize(),
            performanceMode: 'AUTO',
            lowDataCoop: false,
          };
        } else {
          if (!parsed.player.settings.screenSize) {
            parsed.player.settings.screenSize = getInitialScreenSize();
          }
          if (!parsed.player.settings.performanceMode) {
            parsed.player.settings.performanceMode = 'AUTO';
          }
          if (parsed.player.settings.lowDataCoop === undefined) {
            parsed.player.settings.lowDataCoop = false;
          }
        }

        // Ensure all 17 classes exist in player.jobs
        if (!parsed.player.jobs) {
          parsed.player.jobs = {};
        }
        const allJobKeys: JobType[] = [
          'WARRIOR', 'GUARDIAN', 'BERSERKER', 'ROGUE', 'ASSASSIN', 'HUNTER',
          'MAGE', 'ARCHMAGE', 'WARLOCK', 'DEATH_KNIGHT', 'DEMON_HUNTER',
          'PRIEST', 'PALADIN', 'DRUID', 'SHAMAN', 'MONK', 'EVOKER',
          'VANGUARD', 'SPELLWEAVER', 'LIGHTBEARER', 'SHADOWBLADE'
        ];
        allJobKeys.forEach(jk => {
          const existing = parsed.player.jobs[jk];
          if (!existing) {
            parsed.player.jobs[jk] = { level: 1, exp: 0 };
          } else {
            const clampedLv = Math.max(1, Math.min(MAX_JOB_LEVEL, Math.floor(existing.level || 1)));
            parsed.player.jobs[jk] = {
              level: clampedLv,
              exp: clampedLv >= MAX_JOB_LEVEL ? 0 : Math.max(0, Math.floor(existing.exp || 0)),
            };
          }
        });
        if (parsed.player.currentJob === 'VANGUARD' || !parsed.player.currentJob) {
          parsed.player.currentJob = 'WARRIOR';
          parsed.player.jobs['WARRIOR'] = { level: 10, exp: 120 };
        }

        // Migrate any legacy part identifiers
        const legacyHeroine = ['f', 'e', 'h', '_heroine'].join('');
        const legacyRoyal = ['f', 'e', 'h', '_royal'].join('');
        const legacyOwl = ['acc_', 'f', 'e', 'h', '_owl'].join('');

        if (parsed.player.customization) {
          if ((parsed.player.customization as any).hairstyle === legacyHeroine) parsed.player.customization.hairstyle = 'anime_heroine';
          if ((parsed.player.customization as any).eyeStyle === legacyRoyal) parsed.player.customization.eyeStyle = 'anime_royal';
          if ((parsed.player.customization as any).accessory === legacyOwl) parsed.player.customization.accessory = 'acc_spirit_kitsune';
        }
        if (parsed.player.unlockedParts) {
          if (parsed.player.unlockedParts.HAIRSTYLE?.includes(legacyHeroine as any)) {
            parsed.player.unlockedParts.HAIRSTYLE = parsed.player.unlockedParts.HAIRSTYLE.map((h: any) => h === legacyHeroine ? 'anime_heroine' : h);
          }
          if (parsed.player.unlockedParts.ACCESSORY?.includes(legacyOwl as any)) {
            parsed.player.unlockedParts.ACCESSORY = parsed.player.unlockedParts.ACCESSORY.map((a: any) => a === legacyOwl ? 'acc_spirit_kitsune' : a);
          }
        }

        const maxHp = calculateMaxHp(parsed.player);
        const realmId = parsed.currentRealmId || 'whispering-glade';
        const initMap = getBigMapForRealm(realmId);
        if (!isBoxWalkable(parsed.player.x, parsed.player.y, 7, 7, initMap.grid, initMap.cols, initMap.rows)) {
          const snap = findNearestWalkableTile(
            Math.floor(parsed.player.x / MAP_TILE_SIZE),
            Math.floor(parsed.player.y / MAP_TILE_SIZE),
            initMap.grid,
            initMap.cols,
            initMap.rows,
            16
          );
          parsed.player.x = snap.tx * MAP_TILE_SIZE + 12;
          parsed.player.y = snap.ty * MAP_TILE_SIZE + 12;
        }
        const loadedState: GameState = {
          player: parsed.player,
          currentHp: maxHp,
          maxHp: maxHp,
          currentRealmId: realmId,
          view: 'OVERWORLD',
          activeTab: 'MAP',
          equipSubTab: 'EQUIP',
          activeBattleId: null,
          battles: {},
          aiHunters: INITIAL_AI_HUNTERS,
          enemies: generateRealmEnemies(realmId),
          autoBattle: false,
          isInSafeHaven: true,
          dropInNotifications: [],
          lastVictoryLoot: null,
        };
        soundManager.setVolumes(
          parsed.player.settings.masterVolume ?? 80,
          parsed.player.settings.sfxVolume ?? 85,
          parsed.player.settings.bgmVolume ?? 65
        );
        syncPerformanceSettings(parsed.player.settings);
        return loadedState;
      }
    }
  } catch (e) {
    console.error('Failed to load save state', e);
  }

  const initialPlayer = getInitialProfile();
  syncPerformanceSettings(initialPlayer.settings);
  const maxHp = calculateMaxHp(initialPlayer);
  return {
    player: initialPlayer,
    currentHp: maxHp,
    maxHp: maxHp,
    currentRealmId: 'whispering-glade',
    view: 'OVERWORLD',
    activeTab: 'MAP',
    equipSubTab: 'EQUIP',
    activeBattleId: null,
    battles: {},
    aiHunters: INITIAL_AI_HUNTERS,
    enemies: INITIAL_ENEMIES,
          autoBattle: false,
          isInSafeHaven: true,
          dropInNotifications: [],
          lastVictoryLoot: null,
        };
      }

// Helpers to create combatants
export function createPlayerCombatant(profile: PlayerProfile, currentHp: number): Combatant {
  const stats = calculatePlayerStats(profile);
  const equippedWeapons = (profile.equippedWeaponIds || [])
    .map(id => WEAPON_MAP[id])
    .filter(Boolean);

  const cooldowns: Record<string, number> = {};
  const ether: Record<string, number> = {};
  equippedWeapons.forEach(w => {
    cooldowns[w.id] = 0;
    ether[w.id] = 0;
  });

  return {
    id: 'player-combatant',
    name: profile.name,
    isPlayer: true,
    job: profile.currentJob,
    hp: Math.max(0, Math.min(stats.maxHp, currentHp)),
    maxHp: stats.maxHp,
    atk: stats.atk,
    matk: stats.matk,
    def: stats.def,
    mdef: stats.mdef,
    critRate: stats.critRate,
    critDamageBonus: stats.critDamageBonus,
    healPowerBonus: stats.healPowerBonus,
    threat: 0,
    equippedWeapons,
    cooldowns,
    ether,
    buffs: [],
    autoAttackTimer: 0,
    isDead: false,
    avatarSeed: 0
  };
}

export function createAICombatant(ai: AIHunter): Combatant {
  const jobDef = JOB_DEFINITIONS[ai.job] || JOB_DEFINITIONS['WARRIOR'];
  const level = Math.max(1, Math.min(MAX_JOB_LEVEL, ai.level || 1));
  const lvlDelta = level - 1;
  const maxHp = Math.round(jobDef.baseHp * (1 + lvlDelta * 0.045) + lvlDelta * 75);
  const atk = Math.round(jobDef.baseAtk * (1 + lvlDelta * 0.04) + lvlDelta * 5);
  const matk = Math.round(jobDef.baseMatk * (1 + lvlDelta * 0.04) + lvlDelta * 5);
  const def = Math.round(jobDef.baseDef * (1 + lvlDelta * 0.035) + lvlDelta * 4);
  const mdef = Math.round(jobDef.baseMdef * (1 + lvlDelta * 0.035) + lvlDelta * 4);
  const critRate = Math.min(0.75, jobDef.baseCrit + lvlDelta * 0.002);

  const equippedWeapons = (ai.equippedWeaponIds || [])
    .map(id => WEAPON_MAP[id])
    .filter(Boolean);

  const cooldowns: Record<string, number> = {};
  const ether: Record<string, number> = {};
  equippedWeapons.forEach(w => {
    cooldowns[w.id] = 0;
    ether[w.id] = 20;
  });

  return {
    id: ai.id,
    name: ai.name,
    isPlayer: false,
    job: ai.job,
    hp: maxHp,
    maxHp,
    atk,
    matk,
    def,
    mdef,
    critRate,
    threat: 0,
    equippedWeapons,
    cooldowns,
    ether,
    buffs: [],
    autoAttackTimer: Math.random() * 1.5,
    isDead: false,
    avatarSeed: ai.avatarSeed
  };
}

export function createEnemyCombatant(
  templateId: string,
  currentHp?: number,
  level?: number,
  roleOverride?: EnemyScaleRole
): EnemyCombatant {
  const tmpl = ENEMY_TEMPLATES[templateId] || ENEMY_TEMPLATES['moss-slime'];
  const effectiveLevel = Math.max(1, Math.min(MAX_JOB_LEVEL, level || (tmpl.isBoss ? 15 : 5)));
  const role: EnemyScaleRole = roleOverride || (tmpl.isBoss ? 'BOSS' : 'NORMAL');
  const scaled = scaleEnemyStatsByLevel({
    baseHp: tmpl.maxHp,
    baseAtk: tmpl.atk,
    baseMatk: tmpl.matk,
    baseDef: tmpl.def,
    level: effectiveLevel,
    role,
  });
  const finalMaxHp = currentHp && currentHp > scaled.maxHp ? currentHp : scaled.maxHp;

  return {
    id: `enemy-${Date.now()}-${Math.random()}`,
    templateId: tmpl.id,
    name: tmpl.name,
    element: tmpl.element,
    hp: currentHp ?? finalMaxHp,
    maxHp: finalMaxHp,
    atk: scaled.atk,
    matk: scaled.matk,
    def: scaled.def,
    isBoss: tmpl.isBoss,
    level: effectiveLevel,
    size: tmpl.size,
    spriteType: tmpl.spriteType,
    attackTimer: 0,
    threatTable: {},
    buffs: []
  };
}

export const gameActions = {
  getState(): GameState {
    return state;
  },

  setPlayerName(newName: string) {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const parts = trimmed.split('#');
    const cleanName = parts[0].trim().slice(0, 16) || 'Hero';
    state.player.name = cleanName;
    if (parts.length > 1 && /^\d{4}$/.test(parts[1].trim())) {
      state.player.hunterTag = parts[1].trim();
    } else if (!state.player.hunterTag) {
      state.player.hunterTag = generateUniqueHunterTag();
    }
    // Update player combatant in all active battles
    Object.values(state.battles).forEach(b => {
      const p = b.participants.find(part => part.isPlayer);
      if (p) p.name = cleanName;
    });
    saveState(true);
    notify(true);
  },


  setPlayerPosition(x: number, y: number) {
    const bigMap = getBigMapForRealm(state.currentRealmId);
    const resolved = resolveEntityMove(state.player.x, state.player.y, x, y, bigMap.grid, bigMap.cols, bigMap.rows, 7);
    state.player.x = resolved.x;
    state.player.y = resolved.y;

    // Check Safe Haven (Spacious south courtyard on 120x120 map: x 900..1980, y 2320..2830)
    const inSafe = resolved.y >= 2320 && resolved.y <= 2830 && resolved.x >= 900 && resolved.x <= 1980;
    state.isInSafeHaven = inSafe;

    if (inSafe && state.currentHp < state.maxHp) {
      state.currentHp = state.maxHp; // Instant full heal in sanctuary!
    }

    notify();
  },

  spawnWildEnemy(enemy: OverworldEnemy) {
    if (!state.enemies.some(e => e.id === enemy.id)) {
      state.enemies = [...state.enemies, enemy];
      notify();
    }
  },

  syncAchievements(notifyOnUnlock = true): string[] {
    if (!state.player.unlockedTitleIds) state.player.unlockedTitleIds = ['title-novice-hunter'];
    if (!state.player.claimedAchievementIds) state.player.claimedAchievementIds = ['title-novice-hunter'];
    const newlyUnlocked: string[] = [];

    TITLE_DEFINITIONS.forEach(def => {
      if (state.player.unlockedTitleIds!.includes(def.id)) return;
      if (def.shopHonorCost !== undefined) return;
      if (getTitleProgressValue(state.player, def.id) >= def.targetCount) {
        state.player.unlockedTitleIds!.push(def.id);
        newlyUnlocked.push(def.id);
        if (notifyOnUnlock) {
          gameActions.addNotification(`🏅 TITLE UNLOCKED: [${def.label}]! Check Hunter Passport to claim & equip!`, 3400);
        }
      }
    });

    if (newlyUnlocked.length > 0) {
      const prevMax = state.maxHp;
      state.maxHp = calculateMaxHp(state.player);
      if (state.maxHp > prevMax) state.currentHp += state.maxHp - prevMax;
    }
    return newlyUnlocked;
  },

  equipTitle(titleId: string): boolean {
    const def = TITLE_MAP[titleId];
    if (!def) return false;
    this.syncAchievements(false);
    if (!state.player.unlockedTitleIds?.includes(titleId)) return false;
    state.player.equippedTitleId = def.id;
    state.player.customization.title = def.label;
    const prevMax = state.maxHp;
    state.maxHp = calculateMaxHp(state.player);
    state.currentHp = Math.min(state.maxHp, Math.max(1, state.currentHp + Math.max(0, state.maxHp - prevMax)));
    this.addNotification(`👑 Equipped Title: [${def.label}]!`, 2200);
    notify(true);
    return true;
  },

  claimAchievementReward(titleId: string): boolean {
    const def = TITLE_MAP[titleId];
    if (!def) return false;
    this.syncAchievements(false);
    if (!state.player.unlockedTitleIds?.includes(titleId)) return false;
    if (!state.player.claimedAchievementIds) state.player.claimedAchievementIds = [];
    if (state.player.claimedAchievementIds.includes(titleId)) return false;

    state.player.claimedAchievementIds.push(titleId);
    if (def.reward.gold) state.player.gold += def.reward.gold;
    if (def.reward.shards) state.player.tesseraShards += def.reward.shards;
    if (def.reward.heroFeathers) state.player.heroFeathers = (state.player.heroFeathers || 0) + def.reward.heroFeathers;
    if (def.reward.honorCoins && state.player.pvpStats) {
      state.player.pvpStats.honorCoins += def.reward.honorCoins;
    }
    if (def.reward.materials) {
      if (!state.player.materials) state.player.materials = {};
      def.reward.materials.forEach(m => {
        state.player.materials[m.id] = (state.player.materials[m.id] || 0) + m.count;
      });
    }
    this.addNotification(`🎁 Claimed [${def.label}] Achievement Bounty!`, 2600);
    notify(true);
    return true;
  },

  recordPvpMatch(
    result: 'VICTORY' | 'DEFEAT',
    opponent: { name: string; job: JobType; elo: number; isLivePeer?: boolean },
    options?: { parries?: number }
  ) {
    if (!state.player.pvpStats) {
      state.player.pvpStats = {
        elo: 1000,
        wins: 0,
        losses: 0,
        honorCoins: 0,
        rankTier: 'INITIATE',
        winStreak: 0,
        bestWinStreak: 0,
        claimedRankTiers: ['INITIATE'],
        matchHistory: [],
      };
    }
    const stats = state.player.pvpStats;
    const titleMods = getTitleStatModifiers(state.player);
    const honorMult = 1 + (titleMods.honorBonusPct || 0) / 100;

    let winStreak = stats.winStreak || 0;
    let streakBonusCoins = 0;
    let streakEloBonus = 0;
    let firstWinBonusCoins = 0;
    const todayKey = new Date().toISOString().slice(0, 10);

    let eloDelta = 0;
    let earnedCoins = 0;
    if (result === 'VICTORY') {
      stats.wins += 1;
      winStreak += 1;
      stats.winStreak = winStreak;
      stats.bestWinStreak = Math.max(stats.bestWinStreak || 0, winStreak);
      streakEloBonus = winStreak >= 3 ? Math.min(15, winStreak * 3) : 0;
      streakBonusCoins = winStreak >= 2 ? Math.min(60, (winStreak - 1) * 15) : 0;
      if (stats.lastFirstWinDate !== todayKey) {
        stats.lastFirstWinDate = todayKey;
        firstWinBonusCoins = 75;
      }
      const liveBonus = opponent.isLivePeer ? 10 : 0;
      eloDelta = 25 + streakEloBonus + liveBonus;
      earnedCoins = Math.round((50 + streakBonusCoins + firstWinBonusCoins + (opponent.isLivePeer ? 35 : 0)) * honorMult);
    } else {
      stats.losses += 1;
      stats.winStreak = 0;
      eloDelta = stats.elo <= 1200 ? -8 : -16;
      earnedCoins = Math.round((opponent.isLivePeer ? 25 : 15) * honorMult);
    }

    stats.elo = Math.max(1000, stats.elo + eloDelta);
    stats.honorCoins += earnedCoins;

    let newTier: NonNullable<PlayerProfile['pvpStats']>['rankTier'] = 'INITIATE';
    if (stats.elo >= 2000) newTier = 'GRANDMASTER';
    else if (stats.elo >= 1800) newTier = 'SHOGUN';
    else if (stats.elo >= 1600) newTier = 'DAIMYO';
    else if (stats.elo >= 1400) newTier = 'RONIN';
    else if (stats.elo >= 1200) newTier = 'BUSHI';
    stats.rankTier = newTier;

    if (!stats.claimedRankTiers) stats.claimedRankTiers = ['INITIATE'];
    let rankUpCoins = 0;
    if (!stats.claimedRankTiers.includes(newTier)) {
      stats.claimedRankTiers.push(newTier);
      rankUpCoins = newTier === 'GRANDMASTER' ? 300 : newTier === 'SHOGUN' ? 200 : newTier === 'DAIMYO' ? 150 : 100;
      stats.honorCoins += rankUpCoins;
      gameActions.addNotification(`🎖️ PROMOTED TO ${newTier}! +${rankUpCoins} Honor Coins!`, 3200);
    }

    if (!stats.matchHistory) stats.matchHistory = [];
    stats.matchHistory.unshift({
      opponentName: opponent.name,
      opponentJob: opponent.job,
      result,
      eloChange: eloDelta,
      timestamp: Date.now(),
    });
    if (stats.matchHistory.length > 20) stats.matchHistory.pop();

    if (!state.player.achievementStats) state.player.achievementStats = {};
    if (options?.parries) {
      state.player.achievementStats.pvpParries = (state.player.achievementStats.pvpParries || 0) + options.parries;
    }
    this.syncAchievements(true);

    if (result === 'VICTORY') {
      const streakTag = winStreak >= 2 ? ` • ${winStreak}x Streak!` : '';
      const firstWinTag = firstWinBonusCoins > 0 ? ' • +First Win!' : '';
      gameActions.addNotification(`🏆 Colosseum Victory! +${eloDelta} ELO & +${earnedCoins} Honor Coins${streakTag}${firstWinTag}`, 2600);
    } else {
      gameActions.addNotification(`⚔️ Colosseum Defeat. ${eloDelta} ELO (+${earnedCoins} Honor Coins)`, 2200);
    }

    saveState(true);
    notify(true);
    return {
      eloDelta,
      earnedCoins,
      streakBonusCoins,
      firstWinBonusCoins,
      rankUpCoins,
      newTier,
      winStreak: stats.winStreak || 0,
    };
  },

  purchaseHonorItem(itemId: string): { success: boolean; message: string } {
    const item = HONOR_SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return { success: false, message: 'Unknown quartermaster item.' };
    if (!state.player.pvpStats) return { success: false, message: 'No arena profile found.' };
    if (state.player.pvpStats.honorCoins < item.cost) {
      return { success: false, message: `Need ${item.cost} Honor Coins!` };
    }

    if (item.kind === 'TITLE' && item.titleId) {
      if (state.player.unlockedTitleIds?.includes(item.titleId)) {
        return { success: false, message: 'Title already unlocked!' };
      }
      state.player.pvpStats.honorCoins -= item.cost;
      if (!state.player.unlockedTitleIds) state.player.unlockedTitleIds = ['title-novice-hunter'];
      state.player.unlockedTitleIds.push(item.titleId);
      const tDef = TITLE_MAP[item.titleId];
      if (tDef) {
        state.player.equippedTitleId = tDef.id;
        state.player.customization.title = tDef.label;
      }
      state.maxHp = calculateMaxHp(state.player);
      this.addNotification(`👑 Purchased & Equipped Title: [${tDef?.label || 'Colosseum Champion'}]!`, 3000);
      notify(true);
      return { success: true, message: `Unlocked & equipped [${tDef?.label}]!` };
    }

    state.player.pvpStats.honorCoins -= item.cost;
    let msg = `Purchased ${item.name}!`;
    if (item.kind === 'SHARDS') {
      state.player.tesseraShards += item.amount || 250;
      msg = `+${item.amount || 250} Astral Shards added!`;
    } else if (item.kind === 'FEATHERS') {
      state.player.heroFeathers = (state.player.heroFeathers || 0) + (item.amount || 8);
      msg = `+${item.amount || 8} Hero Feathers added!`;
    } else if (item.kind === 'MATERIAL' && item.matId) {
      if (!state.player.materials) state.player.materials = {};
      state.player.materials[item.matId] = (state.player.materials[item.matId] || 0) + (item.amount || 1);
      msg = `+${item.amount || 1} ${CRAFTING_MATERIALS[item.matId]?.name || item.matId}!`;
    } else if (item.kind === 'CRATE_4' || item.kind === 'CRATE_5') {
      const targetRarity = item.kind === 'CRATE_5' ? 5 : 4;
      const ownedIds = new Set(state.player.inventory.map(w => w.id));
      const allowedCats = JOB_DEFINITIONS[state.player.currentJob]?.allowedWeapons || [];
      const eligible = ALL_WEAPONS.filter(
        w => !w.isMythic && !QUEST_LOCKED_WEAPON_ID_SET.has(w.id) && w.rarity === targetRarity
      );
      const unownedClass = eligible.filter(w => !ownedIds.has(w.id) && allowedCats.includes(w.category));
      const unownedAny = eligible.filter(w => !ownedIds.has(w.id));
      const pool = unownedClass.length > 0 ? unownedClass : unownedAny.length > 0 ? unownedAny : eligible;
      if (pool.length > 0) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        if (!ownedIds.has(picked.id)) {
          state.player.inventory.push(picked);
          if (
            state.player.equippedWeaponIds.length < 5 &&
            allowedCats.includes(picked.category) &&
            !state.player.equippedWeaponIds.includes(picked.id)
          ) {
            state.player.equippedWeaponIds.push(picked.id);
          }
          msg = `Forged ${picked.name} [${picked.rarity}★]!`;
        } else {
          const dupShards = targetRarity === 5 ? 350 : 200;
          const dupGold = targetRarity === 5 ? 900 : 500;
          state.player.tesseraShards += dupShards;
          state.player.gold += dupGold;
          msg = `Duplicate Vault: +${dupShards} Shards & +${dupGold} Gold!`;
        }
      }
      this.syncAchievements(true);
    }

    this.addNotification(`🏅 Quartermaster: ${msg}`, 2600);
    notify(true);
    return { success: true, message: msg };
  },


  addNotification(msg: string, durationMs: number = 1800) {
    state.dropInNotifications = [...state.dropInNotifications.slice(-2), msg];
    notify();
    setTimeout(() => {
      state.dropInNotifications = state.dropInNotifications.filter(n => n !== msg);
      notify();
    }, durationMs);
  },

  clearNotification(msg?: string) {
    if (msg) {
      state.dropInNotifications = state.dropInNotifications.filter(n => n !== msg);
    } else {
      state.dropInNotifications = [];
    }
    notify();
  },

  setUiModalActive(key: string, active: boolean) {
    const cur = new Set(state.uiModalKeys || []);
    const has = cur.has(key);
    if (active && !has) {
      cur.add(key);
      state.uiModalKeys = Array.from(cur);
      listeners.forEach(l => l());
    } else if (!active && has) {
      cur.delete(key);
      state.uiModalKeys = Array.from(cur);
      listeners.forEach(l => l());
    }
  },


  setActiveTab(tab: 'MAP' | 'EQUIP' | 'JOBS' | 'SUMMON', subTab?: 'EQUIP' | 'FORGE') {
    state.activeTab = tab;
    if (tab === 'EQUIP' && subTab) {
      state.equipSubTab = subTab;
    }
    notify();
  },


  setEquipSubTab(subTab: 'EQUIP' | 'FORGE') {
    state.equipSubTab = subTab;
    notify();
  },


  healPlayerFull() {
    state.currentHp = state.maxHp;
    notify();
  },

  syncPlayerHp(hp: number) {
    const clamped = Math.max(0, Math.min(state.maxHp, Math.round(hp)));
    const activeBattle = state.activeBattleId ? state.battles[state.activeBattleId] : null;
    const playerPart = activeBattle?.participants?.find(p => p && p.isPlayer);
    if (playerPart) {
      playerPart.maxHp = state.maxHp;
      playerPart.hp = clamped;
      playerPart.isDead = clamped <= 0;
    }
    if (state.currentHp !== clamped) {
      state.currentHp = clamped;
      notify();
    }
  },


  setView(view: 'OVERWORLD' | 'BATTLE') {
    state.view = view;
    notify();
  },


  changeRealm(realmId: string, customCoords?: { x: number; y: number }): boolean {
    const realm = getRealmById(realmId);
    if (!realm) return false;

    if (realm.id !== state.currentRealmId) {
      const currentBossDefeated = Boolean(state.player.defeatedRealmBosses?.[state.currentRealmId]);
      if (!currentBossDefeated) {
        const curRealm = getRealmById(state.currentRealmId);
        const curBossName = ENEMY_TEMPLATES[curRealm.bossTemplateId]?.name || 'Realm Boss';
        gameActions.addNotification(
          `⚔️ Map Sealed! Defeat ${curBossName} in ${curRealm.name} before leaving!`,
          2600
        );
        return false;
      }

      const playerLevel = getEffectivePlayerLevel(state.player);
      const reqLevel = getRealmRequiredLevel(realm.id);
      if (!isRealmUnlocked(realm.id, playerLevel)) {
        gameActions.addNotification(
          `🔒 Realm Locked! Reach Lv. ${reqLevel} to enter ${realm.name} (Your Lv: ${playerLevel}).`,
          2400
        );
        return false;
      }
    }

    state.currentRealmId = realm.id;
    state.player.x = customCoords ? customCoords.x : realm.spawnCoords.x;
    state.player.y = customCoords ? customCoords.y : realm.spawnCoords.y;
    state.isInSafeHaven = state.player.y >= 2350;
    state.currentHp = state.maxHp;

    // Reset overworld enemies to this realm's specific boss and mobs
    state.enemies = generateRealmEnemies(realm.id);

    // Relocate wandering AI hunters near the safe zone on guaranteed walkable tiles
    aiPaths.clear();
    const bigMap = getBigMapForRealm(realm.id);
    state.aiHunters.forEach((ai, idx) => {
      ai.state = 'WANDERING';
      ai.currentBattleId = undefined;
      const rawX = realm.spawnCoords.x + (idx - 2) * 48;
      const rawY = realm.spawnCoords.y - 72 + (idx % 2) * 28;
      const snap = findNearestWalkableTile(
        Math.floor(rawX / MAP_TILE_SIZE),
        Math.floor(rawY / MAP_TILE_SIZE),
        bigMap.grid,
        bigMap.cols,
        bigMap.rows,
        8
      );
      ai.x = snap.tx * MAP_TILE_SIZE + 12;
      ai.y = snap.ty * MAP_TILE_SIZE + 12;
      ai.targetX = ai.x;
      ai.targetY = ai.y;
    });

    // Clear active overworld battles from prior realm
    Object.keys(state.battles).forEach(bId => {
      const b = state.battles[bId];
      if (!b.isDungeon) {
        delete state.battles[bId];
      }
    });

    if (state.view === 'BATTLE' && state.activeBattleId && !state.battles[state.activeBattleId]?.isDungeon) {
      state.view = 'OVERWORLD';
      state.activeBattleId = null;
    }

    gameActions.addNotification(`Traveled to: [${realm.name}]!`, 1800);
    saveState();
    notify();
    return true;
  },


  toggleAutoBattle() {
    state.autoBattle = !state.autoBattle;
    notify();
  },


  switchJob(newJob: JobType): boolean {
    if (state.player.currentJob === newJob) return true;

    // Class Mastery rule: switching before mastering (Lv. 10) resets the new job to Lv. 1
    // and carries no mastery bonus; hard lock below Lv. 5.
    const currentProg = state.player.jobs[state.player.currentJob];
    const currentLvl = currentProg ? currentProg.level : 1;
    const jobDef = JOB_DEFINITIONS[newJob] || JOB_DEFINITIONS['WARRIOR'];
    if (currentLvl < 5) {
      gameActions.addNotification(`Class Locked: Reach Lv. 5 in ${jobDef.name} before switching! (Current: Lv. ${currentLvl})`, 1800);
      return false;
    }
    const isMastered = currentLvl >= CLASS_MASTERY_LEVEL;
    if (!isMastered) {
      gameActions.addNotification(`Heads up: switching before Lv. ${CLASS_MASTERY_LEVEL} resets the new class to Lv. 1 and drops mastery bonuses!`, 2500);
    }

    state.player.currentJob = newJob;
    if (!isMastered) {
      // Switching before mastery resets the new job to Lv. 1
      state.player.jobs[newJob] = { level: 1, exp: 0 };
    } else if (!state.player.jobs[newJob]) {
      state.player.jobs[newJob] = { level: 1, exp: 0 };
    }

    const allowed = jobDef.allowedWeapons;
    const ownedIds = new Set(state.player.inventory.map(w => w.id));

    const filtered = state.player.equippedWeaponIds.filter(id => {
      const w = WEAPON_MAP[id];
      return w && ownedIds.has(id) && allowed.includes(w.category);
    });

    if (filtered.length === 0) {
      const ownedStarter = (STARTER_LOADOUTS[newJob] || STARTER_LOADOUTS['WARRIOR'] || []).filter(id =>
        ownedIds.has(id)
      );
      const fallbackOwned = state.player.inventory
        .filter(w => allowed.includes(w.category))
        .map(w => w.id);
      state.player.equippedWeaponIds = [...ownedStarter, ...fallbackOwned]
        .filter((id, i, arr) => arr.indexOf(id) === i)
        .slice(0, 5);
    } else {
      state.player.equippedWeaponIds = filtered;
    }

    state.maxHp = calculateMaxHp(state.player);
    state.currentHp = state.maxHp;
    const mythicSword = MYTHIC_WEAPON_BY_JOB[newJob];
    const hasMythic = mythicSword ? ownedIds.has(mythicSword.id) : true;
    gameActions.addNotification(
      hasMythic
        ? `Class Advanced: ${jobDef.name} (${jobDef.jpName})!`
        : `Class Advanced: ${jobDef.name} — Complete Bounty Quests to forge its Artifact & ✦ Mythic Blade!`,
      2200
    );
    notify();
    return true;
  },

  equipWeapon(weaponId: string, slotIndex: number) {
    const weapon = WEAPON_MAP[weaponId];
    if (!weapon) return;
    const allowed = JOB_DEFINITIONS[state.player.currentJob].allowedWeapons;
    if (!allowed.includes(weapon.category)) return;

    const list = [...state.player.equippedWeaponIds];
    // Remove if already equipped in another slot
    const existingIdx = list.indexOf(weaponId);
    if (existingIdx !== -1) {
      list.splice(existingIdx, 1);
    }

    if (slotIndex >= list.length) {
      list.push(weaponId);
    } else {
      list[slotIndex] = weaponId;
    }

    state.player.equippedWeaponIds = list.slice(0, 5);
    syncMaxHpAndCombatant(true);
    notify();
  },


  unequipWeapon(slotIndex: number) {
    const list = [...state.player.equippedWeaponIds];
    if (slotIndex < 0 || slotIndex >= list.length) return;
    list.splice(slotIndex, 1);
    state.player.equippedWeaponIds = list;
    syncMaxHpAndCombatant(false);
    notify();
  },


  addRewards(gold: number, exp: number, shards: number) {
    state.player.gold += gold;
    state.player.tesseraShards += shards;

    // Award EXP to current job (capped strictly at MAX_JOB_LEVEL = 60)
    const curProg = state.player.jobs[state.player.currentJob] || { level: 1, exp: 0 };
    const startLevel = Math.min(MAX_JOB_LEVEL, Math.max(1, curProg.level || 1));
    let newExp = startLevel >= MAX_JOB_LEVEL ? 0 : Math.max(0, (curProg.exp || 0) + exp);
    let newLevel = startLevel;

    while (newLevel < MAX_JOB_LEVEL && newExp >= (EXP_TABLE[newLevel] || 999999)) {
      newExp -= EXP_TABLE[newLevel];
      newLevel += 1;
    }
    if (newLevel >= MAX_JOB_LEVEL) {
      newLevel = MAX_JOB_LEVEL;
      newExp = 0;
    }

    state.player.jobs[state.player.currentJob] = {
      level: newLevel,
      exp: newExp
    };

    const prevMaxHp = state.maxHp;
    const stats = calculatePlayerStats(state.player);
    state.maxHp = stats.maxHp;
    if (newLevel > startLevel) {
      const hpGain = Math.max(0, state.maxHp - prevMaxHp);
      state.currentHp = state.maxHp;
      const curJobName = JOB_DEFINITIONS[state.player.currentJob]?.name || state.player.currentJob;
      gameActions.addNotification(
        newLevel >= MAX_JOB_LEVEL
          ? `👑 MAX LEVEL! ${curJobName} reached Lv. ${MAX_JOB_LEVEL}! (${stats.maxHp.toLocaleString()} HP, ${stats.atk} ATK, ${stats.def} DEF)`
          : `✨ LEVEL UP! ${curJobName} Lv. ${newLevel} (+${hpGain} HP · ${stats.atk} ATK · ${stats.def} DEF)`,
        3000
      );
    } else {
      state.currentHp = Math.min(state.currentHp + Math.floor(exp * 2), state.maxHp);
    }
    const activeBattle = state.activeBattleId ? state.battles[state.activeBattleId] : null;
    const playerPart = activeBattle?.participants?.find(p => p && p.isPlayer);
    if (playerPart) {
      playerPart.maxHp = state.maxHp;
      playerPart.hp = state.currentHp;
      playerPart.isDead = state.currentHp <= 0;
    }
    notify();
  },


  updateCustomization(customization: Partial<PlayerProfile['customization']>) {
    state.player.customization = {
      ...state.player.customization,
      ...customization
    };
    notify();
  },


  updateSettings(settings: Partial<PlayerProfile['settings']>) {
    state.player.settings = {
      ...state.player.settings,
      ...settings
    };
    if (settings.masterVolume !== undefined || settings.sfxVolume !== undefined || settings.bgmVolume !== undefined) {
      soundManager.setVolumes(
        state.player.settings.masterVolume ?? 80,
        state.player.settings.sfxVolume ?? 85,
        state.player.settings.bgmVolume ?? 65
      );
    }
    if (settings.screenSize) {
      try {
        localStorage.setItem('pentavow_screen_mode', settings.screenSize);
      } catch (e) {
        // ignore storage issues
      }
    }
    syncPerformanceSettings(state.player.settings);
    notify();
  },

  cycleScreenSize() {
    const order: ScreenDisplayMode[] = ['COMPACT', 'STANDARD', 'EXPANDED', 'FULL'];
    const cur = state.player.settings.screenSize || 'EXPANDED';
    const nextIdx = (order.indexOf(cur) + 1) % order.length;
    const next = order[nextIdx];
    this.updateSettings({ screenSize: next });
    return next;
  },

  completeHeroOnboarding(heroName: string, chosenJob: 'WARRIOR' | 'MAGE' | 'PRIEST') {
    const raw = heroName.trim();
    const parts = raw.split('#');
    const cleanName = parts[0].trim().slice(0, 16) || 'Hero';
    state.player.name = cleanName;
    if (parts.length > 1 && /^\d{4}$/.test(parts[1].trim())) {
      state.player.hunterTag = parts[1].trim();
    } else if (!state.player.hunterTag) {
      state.player.hunterTag = generateUniqueHunterTag();
    }
    state.player.currentJob = chosenJob;
    if (!state.player.jobs[chosenJob]) {
      state.player.jobs[chosenJob] = { level: 1, exp: 0 };
    }

    const starterWeaponByJob: Record<'WARRIOR' | 'MAGE' | 'PRIEST', string> = {
      WARRIOR: 'w-iron-greatsword',
      MAGE: 'w-apprentice-wand',
      PRIEST: 'w-prayer-beads',
    };
    const starterWeaponDef = WEAPON_MAP[starterWeaponByJob[chosenJob]];
    if (starterWeaponDef && !state.player.inventory.some(w => w.id === starterWeaponDef.id)) {
      state.player.inventory.push(starterWeaponDef);
    }

    const jobDef = JOB_DEFINITIONS[chosenJob];
    const allowed = jobDef.allowedWeapons;
    const ownedIds = new Set(state.player.inventory.map(w => w.id));
    const starterIds = [starterWeaponByJob[chosenJob], ...(STARTER_LOADOUTS[chosenJob] || [])].filter(id => ownedIds.has(id));
    const fallbackIds = state.player.inventory
      .filter(w => allowed.includes(w.category))
      .map(w => w.id);
    state.player.equippedWeaponIds = [...starterIds, ...fallbackIds]
      .filter((id, i, arr) => arr.indexOf(id) === i)
      .slice(0, 5);

    state.player.hasCompletedOnboarding = true;
    state.maxHp = calculateMaxHp(state.player);
    state.currentHp = state.maxHp;
    notify(true);
  },

  completeNoviceStep(stepNum: number) {
    if (!state.player.noviceGuide) {
      state.player.noviceGuide = {
        currentStep: 1,
        completedSteps: [],
        claimedSteps: [],
        isMinimized: false,
        isCompleted: false,
      };
    }
    const guide = state.player.noviceGuide;
    if (guide.isCompleted) return;
    if (!guide.completedSteps.includes(stepNum)) {
      guide.completedSteps.push(stepNum);
      const stepDef = NOVICE_GUIDE_STEPS.find(s => s.step === stepNum);
      if (stepDef) {
        gameActions.addNotification(`Novice Goal Complete: ${stepDef.title}! Tap [Claim] for ${stepDef.rewardLabel}`, 2800);
      }
      notify();
    }
  },

  claimNoviceReward(stepNum: number) {
    if (!state.player.noviceGuide) return;
    const guide = state.player.noviceGuide;
    if (guide.claimedSteps.includes(stepNum)) return;
    if (!guide.completedSteps.includes(stepNum)) return;

    const stepDef = NOVICE_GUIDE_STEPS.find(s => s.step === stepNum);
    if (!stepDef) return;

    guide.claimedSteps.push(stepNum);

    if (stepDef.rewardType === 'GOLD') {
      state.player.gold += stepDef.rewardAmount;
    } else if (stepDef.rewardType === 'SHARDS') {
      state.player.tesseraShards += stepDef.rewardAmount;
    } else if (stepDef.rewardType === 'FEATHERS') {
      state.player.heroFeathers = (state.player.heroFeathers || 0) + stepDef.rewardAmount;
    } else if (stepDef.rewardType === 'MATERIAL') {
      state.player.materials['mat-slime-essence'] = (state.player.materials['mat-slime-essence'] || 0) + stepDef.rewardAmount;
    } else if (stepDef.rewardType === 'TITLE') {
      state.player.tesseraShards += stepDef.rewardAmount;
      state.player.customization.title = 'Sanctuary Pioneer';
      state.player.equippedTitleId = 'title-sanctuary-pioneer';
      if (!state.player.unlockedTitleIds) state.player.unlockedTitleIds = ['title-novice-hunter'];
      if (!state.player.unlockedTitleIds.includes('title-sanctuary-pioneer')) {
        state.player.unlockedTitleIds.push('title-sanctuary-pioneer');
      }
      state.maxHp = calculateMaxHp(state.player);
    }

    if (guide.currentStep === stepNum) {
      let nextStep = stepNum + 1;
      while (nextStep <= 6 && guide.claimedSteps.includes(nextStep)) {
        nextStep++;
      }
      guide.currentStep = nextStep;
      if (guide.claimedSteps.length >= 6) {
        guide.isCompleted = true;
      }
    }

    this.syncAchievements(false);
    gameActions.addNotification(`Claimed: ${stepDef.rewardLabel}!`, 2200);
    notify(true);
  },

  toggleNoviceGuide(minimized?: boolean) {
    if (!state.player.noviceGuide) {
      state.player.noviceGuide = {
        currentStep: 1,
        completedSteps: [],
        claimedSteps: [],
        isMinimized: false,
        isCompleted: false,
      };
    }
    state.player.noviceGuide.isMinimized = minimized !== undefined ? minimized : !state.player.noviceGuide.isMinimized;
    notify();
  },

  getLocalSaveUpdatedAt(): number {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      return Number.isFinite(parsed?.updatedAt) ? parsed.updatedAt : 0;
    } catch {
      return 0;
    }
  },

  importSaveData(playerData: PlayerProfile, realmId?: string) {
    const restoredPlayer: PlayerProfile = {
      ...playerData,
      hasCompletedOnboarding: true,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      updatedAt: Date.now(),
      player: restoredPlayer,
      currentRealmId: realmId || state.currentRealmId,
    }));
    const reloaded = loadInitialState();
    reloaded.player.hasCompletedOnboarding = true;
    state = reloaded;
    notify(true);
  },

  resetSaveData() {
    isResettingSave = true;
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem('tessera_auth_choice_v1');
      localStorage.removeItem('pentavow_auth_choice_v1');
      localStorage.removeItem('pentavow_auth_choice_v2');
      clearAllPentavowCookies();
    } catch {
      // Ignore
    }
    window.location.reload();
  },


  addPulledWeapons(newWeapons: Weapon[]) {
    const existingIds = new Set(state.player.inventory.map(w => w.id));
    const added: Weapon[] = [];
    let dupeGold = 0;
    let dupeShards = 0;
    let dupeAbyssalCores = 0;

    newWeapons.forEach(w => {
      if (existingIds.has(w.id)) {
        // Duplicate compensation (Mythic duplicates grant endgame Abyssal Cores!)
        if (w.isMythic) {
          dupeGold += 15000;
          dupeShards += 150;
          dupeAbyssalCores += 3;
          gameActions.addNotification(`✦ MYTHIC ECHO CONVERTED: ${w.name} (+15k Gold, +150 Shards, +3 Abyssal Cores)`, 3200);
        } else {
          dupeGold += w.rarity === 5 ? 5000 : w.rarity === 4 ? 1000 : 300;
          dupeShards += w.rarity === 5 ? 50 : w.rarity === 4 ? 15 : 5;
        }
      } else {
        existingIds.add(w.id);
        added.push(w);
        if (w.isMythic) {
          gameActions.addNotification(`✦ 1% MYTHIC SUMMONED: ${w.name} unlocked!`, 3600);
        }
      }
    });

    state.player.inventory = [...state.player.inventory, ...added];
    const allowedCats = JOB_DEFINITIONS[state.player.currentJob]?.allowedWeapons || [];
    added.forEach(w => {
      if (state.player.equippedWeaponIds.length < 5 && allowedCats.includes(w.category) && !state.player.equippedWeaponIds.includes(w.id)) {
        state.player.equippedWeaponIds.push(w.id);
      }
    });
    state.player.gold += dupeGold;
    state.player.tesseraShards += dupeShards;
    if (dupeAbyssalCores > 0) {
      state.player.materials['mat-abyssal-core'] = (state.player.materials['mat-abyssal-core'] || 0) + dupeAbyssalCores;
    }
    notify();
  },


  spendShards(amount: number): boolean {
    if (state.player.tesseraShards < amount) return false;
    state.player.tesseraShards -= amount;
    notify();
    return true;
  },

  spendFeathers(amount: number): boolean {
    if (state.player.heroFeathers < amount) return false;
    state.player.heroFeathers -= amount;
    notify();
    return true;
  },

  unlockPart(category: PartCategory, partId: string) {
    if (!state.player.unlockedParts[category]) {
      state.player.unlockedParts[category] = [];
    }
    if (!state.player.unlockedParts[category].includes(partId)) {
      state.player.unlockedParts[category] = [...state.player.unlockedParts[category], partId];
      notify();
    }
  },

  addPulledParts(newParts: CustomizationPart[]) {
    const results: { part: CustomizationPart; isNew: boolean; feathersGranted: number }[] = [];
    let dupeFeathers = 0;
    let dupeShards = 0;

    newParts.forEach(p => {
      const catList = state.player.unlockedParts[p.category] || [];
      const alreadyHas = catList.includes(p.id);

      if (alreadyHas) {
        // Astral Hero Feathers duplicate compensation!
        const feathers = p.rarity === 5 ? 100 : p.rarity === 4 ? 30 : 10;
        const shards = p.rarity === 5 ? 50 : p.rarity === 4 ? 15 : 5;
        dupeFeathers += feathers;
        dupeShards += shards;
        results.push({ part: p, isNew: false, feathersGranted: feathers });
      } else {
        // Unlock new part!
        state.player.unlockedParts[p.category] = [...catList, p.id];
        results.push({ part: p, isNew: true, feathersGranted: 0 });
      }
    });

    state.player.heroFeathers += dupeFeathers;
    state.player.tesseraShards += dupeShards;
    notify();
    return results;
  },

  equipSkin(job: JobType, skinFolderName: string) {
    if (!state.player.equippedSkins) {
      state.player.equippedSkins = {};
    }
    state.player.equippedSkins[job] = skinFolderName;
    notify();
  },


  addPulledSkins(newSkins: HeroSkin[]) {
    const results: { skin: HeroSkin; isNew: boolean; feathersGranted: number }[] = [];
    let dupeFeathers = 0;
    let dupeShards = 0;

    if (!state.player.unlockedSkins) {
      state.player.unlockedSkins = { ...DEFAULT_UNLOCKED_SKINS };
    }
    const unlocked = state.player.unlockedSkins;

    newSkins.forEach(skin => {
      const alreadyHas = !!unlocked[skin.id];
      if (alreadyHas) {
        // Astral Hero Feathers duplicate compensation
        const feathers = skin.rarity === 5 ? 120 : skin.rarity === 4 ? 40 : 15;
        const shards = skin.rarity === 5 ? 60 : skin.rarity === 4 ? 20 : 10;
        dupeFeathers += feathers;
        dupeShards += shards;
        results.push({ skin, isNew: false, feathersGranted: feathers });
      } else {
        unlocked[skin.id] = true;
        results.push({ skin, isNew: true, feathersGranted: 0 });
      }
    });

    state.player.heroFeathers += dupeFeathers;
    state.player.tesseraShards += dupeShards;
    notify();
    return results;
  },

  unlockSkinWithFeathers(skinId: string, cost: number): boolean {
    if (state.player.heroFeathers < cost) return false;
    if (!state.player.unlockedSkins) {
      state.player.unlockedSkins = { ...DEFAULT_UNLOCKED_SKINS };
    }
    state.player.heroFeathers -= cost;
    state.player.unlockedSkins[skinId] = true;
    notify();
    return true;
  },

  upgradeWeapon(weaponId: string): boolean {
    const weapon = WEAPON_MAP[weaponId];
    const maxLevel = getMaxWeaponUpgradeLevel(weapon?.isMythic);
    const curLevel = state.player.weaponUpgrades[weaponId] || 0;
    if (curLevel >= maxLevel) return false;

    const recipe = getWeaponUpgradeRecipe(curLevel, weapon?.isMythic);
    if (state.player.gold < recipe.goldCost) return false;
    if (state.player.tesseraShards < recipe.shardCost) return false;

    const hasAllMats = recipe.materials.every(
      req => (state.player.materials[req.matId] || 0) >= req.count
    );
    if (!hasAllMats) return false;

    // Deduct multi-resource cost
    state.player.gold -= recipe.goldCost;
    state.player.tesseraShards -= recipe.shardCost;
    recipe.materials.forEach(req => {
      state.player.materials[req.matId] = Math.max(0, (state.player.materials[req.matId] || 0) - req.count);
    });

    const nextLevel = curLevel + 1;
    state.player.weaponUpgrades[weaponId] = nextLevel;
    if (!state.player.achievementStats) state.player.achievementStats = {};
    state.player.achievementStats.maxForgeLevel = Math.max(
      state.player.achievementStats.maxForgeLevel || 0,
      nextLevel
    );
    this.syncAchievements(true);
    syncMaxHpAndCombatant(true);

    if (weapon?.isMythic && [3, 5, 7, 10, 12, 15].includes(nextLevel)) {
      const tierMsg =
        nextLevel === 3
          ? 'Crimson Flow (+15% Ether Gain)'
          : nextLevel === 5
          ? 'Sovereign Edge (+12% DMG Surge)'
          : nextLevel === 7
          ? 'Celestial Tempest (+12% Crit Rate)'
          : nextLevel === 10
          ? 'Pentavow Overdrive (35% Full Echo + Ether Refund)'
          : nextLevel === 12
          ? 'Astral Apotheosis (+22% DMG, +45% Crit DMG, +16% Haste)'
          : 'Sovereign Infinity (3.0x Stats, +35% DMG, 50% Full Overdrive!)';
      this.addNotification(`✦ MYTHIC ANVIL AWAKENING (+${nextLevel}): ${weapon.name} unlocked ${tierMsg}!`, 3500);
    } else if (weapon?.isMythic && nextLevel > 10) {
      this.addNotification(`✦ MYTHIC OVER-FORGE (+${nextLevel}): ${weapon.name} base power jumped +20%!`, 2800);
    }

    notify();
    return true;
  },

  buyMaterialWithShards(matId: string, quantity = 1): boolean {
    const qty = Math.max(1, Math.floor(quantity));
    const mat = CRAFTING_MATERIALS[matId];
    if (!mat) return false;
    const totalCost = mat.shardCost * qty;
    if (state.player.tesseraShards < totalCost) return false;

    state.player.tesseraShards -= totalCost;
    state.player.materials[matId] = (state.player.materials[matId] || 0) + qty;
    notify();
    return true;
  },

  dissolveWeapon(weaponId: string): DissolveYield | null {
    const idx = state.player.inventory.findIndex(w => w.id === weaponId);
    if (idx === -1) return null;
    const weapon = state.player.inventory[idx];
    if (weapon.isMythic) return null;
    if (state.player.equippedWeaponIds.includes(weaponId)) return null;
    if (state.player.inventory.length <= 1) return null;

    const upg = state.player.weaponUpgrades[weaponId] || 0;
    const yieldRes = getWeaponDissolveYield(weapon, upg);

    state.player.inventory.splice(idx, 1);
    delete state.player.weaponUpgrades[weaponId];

    state.player.gold += yieldRes.gold;
    state.player.tesseraShards += yieldRes.shards;
    if (!state.player.materials) state.player.materials = {};
    yieldRes.materials.forEach(({ matId, count }) => {
      state.player.materials[matId] = (state.player.materials[matId] || 0) + count;
    });

    const matNames = yieldRes.materials
      .map(({ matId, count }) => `+${count} ${CRAFTING_MATERIALS[matId]?.name || matId}`)
      .join(', ');
    this.addNotification(`🔥 Dissolved ${weapon.name}: ${matNames}, +${yieldRes.gold} Gold!`, 2800);
    notify();
    return yieldRes;
  },

  dissolveSpareLowRarityWeapons(): { count: number; totalYield: DissolveYield } | null {
    const equippedSet = new Set(state.player.equippedWeaponIds || []);
    const candidates = state.player.inventory.filter(
      w => !w.isMythic && !equippedSet.has(w.id) && w.rarity <= 2
    );
    // Always guarantee at least 1 weapon remains in inventory
    const maxAllowedToRemove = Math.max(0, state.player.inventory.length - 1);
    const toRemove = candidates.slice(0, maxAllowedToRemove);
    if (toRemove.length === 0) return null;

    const totalMatMap: Record<string, number> = {};
    let totalGold = 0;
    let totalShards = 0;
    const removeIds = new Set(toRemove.map(w => w.id));

    toRemove.forEach(w => {
      const upg = state.player.weaponUpgrades[w.id] || 0;
      const y = getWeaponDissolveYield(w, upg);
      totalGold += y.gold;
      totalShards += y.shards;
      y.materials.forEach(({ matId, count }) => {
        totalMatMap[matId] = (totalMatMap[matId] || 0) + count;
      });
      delete state.player.weaponUpgrades[w.id];
    });

    state.player.inventory = state.player.inventory.filter(w => !removeIds.has(w.id));
    state.player.gold += totalGold;
    state.player.tesseraShards += totalShards;
    if (!state.player.materials) state.player.materials = {};
    Object.entries(totalMatMap).forEach(([matId, count]) => {
      state.player.materials[matId] = (state.player.materials[matId] || 0) + count;
    });

    const totalYield: DissolveYield = {
      gold: totalGold,
      shards: totalShards,
      materials: Object.entries(totalMatMap).map(([matId, count]) => ({ matId, count })),
    };

    const matNames = totalYield.materials
      .map(({ matId, count }) => `+${count} ${CRAFTING_MATERIALS[matId]?.name || matId}`)
      .join(', ');
    this.addNotification(`🔥 Batch Dissolved ${toRemove.length} spare items: ${matNames}, +${totalGold} Gold!`, 3200);
    notify();
    return { count: toRemove.length, totalYield };
  },

  // Start a Multi-Wave Elemental Dungeon Raid
  startDungeonBattle(dungeonId: string, options?: { soloMode?: boolean }): boolean {
    const dungeon = DUNGEONS.find(d => d.id === dungeonId) || DUNGEONS[0];
    const playerJobLv = state.player.jobs?.[state.player.currentJob]?.level || 1;
    const minEntryLv = getDungeonMinEntryLevel(dungeon.recommendedLevel, dungeon.minLevel);
    if (playerJobLv < minEntryLv) {
      this.addNotification(
        `🔒 Reach Lv. ${minEntryLv} with ${state.player.currentJob} to enter ${dungeon.name} (Rec. Lv. ${dungeon.recommendedLevel})!`,
        3000
      );
      return false;
    }

    const wave = dungeon.waves[0];
    const battleId = `dungeon-${Date.now()}`;
    const waveLevel = Math.max(1, dungeon.recommendedLevel - 2);
    const enemyCombatant = createEnemyCombatant(
      wave.enemyTemplateId,
      undefined,
      waveLevel,
      wave.isBoss ? 'DUNGEON_BOSS' : 'ELITE'
    );
    enemyCombatant.name = wave.enemyName;
    enemyCombatant.element = wave.enemyElement;
    enemyCombatant.isBoss = wave.isBoss;
    enemyCombatant.level = waveLevel;
    enemyCombatant.spriteType = wave.spriteType;
    enemyCombatant.maxHp = Math.max(wave.enemyHp, enemyCombatant.maxHp);
    enemyCombatant.hp = enemyCombatant.maxHp;

    const playerCombatant = createPlayerCombatant(state.player, state.currentHp);
    const soloMode = Boolean(options?.soloMode);

    // Pick 1-2 AI hunters unless player explicitly chooses True Solo
    const availableAIs = soloMode ? [] : state.aiHunters.filter(h => h.state !== 'IN_BATTLE').slice(0, 2);
    const participants: Combatant[] = [playerCombatant];
    availableAIs.forEach(ai => {
      const aiCombatant = createAICombatant(ai);
      ai.state = 'IN_BATTLE';
      ai.currentBattleId = battleId;
      participants.push(aiCombatant);
    });

    if (enemyCombatant.isBoss && participants.length > 1) {
      enemyCombatant.maxHp = getScaledBossHp(enemyCombatant.maxHp, participants.length);
      enemyCombatant.hp = enemyCombatant.maxHp;
    }

    const bg = getBattlegroundForCombat(state.currentRealmId, wave.isBoss, wave.enemyElement);
    const battle: BattleInstance = {
      id: battleId,
      enemyId: `dungeon-mob-${wave.waveNumber}`,
      enemyName: wave.enemyName,
      enemyElement: wave.enemyElement,
      enemyHp: enemyCombatant.hp,
      enemyMaxHp: enemyCombatant.maxHp,
      isBoss: wave.isBoss,
      enemyLevel: dungeon.recommendedLevel,
      participants,
      mapX: 800,
      mapY: 200,
      active: true,
      combatLogs: [
        `Entered [${dungeon.name}] (Rec. Lv.${dungeon.recommendedLevel})! Wave 1/${dungeon.waves.length}: ${wave.enemyName}`,
        availableAIs.length > 0
          ? `Allies ${availableAIs.map(a => a.name).join(', ')} entered the raid!`
          : 'True Solo Hardcore Run (+25% EXP/Gold, +20% Shards & +5★/Relic Boost)!'
      ],
      enemy: enemyCombatant,
      background: bg,
      isDungeon: true,
      isTrueSolo: soloMode,
      dungeonId: dungeon.id,
      currentWave: 1,
      totalWaves: dungeon.waves.length
    };

    state.battles[battleId] = battle;
    state.activeBattleId = battleId;
    state.view = 'BATTLE';
    notify();
    return true;
  },


  advanceDungeonWave(battleId: string): boolean {
    const battle = state.battles[battleId];
    if (!battle || !battle.isDungeon || !battle.dungeonId) return false;
    const dungeon = DUNGEONS.find(d => d.id === battle.dungeonId);
    if (!dungeon) return false;

    const clearedWaveNum = battle.currentWave || 1;
    const nextWaveNum = clearedWaveNum + 1;
    if (nextWaveNum > dungeon.waves.length) {
      return false; // Rewards are granted cleanly on Victory claim in endBattle()
    }

    // Bank wave-clear bonus shards & cleared enemy family materials into the run cache
    const clearedTemplateId = battle.enemy?.templateId || dungeon.waves[clearedWaveNum - 1]?.enemyTemplateId || 'moss-slime';
    const waveFamily = getEnemyMaterialFamily(clearedTemplateId);
    const waveMatId = getMaterialIdForFamily(waveFamily);
    const waveMatCount = dungeon.recommendedLevel >= 35 ? 2 : 1;
    const baseWaveShards = Math.max(8, Math.round(dungeon.recommendedLevel * 0.6));
    const waveShards = battle.isTrueSolo ? Math.round(baseWaveShards * 1.5) : baseWaveShards;
    if (!battle.waveBonusMaterials) battle.waveBonusMaterials = {};
    battle.waveBonusMaterials[waveMatId] = (battle.waveBonusMaterials[waveMatId] || 0) + waveMatCount;
    battle.waveBonusShards = (battle.waveBonusShards || 0) + waveShards;
    const waveMatLabel = CRAFTING_MATERIALS[waveMatId]?.name || waveMatId;
    battle.combatLogs.push(
      `Wave ${clearedWaveNum} Cache Secured: +${waveShards} Shards & +${waveMatCount} ${waveMatLabel}!`
    );

    const nextWave = dungeon.waves[nextWaveNum - 1];
    const waveLevel = nextWave.isBoss
      ? dungeon.recommendedLevel
      : Math.max(1, dungeon.recommendedLevel - 1);
    const nextEnemyCombatant = createEnemyCombatant(
      nextWave.enemyTemplateId,
      undefined,
      waveLevel,
      nextWave.isBoss ? 'DUNGEON_BOSS' : 'ELITE'
    );
    nextEnemyCombatant.name = nextWave.enemyName;
    nextEnemyCombatant.element = nextWave.enemyElement;
    nextEnemyCombatant.isBoss = nextWave.isBoss;
    nextEnemyCombatant.level = waveLevel;
    nextEnemyCombatant.spriteType = nextWave.spriteType;
    nextEnemyCombatant.maxHp = Math.max(nextWave.enemyHp, nextEnemyCombatant.maxHp);
    nextEnemyCombatant.hp = nextEnemyCombatant.maxHp;

    battle.currentWave = nextWaveNum;
    battle.enemyName = nextWave.enemyName;
    battle.enemyElement = nextWave.enemyElement;
    battle.isBoss = nextWave.isBoss;
    battle.enemyLevel = waveLevel;

    if (nextEnemyCombatant.isBoss && battle.participants.length > 1) {
      nextEnemyCombatant.maxHp = getScaledBossHp(nextEnemyCombatant.maxHp, battle.participants.length);
      nextEnemyCombatant.hp = nextEnemyCombatant.maxHp;
    }
    battle.enemyMaxHp = nextEnemyCombatant.maxHp;
    battle.enemyHp = nextEnemyCombatant.hp;

    battle.enemy = nextEnemyCombatant;
    battle.background = getBattlegroundForCombat(state.currentRealmId, nextWave.isBoss, nextWave.enemyElement);

    // Heal party by 25% between waves (15% in True Solo)
    const waveHealPct = battle.isTrueSolo ? 0.15 : 0.25;
    battle.participants.forEach(p => {
      if (!p.isDead) {
        p.hp = Math.min(p.maxHp, p.hp + Math.floor(p.maxHp * waveHealPct));
      }
    });
    const playerPart = battle.participants.find(p => p.isPlayer);
    if (playerPart) {
      state.currentHp = Math.max(0, Math.min(state.maxHp, Math.round(playerPart.hp)));
    }

    battle.combatLogs.push(`Wave ${nextWaveNum}/${dungeon.waves.length} Inbound: [${nextWave.enemyName}] (Lv.${waveLevel})!`);
    notify();
    return true;
  },

  // Start a new battle from player engaging an overworld enemy
  startPlayerBattle(enemyId: string) {
    const enemy = state.enemies.find(e => e.id === enemyId);
    if (!enemy) return;

    // Check if enemy is already in a battle
    if (enemy.battleInstanceId && state.battles[enemy.battleInstanceId]) {
      this.playerJoinBattle(enemy.battleInstanceId);
      return;
    }

    const battleId = `battle-${Date.now()}`;
    const mobLevel = enemy.level || (enemy.isBoss ? getRealmById(state.currentRealmId)?.recommendedLevel || 5 : 5);
    const isElite = !enemy.isBoss && !enemy.isCornerGuardian && enemy.name.startsWith('Elite ');
    const role: EnemyScaleRole = enemy.isBoss
      ? 'BOSS'
      : enemy.isCornerGuardian
      ? 'CORNER'
      : isElite
      ? 'ELITE'
      : 'NORMAL';
    const enemyCombatant = createEnemyCombatant(enemy.templateId, enemy.currentHp, mobLevel, role);
    enemyCombatant.name = enemy.name;
    enemyCombatant.level = mobLevel;
    const playerCombatant = createPlayerCombatant(state.player, state.currentHp);
    const bg = getBattlegroundForCombat(state.currentRealmId, enemy.isBoss || Boolean(enemy.isCornerGuardian), enemy.element);

    const battle: BattleInstance = {
      id: battleId,
      enemyId: enemy.id,
      enemyName: enemy.name,
      enemyElement: enemy.element,
      enemyHp: enemyCombatant.hp,
      enemyMaxHp: enemyCombatant.maxHp,
      isBoss: enemy.isBoss,
      isCornerGuardian: Boolean(enemy.isCornerGuardian),
      isElite,
      enemyLevel: mobLevel,
      participants: [playerCombatant],
      mapX: enemy.x,
      mapY: enemy.y,
      active: true,
      combatLogs: [`${playerCombatant.name} engaged ${enemy.name} (Lv.${mobLevel})!`],
      enemy: enemyCombatant,
      background: bg
    };

    enemy.battleInstanceId = battleId;
    state.battles[battleId] = battle;
    state.activeBattleId = battleId;
    state.view = 'BATTLE';
    notify();
  },


  // Player clicks "Battle in Progress" drop-in marker
  playerJoinBattle(battleId: string) {
    const battle = state.battles[battleId];
    if (!battle || !battle.active) return;

    if (!Array.isArray(battle.participants)) battle.participants = [];
    if (!Array.isArray(battle.combatLogs)) battle.combatLogs = [];

    // Check if player already in
    const already = battle.participants.some(p => p && p.isPlayer);
    if (!already && battle.participants.length < 5) {
      const playerCombatant = createPlayerCombatant(state.player, state.currentHp);
      battle.participants.push(playerCombatant);

      if (battle.enemy && battle.enemy.isBoss) {
        const prevMax = Math.max(1, battle.enemy.maxHp || 1);
        const prevRatio = Math.max(0.05, Math.min(1, (battle.enemy.hp || prevMax) / prevMax));
        const tmpl = ENEMY_TEMPLATES[battle.enemy.templateId];
        const baseHp = tmpl ? tmpl.maxHp : prevMax;
        battle.enemy.maxHp = getScaledBossHp(baseHp, battle.participants.length);
        battle.enemy.hp = Math.max(1, Math.round(battle.enemy.maxHp * prevRatio));
        battle.enemyMaxHp = battle.enemy.maxHp;
        battle.enemyHp = battle.enemy.hp;
      }

      battle.combatLogs.push(`>> ${playerCombatant.name} joined the fray! (${battle.participants.length}/5)`);
      if (battle.combatLogs.length > 80) {
        battle.combatLogs.splice(0, battle.combatLogs.length - 80);
      }
    }

    state.activeBattleId = battleId;
    state.view = 'BATTLE';
    notify();
  },


  // AI hunter initiates battle with an enemy
  aiStartBattle(aiId: string, enemyId: string) {
    const ai = state.aiHunters.find(h => h.id === aiId);
    const enemy = state.enemies.find(e => e.id === enemyId);
    if (!ai || !enemy || ai.state === 'IN_BATTLE') return;

    // If enemy is already in battle, join it!
    if (enemy.battleInstanceId && state.battles[enemy.battleInstanceId]) {
      this.aiJoinBattle(aiId, enemy.battleInstanceId);
      return;
    }

    const battleId = `battle-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const mobLevel = enemy.level || (enemy.isBoss ? getRealmById(state.currentRealmId)?.recommendedLevel || 5 : 5);
    const isElite = !enemy.isBoss && !enemy.isCornerGuardian && enemy.name.startsWith('Elite ');
    const role: EnemyScaleRole = enemy.isBoss
      ? 'BOSS'
      : enemy.isCornerGuardian
      ? 'CORNER'
      : isElite
      ? 'ELITE'
      : 'NORMAL';
    const enemyCombatant = createEnemyCombatant(enemy.templateId, enemy.currentHp, mobLevel, role);
    enemyCombatant.name = enemy.name;
    const aiCombatant = createAICombatant(ai);
    const bg = getBattlegroundForCombat(state.currentRealmId, enemy.isBoss, enemy.element);

    const battle: BattleInstance = {
      id: battleId,
      enemyId: enemy.id,
      enemyName: enemy.name,
      enemyElement: enemy.element,
      enemyHp: enemy.currentHp,
      enemyMaxHp: enemy.maxHp,
      isBoss: enemy.isBoss,
      enemyLevel: mobLevel,
      participants: [aiCombatant],
      mapX: enemy.x,
      mapY: enemy.y,
      active: true,
      combatLogs: [`${ai.name} challenged ${enemy.name}!`],
      enemy: enemyCombatant,
      background: bg
    };

    enemy.battleInstanceId = battleId;
    ai.state = 'IN_BATTLE';
    ai.currentBattleId = battleId;
    state.battles[battleId] = battle;
    notify();
  },


  // AI drops into an existing ongoing battle (held back on a newcomer's very first non-boss tutorial fight)
  aiJoinBattle(aiId: string, battleId: string) {
    const ai = state.aiHunters.find(h => h.id === aiId);
    const battle = state.battles[battleId];
    if (!ai || !battle || !battle.active || battle.isTrueSolo) return;
    const isStarterTutorialFight = !battle.isBoss && !state.player.noviceGuide?.completedSteps?.includes(3);
    if (isStarterTutorialFight && battle.participants.some(p => p && p.isPlayer)) return;
    if (!Array.isArray(battle.participants)) battle.participants = [];
    if (!Array.isArray(battle.combatLogs)) battle.combatLogs = [];
    if (battle.participants.length >= 5) return;
    if (battle.participants.some(p => p && p.id === ai.id)) return;

    const aiCombatant = createAICombatant(ai);
    battle.participants.push(aiCombatant);
    ai.state = 'IN_BATTLE';
    ai.currentBattleId = battleId;

    if (battle.enemy && battle.enemy.isBoss) {
      const prevMax = Math.max(1, battle.enemy.maxHp || 1);
      const prevRatio = Math.max(0.05, Math.min(1, (battle.enemy.hp || prevMax) / prevMax));
      const tmpl = ENEMY_TEMPLATES[battle.enemy.templateId];
      const baseHp = tmpl ? tmpl.maxHp : prevMax;
      battle.enemy.maxHp = getScaledBossHp(baseHp, battle.participants.length);
      battle.enemy.hp = Math.max(1, Math.round(battle.enemy.maxHp * prevRatio));
      battle.enemyMaxHp = battle.enemy.maxHp;
      battle.enemyHp = battle.enemy.hp;
    }

    battle.combatLogs.push(`>> Hunter ${ai.name} dropped into battle! (${battle.participants.length}/5)`);
    if (battle.combatLogs.length > 80) {
      battle.combatLogs.splice(0, battle.combatLogs.length - 80);
    }

    // Show drop-in toast notification (auto-deleted after 1.8s)
    gameActions.addNotification(`Ally ${ai.name} (${ai.job}) joined the battle!`, 1800);
  },

  claimVictoryLoot(battleId: string): VictoryLootSummary | null {
    const battle = state.battles[battleId];
    if (!battle) return null;
    if (battle.rewardsGranted) {
      return state.lastVictoryLoot?.battleId === battleId ? state.lastVictoryLoot : null;
    }

    const playerPart = battle.participants.find(p => p.isPlayer);
    if (!playerPart) return null;

    const enemy = state.enemies.find(e => e.id === battle.enemyId);
    const tmpl = ENEMY_TEMPLATES[battle.enemy.templateId] || (enemy ? ENEMY_TEMPLATES[enemy.templateId] : null) || ENEMY_TEMPLATES['moss-slime'];
    if (!tmpl) return null;

    const dungeonDef = battle.isDungeon && battle.dungeonId ? DUNGEONS.find(d => d.id === battle.dungeonId) : undefined;
    const encLevel = battle.enemy.level ?? battle.enemyLevel ?? dungeonDef?.recommendedLevel ?? getRealmById(state.currentRealmId)?.recommendedLevel ?? 5;
    const coopAllyCount = battle.isDungeon
      ? 0
      : Object.values(getCoopState().peers).filter(
          p => p.realmId === state.currentRealmId && p.activeEnemyId === battle.enemyId
        ).length;
    const rawRewards = calculateBattleRewards({
      enemyLevel: encLevel,
      baseTemplateExp: tmpl.expReward,
      baseTemplateGold: tmpl.goldReward,
      baseTemplateShards: tmpl.shardReward,
      isBoss: Boolean(tmpl.isBoss || battle.isBoss || enemy?.isBoss),
      isElite: Boolean(battle.isElite || enemy?.name.startsWith('Elite ')),
      isCornerGuardian: Boolean(battle.isCornerGuardian || enemy?.isCornerGuardian),
      isDungeon: Boolean(battle.isDungeon),
      dungeonRewardExp: dungeonDef?.rewardExp,
      dungeonRewardGold: dungeonDef?.rewardGold,
      dungeonRewardShards: dungeonDef?.rewardShards,
      isTrueSolo: Boolean(battle.isTrueSolo),
      coopAllyCount,
    });
    const titleMods = getTitleStatModifiers(state.player);
    const titleGoldExpMult = 1 + (titleMods.goldExpPct || 0) / 100;
    const rewards = {
      ...rawRewards,
      exp: Math.round(rawRewards.exp * titleGoldExpMult),
      gold: Math.round(rawRewards.gold * titleGoldExpMult),
      shards: Math.round(rawRewards.shards * titleGoldExpMult),
    };
    this.addRewards(rewards.gold, rewards.exp, rewards.shards);

    if (!state.player.materials) state.player.materials = {};
    if (!state.player.defeatedRealmBosses) state.player.defeatedRealmBosses = {};
    if (!state.player.lootPity) state.player.lootPity = { bossClears: 0, cornerClears: 0 };

    // Encounter classification & level-scaled odds (single source of truth via lootUtils)
    const isDungeon = Boolean(battle.isDungeon);
    const isCorner = !isDungeon && Boolean(battle.isCornerGuardian || enemy?.isCornerGuardian);
    const isBossEncounter =
      !isDungeon &&
      !isCorner &&
      Boolean(
        tmpl.isBoss ||
        battle.isBoss ||
        enemy?.isBoss ||
        tmpl.id === 'abyssal-stag' ||
        tmpl.id === 'guardian-seiryu' ||
        tmpl.id === 'scarlet-akazonae' ||
        tmpl.id === 'master-onmyoji' ||
        tmpl.id === 'dark-horseman'
      );
    const isEliteMob = !isDungeon && !isCorner && !isBossEncounter && Boolean(battle.isElite || enemy?.name.startsWith('Elite '));
    const encounterKind: EncounterLootKind = isDungeon
      ? 'DUNGEON'
      : isCorner
      ? 'CORNER'
      : isBossEncounter
      ? 'BOSS'
      : isEliteMob
      ? 'ELITE'
      : 'REGULAR';

    const priorPityClears = isCorner
      ? state.player.lootPity.cornerClears
      : isDungeon || isBossEncounter
      ? state.player.lootPity.bossClears
      : 0;
    const baseOdds = getTierDropOdds({
      kind: encounterKind,
      level: encLevel,
      isTrueSolo: Boolean(battle.isTrueSolo),
      pityClears: priorPityClears,
    });
    const luckBoost = (titleMods.dropLuckPct || 0) / 100;
    const odds = luckBoost > 0
      ? {
          ...baseOdds,
          weaponChance: Math.min(1, baseOdds.weaponChance + luckBoost),
          fiveStar: baseOdds.fiveStar > 0 ? Math.min(0.6, baseOdds.fiveStar + luckBoost) : 0,
        }
      : baseOdds;

    const isBossOrGuardianLoot = isDungeon || isCorner || isBossEncounter;
    const mobFamily = getEnemyMaterialFamily(tmpl.id);
    let dropMatId = getMaterialIdForFamily(mobFamily);
    let dropCount = 1;
    let crestDropCount = 0;

    if (isBossOrGuardianLoot) {
      dropMatId = 'mat-abyssal-core';
      dropCount = odds.abyssalCores;
      if (odds.crestCount > 0 && (odds.crestChance >= 1 || Math.random() < odds.crestChance)) {
        crestDropCount = odds.crestCount;
      }
    } else if (isEliteMob) {
      dropCount = encLevel >= 30 ? 3 : 2;
    } else if (mobFamily === 'WOLF' || mobFamily === 'HAWK') {
      const highRoll = Math.random() < 0.6;
      dropCount = encLevel >= 30 ? (highRoll ? 3 : 2) : (highRoll ? 2 : 1);
    } else {
      dropCount = encLevel >= 30 ? 2 : 1;
    }

    const materialTotals: Record<string, number> = { [dropMatId]: dropCount };
    const addMaterialDrop = (matId: string, count: number) => {
      if (count <= 0) return;
      materialTotals[matId] = (materialTotals[matId] || 0) + count;
    };

    if (crestDropCount > 0) {
      addMaterialDrop('mat-sovereign-crest', crestDropCount);
      gameActions.addNotification(
        `🌟 BOSS RELIC DROP: +${crestDropCount} Sovereign Starlight Crest!`,
        3200
      );
    }

    // Fold banked Wave 1 / Wave 2 Dungeon clear caches into final victory loot
    let waveBonusShards = 0;
    if (isDungeon) {
      if (battle.waveBonusMaterials) {
        Object.entries(battle.waveBonusMaterials).forEach(([matId, count]) => {
          addMaterialDrop(matId, count);
        });
      }
      if (battle.waveBonusShards && battle.waveBonusShards > 0) {
        waveBonusShards = battle.waveBonusShards;
        state.player.tesseraShards += waveBonusShards;
      }
    }

    Object.entries(materialTotals).forEach(([matId, count]) => {
      state.player.materials[matId] = (state.player.materials[matId] || 0) + count;
    });
    const lootMaterials: Array<{ id: string; count: number }> = Object.entries(materialTotals).map(
      ([id, count]) => ({ id, count })
    );

    let bonusShards = waveBonusShards;
    let bonusGold = 0;
    let droppedWeapon: VictoryLootSummary['weapon'] | undefined;
    let pityTriggeredResult = false;
    let pityTrackResult: VictoryLootSummary['pityTrack'];
    let pityProgressResult: VictoryLootSummary['pityProgress'];

    const ownedIds = new Set(state.player.inventory.map(w => w.id));
    const allowedCats = JOB_DEFINITIONS[state.player.currentJob]?.allowedWeapons || [];
    const awardLootWeapon = (loot: Weapon, toastPrefix: string, dupShards: number, dupGold: number) => {
      if (!ownedIds.has(loot.id)) {
        state.player.inventory.push(loot);
        ownedIds.add(loot.id);
        let equippedTag = '';
        let autoEquipped = false;
        if (
          state.player.equippedWeaponIds.length < 5 &&
          allowedCats.includes(loot.category) &&
          !state.player.equippedWeaponIds.includes(loot.id)
        ) {
          state.player.equippedWeaponIds.push(loot.id);
          equippedTag = ' (Equipped!)';
          autoEquipped = true;
        }
        droppedWeapon = {
          id: loot.id,
          name: loot.name,
          rarity: loot.rarity,
          element: loot.element,
          icon: loot.icon,
          animatedIcon: loot.animatedIcon,
          isMythic: loot.isMythic,
          isNew: true,
          autoEquipped,
        };
        gameActions.addNotification(`${toastPrefix}: ${loot.name} [${loot.rarity}★]${equippedTag}`, 3000);
      } else {
        state.player.tesseraShards += dupShards;
        state.player.gold += dupGold;
        bonusShards += dupShards;
        bonusGold += dupGold;
        droppedWeapon = {
          id: loot.id,
          name: loot.name,
          rarity: loot.rarity,
          element: loot.element,
          icon: loot.icon,
          animatedIcon: loot.animatedIcon,
          isMythic: loot.isMythic,
          isNew: false,
          autoEquipped: false,
        };
        gameActions.addNotification(`⚔️ ${tmpl.name} Slayed! (+${dupShards} Bonus Shards)`, 2200);
      }
    };

    // Helper: picks an unowned class-matched (or general) weapon for a target star rarity (1★..5★)
    const pickWeaponByStar = (
      targetRarity: 1 | 2 | 3 | 4 | 5,
      preferClass = true,
      exclusiveSource?: 'BOSS_DROP' | 'CORNER_DROP'
    ): Weapon | null => {
      if (exclusiveSource) {
        const unownedExclusive = ALL_WEAPONS.filter(
          w => w.rarity === targetRarity && w.rewardSource === exclusiveSource && !ownedIds.has(w.id)
        );
        if (unownedExclusive.length > 0) {
          const classMatch = unownedExclusive.filter(w => allowedCats.includes(w.category));
          const pool = classMatch.length > 0 && Math.random() < 0.7 ? classMatch : unownedExclusive;
          return pool[Math.floor(Math.random() * pool.length)];
        }
        // Overflow to unowned 5★ world/standard pool before converting to duplicates
        const unownedWorldFive = ALL_WEAPONS.filter(
          w =>
            w.rarity === targetRarity &&
            !w.isMythic &&
            !QUEST_LOCKED_WEAPON_ID_SET.has(w.id) &&
            w.rewardSource !== 'BOSS_DROP' &&
            w.rewardSource !== 'CORNER_DROP' &&
            !ownedIds.has(w.id)
        );
        if (unownedWorldFive.length > 0) {
          return unownedWorldFive[Math.floor(Math.random() * unownedWorldFive.length)];
        }
        const ownedExclusive = ALL_WEAPONS.filter(
          w => w.rarity === targetRarity && w.rewardSource === exclusiveSource
        );
        if (ownedExclusive.length > 0) {
          return ownedExclusive[Math.floor(Math.random() * ownedExclusive.length)];
        }
      }

      const farmPoolAll = ALL_WEAPONS.filter(
        w =>
          !w.isMythic &&
          !QUEST_LOCKED_WEAPON_ID_SET.has(w.id) &&
          w.rewardSource !== 'BOSS_DROP' &&
          w.rewardSource !== 'CORNER_DROP' &&
          w.rarity === targetRarity
      );
      const unownedClassPool = farmPoolAll.filter(w => !ownedIds.has(w.id) && allowedCats.includes(w.category));
      const unownedAnyPool = farmPoolAll.filter(w => !ownedIds.has(w.id));
      const pool =
        unownedClassPool.length > 0 && (preferClass || Math.random() < 0.7)
          ? unownedClassPool
          : unownedAnyPool.length > 0
          ? unownedAnyPool
          : farmPoolAll;
      if (pool.length === 0) return null;
      return pool[Math.floor(Math.random() * pool.length)];
    };

    // Level-scaled Boss, Dungeon, Guardian & Mob loot tables (100% weapon roll on Boss/Corner/Dungeon + 5★ pity)
    if (isBossEncounter || isDungeon) {
      if (!isDungeon) {
        state.player.defeatedRealmBosses[state.currentRealmId] = true;
      }

      const roll = Math.random();
      const gotFiveStar = odds.pityTriggered || roll < odds.fiveStar;

      if (gotFiveStar) {
        pityTriggeredResult = odds.pityTriggered;
        state.player.lootPity.bossClears = 0;
        const loot = pickWeaponByStar(5, false, 'BOSS_DROP');
        if (loot) {
          const toast = odds.pityTriggered ? '🏆 5★ PITY BOSS LOOT' : '🏆 5★ RARE BOSS LOOT';
          awardLootWeapon(loot, toast, 160, 550);
        }
      } else {
        state.player.lootPity.bossClears = priorPityClears + 1;
        if (roll < odds.fiveStar + odds.fourStar) {
          const loot = pickWeaponByStar(4, false);
          if (loot) awardLootWeapon(loot, '⚔️ 4★ BOSS LOOT', 100, 380);
        } else if (roll < odds.fiveStar + odds.fourStar + odds.threeStar) {
          const loot = pickWeaponByStar(3, false);
          if (loot) awardLootWeapon(loot, '🗡️ 3★ BOSS LOOT', 65, 260);
        } else {
          const loot = pickWeaponByStar(2, false);
          if (loot) awardLootWeapon(loot, '🗡️ 2★ BOSS LOOT', 40, 180);
        }
      }
      pityTrackResult = 'BOSS';
      pityProgressResult = {
        current: state.player.lootPity.bossClears,
        max: BOSS_PITY_THRESHOLD,
      };
    } else if (isCorner) {
      const roll = Math.random();
      const gotFiveStar = odds.pityTriggered || roll < odds.fiveStar;

      if (gotFiveStar) {
        pityTriggeredResult = odds.pityTriggered;
        state.player.lootPity.cornerClears = 0;
        const loot = pickWeaponByStar(5, false, 'CORNER_DROP');
        if (loot) {
          const toast = odds.pityTriggered ? '👑 5★ PITY CORNER LOOT' : '👑 5★ CORNER LOOT';
          awardLootWeapon(loot, toast, 130, 440);
        }
      } else {
        state.player.lootPity.cornerClears = priorPityClears + 1;
        if (roll < odds.fiveStar + odds.fourStar) {
          const loot = pickWeaponByStar(4, false);
          if (loot) awardLootWeapon(loot, '👑 4★ GUARDIAN LOOT', 90, 320);
        } else if (roll < odds.fiveStar + odds.fourStar + odds.threeStar) {
          const loot = pickWeaponByStar(3, false);
          if (loot) awardLootWeapon(loot, '👑 3★ GUARDIAN LOOT', 60, 220);
        } else {
          const loot = pickWeaponByStar(2, false);
          if (loot) awardLootWeapon(loot, '👑 2★ GUARDIAN LOOT', 35, 140);
        }
      }
      pityTrackResult = 'CORNER';
      pityProgressResult = {
        current: state.player.lootPity.cornerClears,
        max: CORNER_PITY_THRESHOLD,
      };
    } else {
      // Regular & Elite Field Monsters scale upward with realm/encounter level
      const needsFirstGear = state.player.inventory.length < 2;
      const dropChance = needsFirstGear ? 1.0 : odds.weaponChance;
      if (Math.random() < dropChance) {
        const roll = Math.random();
        let targetRarity: 1 | 2 | 3 | 4 | 5;
        if (needsFirstGear) {
          targetRarity = roll < 0.65 ? 1 : 2;
        } else if (roll < odds.fiveStar) {
          targetRarity = 5;
        } else if (roll < odds.fiveStar + odds.fourStar) {
          targetRarity = 4;
        } else if (roll < odds.fiveStar + odds.fourStar + odds.threeStar) {
          targetRarity = 3;
        } else if (roll < odds.fiveStar + odds.fourStar + odds.threeStar + odds.twoStar) {
          targetRarity = 2;
        } else {
          targetRarity = 1;
        }

        const loot = pickWeaponByStar(targetRarity, needsFirstGear);
        if (loot) {
          const toastPrefix =
            targetRarity === 5
              ? '✨ 5★ MYSTIC WORLD DROP'
              : isEliteMob
              ? '⚔️ ELITE DROP'
              : '🗡️ WEAPON DROP';
          awardLootWeapon(loot, toastPrefix, loot.rarity * 25, loot.rarity * 120);
        }
      }
    }

    // Update all matching commissions, Legendary Artifact quests, Mythic Trials & 100-Enemy Bounties
    const isBossVictory = !isDungeon && !isCorner && (tmpl.isBoss || battle.isBoss || Boolean(enemy?.isBoss));
    const matchesObjective = (targetType: QuestTargetType): boolean => {
      if (targetType === 'ANY_ENEMY') return true;
      if (isDungeon && targetType === 'DUNGEON') return true;
      if (isBossVictory) return targetType === 'BOSS';
      if (!isDungeon) {
        if (targetType === 'SLIME') return mobFamily === 'SLIME';
        if (targetType === 'WOLF') return mobFamily === 'WOLF';
        if (targetType === 'HAWK') return mobFamily === 'HAWK';
      }
      return false;
    };

    if (!state.player.questSecondaryProgress) {
      state.player.questSecondaryProgress = {};
    }
    QUESTS.forEach(q => {
      if (matchesObjective(q.targetType)) {
        state.player.questProgress[q.id] = (state.player.questProgress[q.id] || 0) + 1;
      }
      if (q.secondaryTargetType && matchesObjective(q.secondaryTargetType)) {
        state.player.questSecondaryProgress![q.id] = (state.player.questSecondaryProgress![q.id] || 0) + 1;
      }
    });

    if (!state.player.achievementStats) state.player.achievementStats = {};
    state.player.achievementStats.totalKills = (state.player.achievementStats.totalKills || 0) + 1;
    if (isDungeon) {
      state.player.achievementStats.dungeonClears = (state.player.achievementStats.dungeonClears || 0) + 1;
      if (battle.isTrueSolo) {
        state.player.achievementStats.trueSoloClears = (state.player.achievementStats.trueSoloClears || 0) + 1;
      }
      if (dungeonDef?.id === 'dungeon-abyssal-farplane-throne') {
        state.player.achievementStats.farplaneClears = (state.player.achievementStats.farplaneClears || 0) + 1;
      }
    } else if (isCorner) {
      state.player.achievementStats.cornerKills = (state.player.achievementStats.cornerKills || 0) + 1;
    } else if (isBossEncounter) {
      state.player.achievementStats.bossKills = (state.player.achievementStats.bossKills || 0) + 1;
    } else {
      if (mobFamily === 'SLIME') state.player.achievementStats.slimeKills = (state.player.achievementStats.slimeKills || 0) + 1;
      else if (mobFamily === 'WOLF') state.player.achievementStats.wolfKills = (state.player.achievementStats.wolfKills || 0) + 1;
      else if (mobFamily === 'HAWK') state.player.achievementStats.hawkKills = (state.player.achievementStats.hawkKills || 0) + 1;
    }
    const newlyUnlockedTitles = this.syncAchievements(true);

    battle.rewardsGranted = true;
    state.lastVictoryLoot = {
      battleId,
      exp: rewards.exp,
      gold: rewards.gold,
      shards: rewards.shards,
      bonusGold,
      bonusShards,
      materials: lootMaterials,
      pityTriggered: pityTriggeredResult || undefined,
      pityTrack: pityTrackResult,
      pityProgress: pityProgressResult,
      waveBonusShards: waveBonusShards > 0 ? waveBonusShards : undefined,
      newlyUnlockedTitles: newlyUnlockedTitles.length > 0 ? newlyUnlockedTitles : undefined,
      weapon: droppedWeapon,
    };
    notify();
    return state.lastVictoryLoot;
  },

  claimOverworldChest(realmId?: string) {
    const realm = getRealmById(realmId || state.currentRealmId);
    const cache = getRealmChestRewards(realm.recommendedLevel, realm.normalMobTemplateIds);
    this.addRewards(cache.gold, cache.exp, cache.shards);

    if (!state.player.materials) state.player.materials = {};
    cache.materials.forEach(mat => {
      state.player.materials[mat.id] = (state.player.materials[mat.id] || 0) + mat.count;
    });

    const ownedIds = new Set(state.player.inventory.map(w => w.id));
    const allowedCats = JOB_DEFINITIONS[state.player.currentJob]?.allowedWeapons || [];
    const roll = Math.random();
    const chestRarity: 3 | 4 | 5 =
      realm.recommendedLevel >= 25
        ? roll < 0.05
          ? 5
          : roll < 0.45
          ? 4
          : 3
        : roll < 0.25
        ? 4
        : 3;

    const chestPoolAll = ALL_WEAPONS.filter(
      w =>
        !w.isMythic &&
        !QUEST_LOCKED_WEAPON_ID_SET.has(w.id) &&
        w.rewardSource !== 'BOSS_DROP' &&
        w.rewardSource !== 'CORNER_DROP' &&
        w.rarity === chestRarity
    );
    const unownedClass = chestPoolAll.filter(w => !ownedIds.has(w.id) && allowedCats.includes(w.category));
    const unownedAny = chestPoolAll.filter(w => !ownedIds.has(w.id));
    const pool =
      unownedClass.length > 0 && Math.random() < 0.75
        ? unownedClass
        : unownedAny.length > 0
        ? unownedAny
        : chestPoolAll;

    let chestWeapon: { name: string; rarity: number; isNew: boolean; dupShards: number; dupGold: number } | undefined;
    if (pool.length > 0) {
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (!ownedIds.has(picked.id)) {
        state.player.inventory.push(picked);
        if (
          state.player.equippedWeaponIds.length < 5 &&
          allowedCats.includes(picked.category) &&
          !state.player.equippedWeaponIds.includes(picked.id)
        ) {
          state.player.equippedWeaponIds.push(picked.id);
        }
        chestWeapon = { name: picked.name, rarity: picked.rarity, isNew: true, dupShards: 0, dupGold: 0 };
      } else {
        const dupShards = picked.rarity * 35;
        const dupGold = picked.rarity * 150;
        state.player.tesseraShards += dupShards;
        state.player.gold += dupGold;
        chestWeapon = { name: picked.name, rarity: picked.rarity, isNew: false, dupShards, dupGold };
      }
    }

    if (!state.player.achievementStats) state.player.achievementStats = {};
    state.player.achievementStats.chestsOpened = (state.player.achievementStats.chestsOpened || 0) + 1;
    this.syncAchievements(true);

    notify();
    return {
      realmName: realm.name,
      gold: cache.gold,
      exp: cache.exp,
      shards: cache.shards,
      materials: cache.materials,
      weapon: chestWeapon,
    };
  },

  endBattle(battleId: string, victory: boolean) {
    const battle = state.battles[battleId];
    if (!battle) return;

    if (victory && !battle.rewardsGranted) {
      this.claimVictoryLoot(battleId);
    }

    battle.active = false;

    // Find overworld enemy and handle respawn or HP sync
    const enemy = state.enemies.find(e => e.id === battle.enemyId);
    if (enemy) {
      if (victory) {
        enemy.currentHp = 0;
        enemy.respawnTimer = enemy.isBoss ? 30 : 10; // Boss respawns in 30s per GDD
      } else {
        enemy.currentHp = battle.enemy.hp;
      }
      enemy.battleInstanceId = undefined;
    }

    // Release AI hunters
    state.aiHunters.forEach(ai => {
      if (ai.currentBattleId === battleId) {
        ai.state = 'WANDERING';
        ai.currentBattleId = undefined;
      }
    });

    const playerPart = battle.participants.find(p => p && p.isPlayer);
    if (victory) {
      // Preserve level-up full heal and victory EXP HP recovery applied in claimVictoryLoot -> addRewards
      const liveCombatHp = playerPart ? Math.round(playerPart.hp) : state.currentHp;
      state.currentHp = Math.max(1, Math.min(state.maxHp, Math.max(state.currentHp, liveCombatHp)));
    } else {
      // On Defeat: retreat hero safely back to Safe Haven courtyard and recover 50% HP
      const realm = getRealmById(state.currentRealmId);
      state.player.x = realm.spawnCoords.x;
      state.player.y = realm.spawnCoords.y;
      state.isInSafeHaven = true;
      state.currentHp = Math.max(1, Math.round(state.maxHp * 0.5));
    }

    if (state.activeBattleId === battleId) {
      state.activeBattleId = null;
      state.view = 'OVERWORLD';
    }

    state.lastVictoryLoot = null;
    delete state.battles[battleId];
    notify();
  },


  claimQuestReward(questId: string): boolean {
    const q = QUESTS.find(quest => quest.id === questId);
    if (!q) return false;
    if (state.player.completedQuests.includes(questId)) return false;

    const prog = state.player.questProgress[questId] || 0;
    const secProg = state.player.questSecondaryProgress?.[questId] || 0;
    if (prog < q.requiredCount) return false;
    if (q.secondaryRequiredCount && secProg < q.secondaryRequiredCount) return false;
    if (q.requiredClassLevel) {
      const targetJob = q.requiredJob || state.player.currentJob;
      const jobLevel = state.player.jobs[targetJob]?.level || 1;
      if (jobLevel < q.requiredClassLevel) return false;
    }

    // Grant rewards
    state.player.gold += q.rewardGold;
    state.player.tesseraShards += q.rewardShards;
    Object.entries(q.rewardMaterials).forEach(([matId, count]) => {
      state.player.materials[matId] = (state.player.materials[matId] || 0) + count;
    });

    // Grant Legendary Artifact or Animated Mythic Weapon reward
    if (q.rewardWeaponId && WEAPON_MAP[q.rewardWeaponId]) {
      const weapon = WEAPON_MAP[q.rewardWeaponId];
      if (!state.player.inventory.some(w => w.id === weapon.id)) {
        state.player.inventory.push(weapon);
      }
      gameActions.addNotification(
        weapon.isMythic
          ? `✦ MYTHIC BLADE AWAKENED: ${weapon.name}!`
          : `★ LEGENDARY ARTIFACT CLAIMED: ${weapon.name}!`,
        2800
      );
    }

    state.player.completedQuests.push(questId);
    notify();
    return true;
  },

  fleeBattle() {
    if (!state.activeBattleId) return;
    const battleId = state.activeBattleId;
    const battle = state.battles[battleId];
    if (battle) {
      const playerPart = battle.participants.find(p => p && p.isPlayer);
      if (playerPart) {
        state.currentHp = Math.max(1, Math.min(state.maxHp, Math.round(playerPart.hp)));
      }
      battle.participants = battle.participants.filter(p => !p.isPlayer);
      if (battle.participants.length === 0) {
        battle.active = false;
        const enemy = state.enemies.find(e => e.id === battle.enemyId);
        if (enemy) {
          enemy.currentHp = Math.max(1, battle.enemy.hp);
          enemy.battleInstanceId = undefined;
        }
        state.aiHunters.forEach(ai => {
          if (ai.currentBattleId === battleId) {
            ai.state = 'WANDERING';
            ai.currentBattleId = undefined;
          }
        });
        delete state.battles[battleId];
      }
    }
    state.lastVictoryLoot = null;
    state.activeBattleId = null;
    state.view = 'OVERWORLD';
    notify();
  },


  updateAIStates(deltaSec: number) {
    let changed = false;

    // Tick enemy respawns
    state.enemies.forEach(enemy => {
      if (enemy.respawnTimer && enemy.respawnTimer > 0) {
        enemy.respawnTimer -= deltaSec;
        if (enemy.respawnTimer <= 0) {
          enemy.respawnTimer = undefined;
          enemy.currentHp = enemy.maxHp;
          changed = true;
        }
      }
    });

    // Tick AI hunters with A* pathfinding & solid wall collision
    const bigMap = getBigMapForRealm(state.currentRealmId);

    const stepAlongWaypoints = (ai: AIHunter, speed: number): boolean => {
      let path = aiPaths.get(ai.id) || [];
      while (path.length > 0 && Math.hypot(path[0].x - ai.x, path[0].y - ai.y) < 10) {
        path.shift();
      }
      if (path.length === 0) {
        aiPaths.delete(ai.id);
        return false;
      }
      aiPaths.set(ai.id, path);

      const wp = path[0];
      const dx = wp.x - ai.x;
      const dy = wp.y - ai.y;
      const dist = Math.hypot(dx, dy) || 1;
      const stepX = ai.x + (dx / dist) * Math.min(speed, dist);
      const stepY = ai.y + (dy / dist) * Math.min(speed, dist);

      const resolved = resolveEntityMove(ai.x, ai.y, stepX, stepY, bigMap.grid, bigMap.cols, bigMap.rows, 7);
      if (Math.hypot(resolved.x - ai.x, resolved.y - ai.y) < 0.25) {
        // Blocked by corner/wall: clear stale path cleanly
        aiPaths.delete(ai.id);
        return false;
      }

      ai.x = resolved.x;
      ai.y = resolved.y;
      ai.targetX = wp.x;
      ai.targetY = wp.y;
      ai.isWalking = true;
      if (dx < -1.5) ai.facingLeft = true;
      else if (dx > 1.5) ai.facingLeft = false;
      return true;
    };

    state.aiHunters.forEach(ai => {
      // Ensure AI never remains clipped inside a wall
      if (!isBoxWalkable(ai.x, ai.y, 7, 7, bigMap.grid, bigMap.cols, bigMap.rows)) {
        const snap = findNearestWalkableTile(
          Math.floor(ai.x / MAP_TILE_SIZE),
          Math.floor(ai.y / MAP_TILE_SIZE),
          bigMap.grid,
          bigMap.cols,
          bigMap.rows,
          10,
          true
        );
        ai.x = snap.tx * MAP_TILE_SIZE + 12;
        ai.y = snap.ty * MAP_TILE_SIZE + 12;
        aiPaths.delete(ai.id);
      }

      if (ai.state === 'IN_BATTLE') {
        ai.isWalking = false;
        aiPaths.delete(ai.id);
        if (!ai.currentBattleId || !state.battles[ai.currentBattleId]?.active) {
          ai.state = 'WANDERING';
          ai.currentBattleId = undefined;
          ai.idleTimer = 1.0;
          changed = true;
        }
        return;
      }

      // Check if World Boss is currently in battle and party < 5: A* pathfind and join!
      const bossEnemy = state.enemies.find(e => e.isBoss);
      if (bossEnemy?.battleInstanceId && state.battles[bossEnemy.battleInstanceId]?.active) {
        const bossBattle = state.battles[bossEnemy.battleInstanceId];
        if (bossBattle.participants.length < 5) {
          const dist = Math.hypot(bossEnemy.x - ai.x, bossEnemy.y - ai.y);
          if (dist < 80) {
            ai.isWalking = false;
            aiPaths.delete(ai.id);
            this.aiJoinBattle(ai.id, bossBattle.id);
            changed = true;
            return;
          } else {
            let path = aiPaths.get(ai.id);
            if (!path || path.length === 0 || Math.hypot(path[path.length - 1].x - bossEnemy.x, path[path.length - 1].y - bossEnemy.y) > 48) {
              path = findTilePath(ai.x, ai.y, bossEnemy.x, bossEnemy.y, bigMap.grid, bigMap.cols, bigMap.rows);
              aiPaths.set(ai.id, path);
            }
            if (stepAlongWaypoints(ai, 95 * deltaSec)) {
              changed = true;
              return;
            }
          }
        }
      }

      // WANDERING state: rest or follow A* path along dry ground & bridges
      if (ai.idleTimer !== undefined && ai.idleTimer > 0) {
        ai.idleTimer -= deltaSec;
        ai.isWalking = false;
        if (ai.idleTimer <= 0) {
          ai.idleTimer = 0;
          const dest = pickRandomWalkableTarget(ai.x, ai.y, bigMap.grid, bigMap.cols, bigMap.rows);
          const path = findTilePath(ai.x, ai.y, dest.x, dest.y, bigMap.grid, bigMap.cols, bigMap.rows);
          if (path.length > 0) {
            aiPaths.set(ai.id, path);
            ai.targetX = dest.x;
            ai.targetY = dest.y;
          } else {
            ai.idleTimer = 1.5;
          }
        }
        changed = true;
      } else {
        const moved = stepAlongWaypoints(ai, 68 * deltaSec);
        if (!moved) {
          ai.isWalking = false;
          ai.idleTimer = 1.8 + Math.random() * 2.0;
        }
        changed = true;
      }

      // Check proximity to roaming enemies to engage
      const aliveEnemies = state.enemies.filter(e => e.currentHp > 0);
      for (const enemy of aliveEnemies) {
        const distToEnemy = Math.hypot(enemy.x - ai.x, enemy.y - ai.y);
        if (distToEnemy < 60) {
          ai.isWalking = false;
          aiPaths.delete(ai.id);
          if (enemy.battleInstanceId && state.battles[enemy.battleInstanceId]?.active) {
            this.aiJoinBattle(ai.id, enemy.battleInstanceId);
          } else {
            this.aiStartBattle(ai.id, enemy.id);
          }
          changed = true;
          break;
        }
      }
    });

    // Out-of-combat HP regeneration (6%/sec in Safe Haven, 1.5%/sec in the Wild)
    if (state.view === 'OVERWORLD' && !state.activeBattleId && state.currentHp < state.maxHp) {
      const regenPerSec = state.isInSafeHaven ? state.maxHp * 0.06 : state.maxHp * 0.015;
      hpRegenAccumulator += regenPerSec * Math.max(0, deltaSec);
      const gain = Math.floor(hpRegenAccumulator);
      if (gain >= 1) {
        hpRegenAccumulator -= gain;
        state.currentHp = Math.min(state.maxHp, state.currentHp + gain);
        changed = true;
      }
    } else {
      hpRegenAccumulator = 0;
    }

    if (changed) {
      notify();
    }
  }
};

export function useGameStore(): GameState {
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick(t => t + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return state;
}

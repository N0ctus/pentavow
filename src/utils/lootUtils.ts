export type EnemyMaterialFamily = 'SLIME' | 'WOLF' | 'HAWK';
export type EncounterLootKind = 'REGULAR' | 'ELITE' | 'CORNER' | 'BOSS' | 'DUNGEON';

export const BOSS_PITY_THRESHOLD = 5;
export const CORNER_PITY_THRESHOLD = 6;

export const SLIME_FAMILY_IDS = new Set<string>([
  'moss-slime',
  'frog-keroro',
  'frost-sasquatch',
  'striker-tamama',
  'slime-snail',
  'lava-snail',
  'electric-snail',
  'bonbon',
  'furfur',
  'eau-mouton',
  'crystal-shield',
  // Named tactical/mystical templates
  'mist-saizo',
  'tactician-hanbei',
  'peach-momotaro',
]);

export const WOLF_FAMILY_IDS = new Set<string>([
  'thorn-wolf',
  'shadowclaw-felicia',
  'spearman-keiji',
  'gunner-giroro',
  'wind-tiger',
  'white-tiger',
  'black-tiger',
  'wolf',
  'roar-wolf',
  'demon-dog',
  'shadow-dog',
  'gray-ulse',
  'grizzly-bear',
  'blade-bull',
  'keraunos',
  'poison-spider',
  'nightmare',
  'phantom',
  // Named vanguard/warlord templates
  'venom-jimushi',
  'warlord-hideyoshi',
  'demon-dairokuten',
  'vengeful-mitsunari',
]);

export const HAWK_FAMILY_IDS = new Set<string>([
  'gale-hawk',
  'ninja-dororo',
  'ninja-hotarubi',
  'kunoichi-akeginu',
  'tech-kululu',
  'vector-accelerator',
  'bird-knight',
  'crow-tengu',
  'eagle-man',
  'roc',
  // Named agile shinobi/duelist templates
  'chaos-kotaro',
  'thief-goemon',
  'chevalier-dartagnan',
]);

/** Maps an enemy template ID to its crafting material / kill-quest family. */
export function getEnemyMaterialFamily(templateId: string): EnemyMaterialFamily {
  if (WOLF_FAMILY_IDS.has(templateId)) return 'WOLF';
  if (HAWK_FAMILY_IDS.has(templateId)) return 'HAWK';
  return 'SLIME';
}

/** Returns the crafting material ID dropped by a mob family. */
export function getMaterialIdForFamily(family: EnemyMaterialFamily): string {
  if (family === 'WOLF') return 'mat-thorn-fang';
  if (family === 'HAWK') return 'mat-gale-feather';
  return 'mat-slime-essence';
}

export interface TierDropOdds {
  weaponChance: number;
  fiveStar: number;
  fourStar: number;
  threeStar: number;
  twoStar: number;
  oneStar: number;
  abyssalCores: number;
  crestChance: number;
  crestCount: number;
  pityThreshold: number;
  pityTriggered: boolean;
}

/**
 * Computes exact level-scaled drop weights, material yields, and pity guarantees
 * shared between loot resolution and UI odds displays.
 */
export function getTierDropOdds(params: {
  kind: EncounterLootKind;
  level: number;
  isTrueSolo?: boolean;
  pityClears?: number;
}): TierDropOdds {
  const lv = Math.max(1, Math.round(params.level || 5));
  const clears = Math.max(0, params.pityClears || 0);

  if (params.kind === 'REGULAR') {
    if (lv >= 35) {
      return {
        weaponChance: 0.35,
        fiveStar: 0,
        fourStar: 0.22,
        threeStar: 0.48,
        twoStar: 0.30,
        oneStar: 0,
        abyssalCores: 0,
        crestChance: 0,
        crestCount: 0,
        pityThreshold: 0,
        pityTriggered: false,
      };
    }
    if (lv >= 15) {
      return {
        weaponChance: 0.30,
        fiveStar: 0,
        fourStar: 0.08,
        threeStar: 0.27,
        twoStar: 0.45,
        oneStar: 0.20,
        abyssalCores: 0,
        crestChance: 0,
        crestCount: 0,
        pityThreshold: 0,
        pityTriggered: false,
      };
    }
    return {
      weaponChance: 0.25,
      fiveStar: 0,
      fourStar: 0,
      threeStar: 0.10,
      twoStar: 0.32,
      oneStar: 0.58,
      abyssalCores: 0,
      crestChance: 0,
      crestCount: 0,
      pityThreshold: 0,
      pityTriggered: false,
    };
  }

  if (params.kind === 'ELITE') {
    if (lv >= 35) {
      return {
        weaponChance: 0.60,
        fiveStar: 0.04,
        fourStar: 0.58,
        threeStar: 0.38,
        twoStar: 0,
        oneStar: 0,
        abyssalCores: 0,
        crestChance: 0,
        crestCount: 0,
        pityThreshold: 0,
        pityTriggered: false,
      };
    }
    if (lv >= 15) {
      return {
        weaponChance: 0.52,
        fiveStar: 0,
        fourStar: 0.30,
        threeStar: 0.48,
        twoStar: 0.22,
        oneStar: 0,
        abyssalCores: 0,
        crestChance: 0,
        crestCount: 0,
        pityThreshold: 0,
        pityTriggered: false,
      };
    }
    return {
      weaponChance: 0.45,
      fiveStar: 0,
      fourStar: 0.18,
      threeStar: 0.42,
      twoStar: 0.40,
      oneStar: 0,
      abyssalCores: 0,
      crestChance: 0,
      crestCount: 0,
      pityThreshold: 0,
      pityTriggered: false,
    };
  }

  if (params.kind === 'CORNER') {
    const fiveStar = lv >= 35 ? 0.15 : 0.12;
    const fourStar = 0.28;
    const threeStar = 0.40;
    const twoStar = Number((1 - fiveStar - fourStar - threeStar).toFixed(4));
    return {
      weaponChance: 1.0,
      fiveStar,
      fourStar,
      threeStar,
      twoStar,
      oneStar: 0,
      abyssalCores: lv >= 50 ? 3 : lv >= 30 ? 2 : 1,
      crestChance: lv >= 15 ? 1.0 : 0.65,
      crestCount: lv >= 50 ? 2 : 1,
      pityThreshold: CORNER_PITY_THRESHOLD,
      pityTriggered: clears + 1 >= CORNER_PITY_THRESHOLD,
    };
  }

  if (params.kind === 'DUNGEON') {
    const soloBonus = params.isTrueSolo ? 0.04 : 0;
    const fiveStar = Number(((lv >= 35 ? 0.22 : 0.18) + soloBonus).toFixed(4));
    const fourStar = 0.34;
    const threeStar = 0.36;
    const twoStar = Number(Math.max(0, 1 - fiveStar - fourStar - threeStar).toFixed(4));
    return {
      weaponChance: 1.0,
      fiveStar,
      fourStar,
      threeStar,
      twoStar,
      oneStar: 0,
      abyssalCores: (lv >= 45 ? 4 : lv >= 25 ? 3 : 2) + (params.isTrueSolo ? 1 : 0),
      crestChance: 1.0,
      crestCount: (lv >= 45 ? 3 : lv >= 25 ? 2 : 1) + (params.isTrueSolo && lv >= 15 ? 1 : 0),
      pityThreshold: BOSS_PITY_THRESHOLD,
      pityTriggered: clears + 1 >= BOSS_PITY_THRESHOLD,
    };
  }

  // BOSS
  const fiveStar = lv >= 35 ? 0.18 : 0.14;
  const fourStar = 0.30;
  const threeStar = 0.38;
  const twoStar = Number((1 - fiveStar - fourStar - threeStar).toFixed(4));
  return {
    weaponChance: 1.0,
    fiveStar,
    fourStar,
    threeStar,
    twoStar,
    oneStar: 0,
    abyssalCores: lv >= 45 ? 3 : lv >= 15 ? 2 : 1,
    crestChance: lv >= 15 ? 1.0 : 0.65,
    crestCount: lv >= 45 ? 2 : 1,
    pityThreshold: BOSS_PITY_THRESHOLD,
    pityTriggered: clears + 1 >= BOSS_PITY_THRESHOLD,
  };
}

export interface RealmChestPreview {
  gold: number;
  exp: number;
  shards: number;
  materials: Array<{ id: string; count: number }>;
}

/** Computes guaranteed level-scaled currencies & materials for a realm's Wild Chest. */
export function getRealmChestRewards(realmLevel: number, realmMobIds: string[]): RealmChestPreview {
  const lv = Math.max(1, Math.round(realmLevel || 5));
  const gold = 350 + lv * 45;
  const exp = 200 + lv * 55;
  const shards = 75 + Math.round(lv * 2.5);

  const familySet = new Set<EnemyMaterialFamily>();
  realmMobIds.forEach(id => familySet.add(getEnemyMaterialFamily(id)));
  if (familySet.size === 0) {
    familySet.add('SLIME');
    familySet.add('WOLF');
    familySet.add('HAWK');
  }

  const baseCount = lv >= 35 ? 3 : 2;
  const materials: Array<{ id: string; count: number }> = Array.from(familySet).map(fam => ({
    id: getMaterialIdForFamily(fam),
    count: baseCount,
  }));

  if (lv >= 20) {
    materials.push({ id: 'mat-abyssal-core', count: lv >= 45 ? 2 : 1 });
  }
  if (lv >= 45) {
    materials.push({ id: 'mat-sovereign-crest', count: 1 });
  }

  return { gold, exp, shards, materials };
}

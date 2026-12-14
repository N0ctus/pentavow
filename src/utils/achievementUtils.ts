import { PlayerProfile, TitleBonusStats, TitleDefinition } from '../types/game';
import { STATIC_TITLE_BONUS_PER_UNLOCK, TITLE_DEFINITIONS, TITLE_MAP } from '../data/titles';
import { MAX_JOB_LEVEL } from '../data/jobs';

export interface TitleProgressEntry {
  title: TitleDefinition;
  current: number;
  target: number;
  unlocked: boolean;
  claimed: boolean;
  equipped: boolean;
}

export interface ComputedTitleModifiers extends TitleBonusStats {
  equippedTitle: TitleDefinition;
  unlockedCount: number;
  totalCount: number;
  staticHpPct: number;
  staticAtkPct: number;
  staticMatkPct: number;
}

/** Computes raw achievement counter progress from profile counters and existing save data. */
export function getTitleProgressValue(profile: PlayerProfile, titleId: string): number {
  const stats = profile.achievementStats || {};
  const maxUpgradeInSave = Object.values(profile.weaponUpgrades || {}).reduce(
    (mx, lv) => Math.max(mx, lv || 0),
    stats.maxForgeLevel || 0
  );
  const maxJobLevel = Object.values(profile.jobs || {}).reduce(
    (mx, j) => Math.max(mx, j?.level || 1),
    1
  );
  const hasMythic15 = Object.entries(profile.weaponUpgrades || {}).some(
    ([wId, lv]) => lv >= 15 && wId.startsWith('mythic-')
  ) || maxUpgradeInSave >= 15;
  const defeatedBossCount = Math.max(
    stats.bossKills || 0,
    Object.keys(profile.defeatedRealmBosses || {}).length
  );

  const totalKillsAll =
    stats.totalKills ||
    ((stats.slimeKills || 0) + (stats.wolfKills || 0) + (stats.hawkKills || 0) + (stats.cornerKills || 0) + defeatedBossCount);
  const dungeonCount = (stats.trueSoloClears || 0) + (stats.farplaneClears || 0);
  const unlockedSkinCount = Object.values(profile.unlockedSkins || {}).filter(Boolean).length;

  const def = TITLE_MAP[titleId];
  if (def?.metricKey) {
    switch (def.metricKey) {
      case 'TOTAL_KILLS':
        return totalKillsAll;
      case 'BOSS_AND_CORNER_KILLS':
        return defeatedBossCount + (stats.cornerKills || 0);
      case 'EXPEDITION_SCORE':
        return (stats.chestsOpened || 0) + dungeonCount * 6 + (stats.cornerKills || 0) * 2;
      case 'ARSENAL_SCORE':
        return (profile.inventory?.length || 0) + unlockedSkinCount * 2 + maxUpgradeInSave * 4;
      case 'SHOGUN_PRESTIGE':
        return (
          (profile.pvpStats?.wins || 0) * 6 +
          (profile.completedQuests?.length || 0) * 10 +
          maxJobLevel * 3 +
          Math.max(0, Math.floor(((profile.pvpStats?.elo || 1000) - 1000) / 8))
        );
    }
  }

  switch (titleId) {
    case 'title-novice-hunter':
      return 1;
    case 'title-sanctuary-pioneer':
      return profile.noviceGuide?.isCompleted || profile.customization?.title === 'Sanctuary Pioneer' ? 1 : 0;
    case 'title-ooze-bane':
      return stats.slimeKills || 0;
    case 'title-fangbreaker':
      return stats.wolfKills || 0;
    case 'title-sky-stalker':
      return stats.hawkKills || 0;
    case 'title-relic-explorer':
      return stats.chestsOpened || 0;
    case 'title-warden-crusher':
      return stats.cornerKills || 0;
    case 'title-calamity-vanquisher':
      return defeatedBossCount;
    case 'title-grand-forgemaster':
      return maxUpgradeInSave;
    case 'title-lone-wolf-legend':
      return stats.trueSoloClears || 0;
    case 'title-armory-sovereign':
      return profile.inventory?.length || 0;
    case 'title-abyssal-monarch':
      return stats.farplaneClears || 0;
    case 'title-ascended-vowkeeper':
      return maxJobLevel >= MAX_JOB_LEVEL && hasMythic15 ? 1 : 0;
    case 'title-blood-sand-ronin':
      return (profile.pvpStats?.wins || 0);
    case 'title-colosseum-champion':
      return (profile.unlockedTitleIds || []).includes('title-colosseum-champion') ? 1 : 0;
    case 'title-grandmaster-vows':
      return Math.max(profile.pvpStats?.elo || 1000, 0);
    default:
      return 0;
  }
}

/** Resolves the equipped TitleDefinition cleanly, falling back from legacy customization.title labels. */
export function resolveEquippedTitle(profile: PlayerProfile): TitleDefinition {
  if (profile.equippedTitleId && TITLE_MAP[profile.equippedTitleId]) {
    return TITLE_MAP[profile.equippedTitleId];
  }
  const legacyLabel = (profile.customization?.title || '').trim().toLowerCase();
  const byLabel = TITLE_DEFINITIONS.find(t => t.label.toLowerCase() === legacyLabel);
  return byLabel || TITLE_MAP['title-novice-hunter'];
}

/** Computes every title's unlock/claim/equip status for display in Passport & Honor UI. */
export function getAllTitleProgress(profile: PlayerProfile): TitleProgressEntry[] {
  const unlockedSet = new Set(profile.unlockedTitleIds || ['title-novice-hunter']);
  const claimedSet = new Set(profile.claimedAchievementIds || ['title-novice-hunter']);
  const equipped = resolveEquippedTitle(profile);

  return TITLE_DEFINITIONS.map(title => {
    const raw = getTitleProgressValue(profile, title.id);
    const current = Math.min(title.targetCount, raw);
    const unlocked = unlockedSet.has(title.id) || (title.shopHonorCost === undefined && raw >= title.targetCount);
    return {
      title,
      current,
      target: title.targetCount,
      unlocked,
      claimed: claimedSet.has(title.id),
      equipped: equipped.id === title.id,
    };
  });
}

/**
 * Single source of truth for static collection passives (+0.5% HP/ATK/MATK per unlocked title)
 * stacked with the active equipped title's perk.
 */
export function getTitleStatModifiers(profile: PlayerProfile): ComputedTitleModifiers {
  const entries = getAllTitleProgress(profile);
  const unlockedEntries = entries.filter(e => e.unlocked);
  const equippedTitle = resolveEquippedTitle(profile);
  const unlockedCount = Math.max(1, unlockedEntries.length);

  const staticHpPct = Number((unlockedCount * STATIC_TITLE_BONUS_PER_UNLOCK.hpPct).toFixed(1));
  const staticAtkPct = Number((unlockedCount * STATIC_TITLE_BONUS_PER_UNLOCK.atkPct).toFixed(1));
  const staticMatkPct = Number((unlockedCount * STATIC_TITLE_BONUS_PER_UNLOCK.matkPct).toFixed(1));

  const act = equippedTitle.stats;
  return {
    equippedTitle,
    unlockedCount,
    totalCount: TITLE_DEFINITIONS.length,
    staticHpPct,
    staticAtkPct,
    staticMatkPct,
    hpPct: staticHpPct + (act.hpPct || 0),
    atkPct: staticAtkPct + (act.atkPct || 0),
    matkPct: staticMatkPct + (act.matkPct || 0),
    defPct: act.defPct || 0,
    mdefPct: act.mdefPct || 0,
    critPct: act.critPct || 0,
    critDmgPct: act.critDmgPct || 0,
    dropLuckPct: act.dropLuckPct || 0,
    goldExpPct: act.goldExpPct || 0,
    honorBonusPct: act.honorBonusPct || 0,
  };
}

/** Formats a title's active stat perks into readable badge tokens. */
export function formatTitleStats(stats: TitleBonusStats): string[] {
  const parts: string[] = [];
  if (stats.hpPct) parts.push(`+${stats.hpPct}% HP`);
  if (stats.atkPct) parts.push(`+${stats.atkPct}% ATK`);
  if (stats.matkPct) parts.push(`+${stats.matkPct}% MATK`);
  if (stats.defPct) parts.push(`+${stats.defPct}% DEF`);
  if (stats.mdefPct) parts.push(`+${stats.mdefPct}% MDEF`);
  if (stats.critPct) parts.push(`+${stats.critPct}% Crit`);
  if (stats.critDmgPct) parts.push(`+${stats.critDmgPct}% Crit DMG`);
  if (stats.dropLuckPct) parts.push(`+${stats.dropLuckPct}% Drop Luck`);
  if (stats.goldExpPct) parts.push(`+${stats.goldExpPct}% Gold & EXP`);
  if (stats.honorBonusPct) parts.push(`+${stats.honorBonusPct}% Honor`);
  return parts;
}

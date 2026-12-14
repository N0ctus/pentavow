import { TitleDefinition, TitleRarity, TitleCategory, TitleMetricKey } from '../types/game';

interface ShogunSeed {
  label: string;
  desc: string;
  target: number;
}

function buildTrack(
  startNum: number,
  category: TitleCategory,
  metricKey: TitleMetricKey,
  reqTemplate: (target: number) => string,
  seeds: ShogunSeed[]
): TitleDefinition[] {
  return seeds.map((s, idx) => {
    const num = startNum + idx;
    const id = `title-shogun-${String(num).padStart(3, '0')}`;
    let rarity: TitleRarity = 'COMMON';
    let badgeClass = 'bg-slate-800/90 border-slate-500/70 text-slate-200';
    let textColorClass = 'text-slate-300';
    let pct = 2;

    if (idx >= 16) {
      rarity = 'MYTHIC';
      badgeClass = 'bg-gradient-to-r from-rose-950 via-amber-900/80 to-yellow-950 border-amber-300 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.45)]';
      textColorClass = 'text-amber-300';
      pct = 9 + (idx - 16);
    } else if (idx >= 12) {
      rarity = 'EPIC';
      badgeClass = 'bg-purple-950/90 border-purple-400/85 text-purple-200 shadow-[0_0_8px_rgba(168,85,247,0.3)]';
      textColorClass = 'text-purple-300';
      pct = 7;
    } else if (idx >= 8) {
      rarity = 'RARE';
      badgeClass = 'bg-amber-950/90 border-amber-400/80 text-amber-200';
      textColorClass = 'text-amber-300';
      pct = 5;
    } else if (idx >= 4) {
      rarity = 'UNCOMMON';
      badgeClass = 'bg-cyan-950/90 border-cyan-400/75 text-cyan-200';
      textColorClass = 'text-cyan-300';
      pct = 3;
    }

    const stats =
      category === 'HUNT'
        ? { atkPct: pct, critPct: Math.max(1, Math.floor(pct / 2)) }
        : category === 'BOSS'
        ? { hpPct: pct, atkPct: pct, matkPct: pct }
        : category === 'EXPLORATION'
        ? { goldExpPct: pct * 2, dropLuckPct: Math.max(1, Math.floor(pct / 2)) }
        : category === 'COLLECTION'
        ? { defPct: pct, mdefPct: pct, critDmgPct: pct }
        : { atkPct: pct, matkPct: pct, honorBonusPct: pct * 2 };

    return {
      id,
      label: s.label,
      rarity,
      category,
      badgeClass,
      textColorClass,
      description: s.desc,
      requirementLabel: reqTemplate(s.target),
      targetCount: s.target,
      metricKey,
      stats,
      reward: {
        gold: 250 + idx * 150,
        shards: 30 + idx * 12,
        ...(idx >= 14 ? { heroFeathers: 3 + (idx - 14) } : {}),
      },
    };
  });
}

const WAY_OF_WAR: ShogunSeed[] = [
  { label: 'Ashigaru Footman', desc: 'Mustered under the Shogunate banner for your first frontier campaigns.', target: 15 },
  { label: 'Bamboo Spearman', desc: 'Trained in disciplined spear formations guarding rural borders.', target: 35 },
  { label: 'Perimeter Sentry', desc: 'Stands tireless watch along Kamigawa’s misty stone walls.', target: 60 },
  { label: 'Watchtower Scout', desc: 'First to spot invading packs across emerald valleys.', target: 90 },
  { label: 'Crossroads Patrolman', desc: 'Keeps caravan roads clear from highway beasts and spirits.', target: 130 },
  { label: 'Border Skirmisher', desc: 'Veteran of swift vanguard clashes across contested realms.', target: 180 },
  { label: 'Samurai Retainer', desc: 'Sworn warrior entrusted with ancestral steel and clan honor.', target: 250 },
  { label: 'Sengoku Pikeman', desc: 'Breaks cavalry charges with unyielding pike ranks.', target: 340 },
  { label: 'Katana Duelist', desc: 'Cuts down agile raiders with crisp single-draw precision.', target: 450 },
  { label: 'Vanguard Bannerman', desc: 'Carries the gilded clan standard into dense enemy lines.', target: 600 },
  { label: 'Hatamoto Guard', desc: 'Trusted banner-knight protecting the high Shogunate inner court.', target: 780 },
  { label: 'Bakufu Captain', desc: 'Commands elite strike companies across hostile frontier territories.', target: 1000 },
  { label: 'Ashina Wolf Slayer', desc: 'Routs entire howling packs beneath blood-red autumn moons.', target: 1250 },
  { label: 'Echigo Spear Master', desc: 'Pierces fortress garrisons with lightning-fast polearm sweeps.', target: 1550 },
  { label: 'Kamigawa Stormbreaker', desc: 'Turns chaotic battles in a single decisive charge.', target: 1900 },
  { label: 'Crimson General', desc: 'Cloaked in scarlet battle-honors won across countless fields.', target: 2300 },
  { label: 'Grand Kensei Blade', desc: 'Achieved transcendent swordsmanship feared in every province.', target: 2800 },
  { label: 'Warring States Legend', desc: 'Name sung across taverns from Owari to the Demon Peaks.', target: 3500 },
  { label: 'Oni-Slaying Warlord', desc: 'Annihilates demonic hordes wherever dark rifts open.', target: 4200 },
  { label: 'Immortal Shogun of War', desc: 'Undefeated supreme commander of five thousand victories.', target: 5000 },
];

const BOSS_CONQUESTS: ShogunSeed[] = [
  { label: 'Shrine Outrider', desc: 'Challenged your first elite guardian patrolling distant shrines.', target: 1 },
  { label: 'Torii Gatekeeper', desc: 'Cleared threshold guardians standing watch beyond Safe Haven.', target: 2 },
  { label: 'Guardian Challenger', desc: 'Proved your blade against ruthless realm lieutenants.', target: 4 },
  { label: 'Frontier Stalker', desc: 'Hunted down apex predators lurking in far corners.', target: 6 },
  { label: 'Citadel Breaker', desc: 'Shattered fortified strongholds ruled by cursed generals.', target: 9 },
  { label: 'Demon General Slayer', desc: 'Cut down armored commanders of the abyssal vanguard.', target: 12 },
  { label: 'Cornerstone Champion', desc: 'Master of toppling elite Corner Guardians across realms.', target: 16 },
  { label: 'Oda Retribution', desc: 'Strikes down tyrannical warlords with relentless discipline.', target: 20 },
  { label: 'Uesugi Oathkeeper', desc: 'Upholds honorable victory against overwhelming boss titans.', target: 26 },
  { label: 'Takeda Charge Leader', desc: 'Shatters boss stances with furious cavalry momentum.', target: 32 },
  { label: 'Lord of Outer Keeps', desc: 'Claimed dominion over remote corner fortresses.', target: 40 },
  { label: 'Daimyo Nemesis', desc: 'No realm sovereign can withstand your five-weapon assault.', target: 48 },
  { label: 'Sovereign Vanquisher', desc: 'Toppled scores of world bosses across every biome.', target: 58 },
  { label: 'Titan Fall Conqueror', desc: 'Turns colossal calamities into stepping stones for mastery.', target: 70 },
  { label: 'Abyssal Punisher', desc: 'Purged the deepest corrupted overlords in the Farplane.', target: 85 },
  { label: 'High Marshal of Kamigawa', desc: 'Appointed Supreme Marshal of boss extermination.', target: 100 },
  { label: 'Calamity Shogun', desc: 'Walks straight into world-ending threats unscathed.', target: 115 },
  { label: 'Shatterer of Crowns', desc: 'Every tyrant crown lies broken beneath your boots.', target: 130 },
  { label: 'Overlord of Seven Seas', desc: 'Sovereign conqueror from volcanic rifts to astral shores.', target: 145 },
  { label: 'Supreme Shogun Conqueror', desc: 'Eternal vanquisher of a hundred and sixty realm lords.', target: 160 },
];

const EXPEDITIONS: ShogunSeed[] = [
  { label: 'Field Pilgrim', desc: 'Took your first steps beyond Kamigawa’s lanterns.', target: 3 },
  { label: 'Mossland Rover', desc: 'Mapped winding trails and hidden caches in emerald groves.', target: 6 },
  { label: 'Treasure Seeker', desc: 'Never passes a glinting wildland chest unexplored.', target: 10 },
  { label: 'Sanctuary Courier', desc: 'Delivered vital relays across dangerous wilderness gates.', target: 15 },
  { label: 'Hidden Cache Finder', desc: 'Sharp eye for concealed relics beneath ancient moss.', target: 22 },
  { label: 'Ruins Antiquarian', desc: 'Recovered forgotten artifacts inside sunken temple vaults.', target: 30 },
  { label: 'Forest Hermit', desc: 'Lives serenely alongside spirits in towering cedar wilds.', target: 40 },
  { label: 'Mountain Yamabushi', desc: 'Ascetic warrior conquering jagged highland summits.', target: 52 },
  { label: 'Celestial Pilgrim', desc: 'Entered forbidden dungeons shimmering with astral rifts.', target: 65 },
  { label: 'Solo Gauntlet Initiate', desc: 'Braved perilous trails relying solely on personal resolve.', target: 80 },
  { label: 'Shadow Raid Explorer', desc: 'Navigates dark citadels and guardian ambushes effortlessly.', target: 98 },
  { label: 'Moonlit Envoy', desc: 'Travels seamlessly between distant realm portals by night.', target: 118 },
  { label: 'Jade Shrine Seeker', desc: 'Uncovered every secret sanctuary hidden across provinces.', target: 140 },
  { label: 'Farplane Walker', desc: 'Walked across astral bridges linking seventy-eight realms.', target: 165 },
  { label: 'Labyrinth Conqueror', desc: 'Master of boss vaults and perilous dungeon labyrinths.', target: 195 },
  { label: 'Astral Vault Raider', desc: 'Plundered celestial treasure rooms guarded by ancient titans.', target: 230 },
  { label: 'Tengu Peak Climber', desc: 'Reached windswept shrines only storm hawks know.', target: 270 },
  { label: 'Archivist of the Shogun', desc: 'Charted every frontier corner in the Shogunate atlas.', target: 315 },
  { label: 'Eternal Realm Nomad', desc: 'Home is wherever the next world portal shimmers.', target: 365 },
  { label: 'Imperial Shogun Explorer', desc: 'Unrivaled discoverer of every realm, vault, and chest.', target: 420 },
];

const ARSENAL_MASTERY: ShogunSeed[] = [
  { label: 'Apprentice Armorer', desc: 'Began assembling a versatile deck of elemental weapons.', target: 15 },
  { label: 'Steel Collector', desc: 'Expanded your armory beyond starter sanctuary gear.', target: 28 },
  { label: 'Katana Connoisseur', desc: 'Appreciates balanced blades across all five elements.', target: 45 },
  { label: 'Mastercraft Squire', desc: 'Trained on the Kamigawa anvil refining rare armaments.', target: 65 },
  { label: 'Forgemaster Apprentice', desc: 'Sparks fly brightly as your blades climb past +5.', target: 88 },
  { label: 'Anvil Striker', desc: 'Beats raw ores and abyssal shards into lethal steel.', target: 115 },
  { label: 'Summonite Tinkerer', desc: 'Infused elemental summon crystals into cherished weapons.', target: 145 },
  { label: 'Bladesmith Artisan', desc: 'Crafts resonant steel praised by veteran hunters.', target: 180 },
  { label: 'Armor Bannerman', desc: 'Adorns diverse hero skins matching every class path.', target: 220 },
  { label: 'Armory Chamberlain', desc: 'Curates dozens of rare relics, bows, shields, and staves.', target: 265 },
  { label: 'Wardrobe Daimyo', desc: 'Commands a dazzling collection of samurai war-garments.', target: 315 },
  { label: 'Herald of Silk & Steel', desc: 'Unites unmatched fashion with devastating armory might.', target: 370 },
  { label: 'Collector of Ten Realms', desc: 'Gathered treasured relics spanning every biome.', target: 430 },
  { label: 'Treasury Quartermaster', desc: 'Oversees vaults brimming with four- and five-star relics.', target: 495 },
  { label: 'Muramasa Archivist', desc: 'Tamed cursed blades without succumbing to darkness.', target: 565 },
  { label: 'Masamune Heir', desc: 'Honors sacred smithing traditions with radiant perfection.', target: 640 },
  { label: 'Mythic Steel Scholar', desc: 'Studied ancient over-forge secrets beyond mortal bounds.', target: 720 },
  { label: 'Treasury Shogun', desc: 'Commands an imperial vault of hundreds of gleaming arms.', target: 810 },
  { label: 'Grand Armory Shogun', desc: 'Master of infinite decks, skins, and over-forged steel.', target: 900 },
  { label: 'Sovereign of Endless Steel', desc: 'Every blade, shield, and tome answers your call.', target: 1000 },
];

const SHOGUNATE_PRESTIGE: ShogunSeed[] = [
  { label: 'Colosseum Novice', desc: 'Stepped onto the burning sands of the ranked Colosseum.', target: 25 },
  { label: 'Arena Foot-Soldier', desc: 'Tested mettle in disciplined one-on-one duels.', target: 45 },
  { label: 'Sand-Pit Challenger', desc: 'Earned spectators’ cheers with crisp parry timing.', target: 70 },
  { label: 'Bakufu Arbitrator', desc: 'Enforces the martial code across duel arenas.', target: 100 },
  { label: 'Duelist of Kyoto', desc: 'Refined swift counter-ripostes fit for the capital.', target: 135 },
  { label: 'Edo Garrison Knight', desc: 'Sworn protector of the Shogunate’s citadel gates.', target: 175 },
  { label: 'Honorable Challenger', desc: 'Never flinches before furious PvP ultimate bursts.', target: 220 },
  { label: 'Shogunate Enforcer', desc: 'Maintains order through overwhelming martial authority.', target: 270 },
  { label: 'Regent Champion', desc: 'Victorious emissary representing the ruling Shogunate.', target: 325 },
  { label: 'Tokugawa Envoy', desc: 'Brings patient strategy and iron endurance to every clash.', target: 385 },
  { label: 'Mori Fleet Admiral', desc: 'Commands swift storm strikes sweeping across sea and land.', target: 450 },
  { label: 'Sanada Crimson Hero', desc: 'Fights fiercely against tenfold odds with unbroken spirit.', target: 520 },
  { label: 'Date One-Eyed Dragon', desc: 'Soars into battle draped in dark crescent ambition.', target: 600 },
  { label: 'Dragon of Echigo', desc: 'Master tactician revered as the avatar of war.', target: 690 },
  { label: 'Tiger of Kai', desc: 'Unmovable as a mountain, fierce as sweeping wildfire.', target: 790 },
  { label: 'Demon King of Owari', desc: 'Reshapes the warring realms under iron ambition.', target: 900 },
  { label: 'Kyoto Imperial Regent', desc: 'Elevated to supreme governance across all 17 classes.', target: 1020 },
  { label: 'Grand Chancellor of Steel', desc: 'Highest military authority beneath the astral canopy.', target: 1150 },
  { label: 'Shogun of the Eastern Sea', desc: 'Rules unchallenged from Kamigawa’s shrines to distant rifts.', target: 1300 },
  { label: 'Eternal Shogun of Pentavow', desc: 'The living legend who united steel, spirit, and all five vows.', target: 1500 },
];

export const SHOGUN_TITLES: TitleDefinition[] = [
  ...buildTrack(1, 'HUNT', 'TOTAL_KILLS', n => `Slay ${n.toLocaleString()} total enemies across all realms`, WAY_OF_WAR),
  ...buildTrack(21, 'BOSS', 'BOSS_AND_CORNER_KILLS', n => `Defeat ${n.toLocaleString()} World Bosses & Corner Guardians`, BOSS_CONQUESTS),
  ...buildTrack(41, 'EXPLORATION', 'EXPEDITION_SCORE', n => `Reach ${n.toLocaleString()} Expedition Score (Chests + Dungeons/Bosses)`, EXPEDITIONS),
  ...buildTrack(61, 'COLLECTION', 'ARSENAL_SCORE', n => `Reach ${n.toLocaleString()} Arsenal Score (Weapons + Skins + Forge)`, ARSENAL_MASTERY),
  ...buildTrack(81, 'PVP', 'SHOGUN_PRESTIGE', n => `Reach ${n.toLocaleString()} Shogun Prestige (Duels + Quests + Class Mastery)`, SHOGUNATE_PRESTIGE),
];

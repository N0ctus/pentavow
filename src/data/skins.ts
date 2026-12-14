import { JobType, Rarity } from '../types/game';

export interface HeroSkin {
  id: string;
  name: string;
  classType: JobType;
  folderName: string;
  rarity: Rarity;
  title: string;
  description: string;
  isDefault?: boolean;
}

export const ALL_HERO_SKINS: HeroSkin[] = [
  // ==========================================
  // 1. WARRIOR SKINS
  // ==========================================
  {
    id: 'skin_warrior_default',
    name: 'Katana Swordsman',
    classType: 'WARRIOR',
    folderName: 'warrior_default',
    rarity: 3,
    title: 'Bushido Initiate',
    description: 'Disciplined wandering samurai in cobalt blue haori.',
    isDefault: true
  },
  {
    id: 'skin_warrior_saito',
    name: 'Hajime Saito',
    classType: 'WARRIOR',
    folderName: 'warrior_saito',
    rarity: 5,
    title: 'Shinsengumi Iaijutsu Master',
    description: 'Third Unit Captain of the Shinsengumi, unmatched in left-handed quick-draw strikes.'
  },
  {
    id: 'skin_warrior_swordsmith',
    name: 'Muramasa Swordsmith',
    classType: 'WARRIOR',
    folderName: 'warrior_swordsmith',
    rarity: 4,
    title: 'Blade Forger',
    description: 'Master smith who tempers steel with volcanic fire.'
  },
  {
    id: 'skin_warrior_hijikata',
    name: 'Toshizo Hijikata',
    classType: 'WARRIOR',
    folderName: 'warrior_hijikata',
    rarity: 5,
    title: 'Demon Vice-Commander',
    description: 'Ruthless tactician wielding fierce discipline and unwavering blade loyalty.'
  },

  // ==========================================
  // 2. GUARDIAN SKINS
  // ==========================================
  {
    id: 'skin_guardian_default',
    name: 'Cross Spearman',
    classType: 'GUARDIAN',
    folderName: 'guardian_default',
    rarity: 3,
    title: 'Iron Bastion',
    description: 'Heavy armor defender wielding a cross-tipped battle lance.',
    isDefault: true
  },
  {
    id: 'skin_guardian_elite',
    name: 'Imperial Royal Guard',
    classType: 'GUARDIAN',
    folderName: 'guardian_elite',
    rarity: 4,
    title: 'Golden Fortress',
    description: 'Elite imperial citadel sentry adorned in gilded dragon-crest armor.'
  },
  {
    id: 'skin_guardian_cavalry',
    name: 'Heavy War Cavalry',
    classType: 'GUARDIAN',
    folderName: 'guardian_cavalry',
    rarity: 5,
    title: 'Armored Steed Titan',
    description: 'Frontline iron vanguard mounted upon an unstoppable armored warhorse.'
  },

  // ==========================================
  // 3. BERSERKER SKINS
  // ==========================================
  {
    id: 'skin_berserker_default',
    name: 'Sword Master Champion',
    classType: 'BERSERKER',
    folderName: 'berserker_default',
    rarity: 5,
    title: 'Fury Champion',
    description: 'Fierce master of dual katanas and unchecked battle fury, delivering relentless hundred-slash strikes.',
    isDefault: true
  },
  {
    id: 'skin_berserker_saint',
    name: 'Blue Flame Sword Saint',
    classType: 'BERSERKER',
    folderName: 'berserker_saint',
    rarity: 4,
    title: 'Ethereal Sword Saint',
    description: 'Battle-hardened champion enveloped in ethereal azure flames, cleaving through enemy lines.'
  },
  {
    id: 'skin_berserker_werewolf',
    name: 'Feral Werewolf Champion',
    classType: 'BERSERKER',
    folderName: 'berserker_werewolf',
    rarity: 4,
    title: 'Beast Champion',
    description: 'Savage lycanthropic warrior tearing through frontline foes with bloodthirsty frenzy.'
  },

  // ==========================================
  // 4. ROGUE SKINS
  // ==========================================
  {
    id: 'skin_rogue_default',
    name: 'Shadow Ninja',
    classType: 'ROGUE',
    folderName: 'rogue_default',
    rarity: 3,
    title: 'Shinobi Operative',
    description: 'Masked shadow infiltrator equipped with concealed ninjato and shuriken.',
    isDefault: true
  },
  {
    id: 'skin_rogue_hanzo',
    name: 'Hanzo Hattori',
    classType: 'ROGUE',
    folderName: 'rogue_hanzo',
    rarity: 5,
    title: 'Iga Shadow Grandmaster',
    description: 'Legendary shinobi leader who commands darkness and lethal shadow clones.'
  },
  {
    id: 'skin_rogue_goemon',
    name: 'Ishikawa Goemon',
    classType: 'ROGUE',
    folderName: 'rogue_goemon',
    rarity: 4,
    title: 'Phantom Thief',
    description: 'Mounted folk hero who slips through fortress walls under cover of night.'
  },

  // ==========================================
  // 5. ASSASSIN SKINS
  // ==========================================
  {
    id: 'skin_assassin_default',
    name: 'Fuma Kunoichi',
    classType: 'ASSASSIN',
    folderName: 'assassin_default',
    rarity: 4,
    title: 'Lethal Shadowblade',
    description: 'Deadly agile assassin wielding twin poison daggers with grace.',
    isDefault: true
  },
  {
    id: 'skin_assassin_okita',
    name: 'Souji Okita',
    classType: 'ASSASSIN',
    folderName: 'assassin_okita',
    rarity: 5,
    title: 'First Unit Genius',
    description: 'Prodigious sword genius whose three-stage thrust leaves no escape.'
  },
  {
    id: 'skin_assassin_pirate',
    name: 'Corsair Assassin',
    classType: 'ASSASSIN',
    folderName: 'assassin_pirate',
    rarity: 3,
    title: 'Swashbuckler',
    description: 'Reckless maritime raider who blinds opponents with powder and cutlass.'
  },

  // ==========================================
  // 6. HUNTER SKINS
  // ==========================================
  {
    id: 'skin_hunter_default',
    name: 'Longbow Archer',
    classType: 'HUNTER',
    folderName: 'hunter_default',
    rarity: 3,
    title: 'Forest Scout',
    description: 'Keen-eyed marksman armed with a traditional yumi war bow.',
    isDefault: true
  },
  {
    id: 'skin_hunter_hawkeye',
    name: 'Hawkeye Sniper',
    classType: 'HUNTER',
    folderName: 'hunter_hawkeye',
    rarity: 4,
    title: 'Eagle-Eye Marksman',
    description: 'Deadeye ranger capable of piercing armored foes across impossible distances.'
  },
  {
    id: 'skin_hunter_greenwind',
    name: 'Green Wind Ranger',
    classType: 'HUNTER',
    folderName: 'hunter_greenwind',
    rarity: 4,
    title: 'Gale Hunter',
    description: 'Nature-attuned stalker cloaked in leaves, firing arrows laced with wind.'
  },
  {
    id: 'skin_hunter_musketeer',
    name: 'Imperial Musketeer',
    classType: 'HUNTER',
    folderName: 'hunter_musketeer',
    rarity: 5,
    title: 'Matchlock Gunslinger',
    description: 'Revolutionary rifleman wielding devastating black-powder firearms.'
  },

  // ==========================================
  // 7. MAGE SKINS
  // ==========================================
  {
    id: 'skin_mage_default',
    name: 'Heaven Messenger',
    classType: 'MAGE',
    folderName: 'mage_default',
    rarity: 3,
    title: 'Celestial Mystic',
    description: 'Apprentice elementalist wrapped in flowing ceremonial robes.',
    isDefault: true
  },
  {
    id: 'skin_mage_warden',
    name: 'Heaven Warden',
    classType: 'MAGE',
    folderName: 'mage_warden',
    rarity: 4,
    title: 'Arcane Scribe',
    description: 'Guardian of cosmic celestial scrolls wielding elemental arcane power.'
  },
  {
    id: 'skin_mage_musketeer',
    name: 'Spell-Slinger Musketeer',
    classType: 'MAGE',
    folderName: 'mage_musketeer',
    rarity: 4,
    title: 'Mana Carbineer',
    description: 'Infuses magic crystals into gun cartridges for explosive spell shots.'
  },

  // ==========================================
  // 8. ARCHMAGE SKINS
  // ==========================================
  {
    id: 'skin_archmage_default',
    name: 'Master Onmyoji',
    classType: 'ARCHMAGE',
    folderName: 'archmage_default',
    rarity: 5,
    title: 'Yin-Yang Diviner',
    description: 'Grandmaster of the five elements and master of protective barrier wards.',
    isDefault: true
  },
  {
    id: 'skin_archmage_miko',
    name: 'Celestial Star Maiden',
    classType: 'ARCHMAGE',
    folderName: 'archmage_miko',
    rarity: 4,
    title: 'Starlight Oracle',
    description: 'Channels constellations through sacred bells to shower enemies in starfire.'
  },
  {
    id: 'skin_archmage_dancer',
    name: 'Cherry Blossom Dancer',
    classType: 'ARCHMAGE',
    folderName: 'archmage_dancer',
    rarity: 4,
    title: 'Spiritual Kagura',
    description: 'Performs hypnotic spiritual fan dances evoking torrential storms.'
  },

  // ==========================================
  // 9. WARLOCK SKINS
  // ==========================================
  {
    id: 'skin_warlock_default',
    name: 'Demon God Spearman',
    classType: 'WARLOCK',
    folderName: 'warlock_default',
    rarity: 4,
    title: 'Demonic Lancer',
    description: 'Corrupted warrior channeling forbidden nether seals into battle.',
    isDefault: true
  },
  {
    id: 'skin_warlock_puppet',
    name: 'Corpse Puppet Master',
    classType: 'WARLOCK',
    folderName: 'warlock_puppet',
    rarity: 4,
    title: 'Puppeteer of Shadows',
    description: 'Animates spectral wooden puppets through dark binding strings.'
  },
  {
    id: 'skin_warlock_karakuri',
    name: 'Karakuri Demon Automaton',
    classType: 'WARLOCK',
    folderName: 'warlock_karakuri',
    rarity: 5,
    title: 'Cursed Mech',
    description: 'Ancient occult clockwork golem possessed by demonic spirits.'
  },

  // ==========================================
  // 10. DEATH KNIGHT SKINS
  // ==========================================
  {
    id: 'skin_death_knight_default',
    name: 'Purgatory Demon Spearman',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_default',
    rarity: 4,
    title: 'Hellfire Lancer',
    description: 'Armored reaper bound by cursed soul contracts from the underworld.',
    isDefault: true
  },
  {
    id: 'skin_death_knight_horseman',
    name: 'Dread Steed Cavalier',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_horseman',
    rarity: 5,
    title: 'Abyssal Rider',
    description: 'Rides an armored nightmare horse, trampling the living in frostfire.'
  },
  {
    id: 'skin_death_knight_bandit',
    name: 'Cursed Bandit Warlord',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_bandit',
    rarity: 3,
    title: 'Outlaw Marauder',
    description: 'Brutal mercenary who surrendered his humanity for unholy fortitude.'
  },

  // ==========================================
  // 11. DEMON HUNTER SKINS
  // ==========================================
  {
    id: 'skin_demon_hunter_default',
    name: 'Chikage Kazama',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_default',
    rarity: 5,
    title: 'Pure-Blood Oni Lord',
    description: 'Chieftain of the Kazama clan wielding primordial demon swordsmanship.',
    isDefault: true
  },
  {
    id: 'skin_demon_hunter_werewolf',
    name: 'Feral Werewolf Warrior',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_werewolf',
    rarity: 4,
    title: 'Blood Hunter',
    description: 'Unleashes feral lycanthropic claws in relentless close-quarters combat.'
  },
  {
    id: 'skin_demon_hunter_demon',
    name: 'Demon Sovereign',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_demon',
    rarity: 4,
    title: 'Horned Titan',
    description: 'Embraces the demonic horns of sacrifice to decimate enemy lines.'
  },

  // ==========================================
  // 12. PRIEST SKINS
  // ==========================================
  {
    id: 'skin_priest_default',
    name: 'Golden Sun Princess',
    classType: 'PRIEST',
    folderName: 'priest_default',
    rarity: 5,
    title: 'Solar Shrine Maiden',
    description: 'Radiant anime shrine maiden in sacred white and gold robes, channeling divine miracles and holy light.',
    isDefault: true
  },
  {
    id: 'skin_priest_missionary',
    name: 'Apostle of Light',
    classType: 'PRIEST',
    folderName: 'priest_missionary',
    rarity: 3,
    title: 'Holy Missionary',
    description: 'Humble divine pilgrim channeling pure restorative miracles.'
  },
  {
    id: 'skin_priest_princess',
    name: 'Cherry Blossom Priestess',
    classType: 'PRIEST',
    folderName: 'priest_princess',
    rarity: 4,
    title: 'Blossom Maiden',
    description: 'Graceful shrine dancer whose sacred prayers restore vitality to all nearby hunters.'
  },

  // ==========================================
  // 13. PALADIN SKINS
  // ==========================================
  {
    id: 'skin_paladin_default',
    name: 'Blue Flame Sword Saint',
    classType: 'PALADIN',
    folderName: 'paladin_default',
    rarity: 5,
    title: 'Radiant Blade',
    description: 'Holy knight empowered by sacred blue fire that purges darkness.',
    isDefault: true
  },
  {
    id: 'skin_paladin_harada',
    name: 'Sanosuke Harada',
    classType: 'PALADIN',
    folderName: 'paladin_harada',
    rarity: 4,
    title: 'Holy Paladin Spear Saint',
    description: 'Valiant spear paladin whose sacred spear thrusts defend comrades with holy devotion.'
  },
  {
    id: 'skin_paladin_holybeast',
    name: 'Holy Beast Cavalier',
    classType: 'PALADIN',
    folderName: 'paladin_holybeast',
    rarity: 4,
    title: 'Blessed Lancer',
    description: 'Rides into the fray atop a celestial sacred stallion.'
  },

  // ==========================================
  // 14. DRUID SKINS
  // ==========================================
  {
    id: 'skin_druid_default',
    name: 'Inugami Wolf Master',
    classType: 'DRUID',
    folderName: 'druid_default',
    rarity: 4,
    title: 'Spiritual Beastmaster',
    description: 'Bonds with a sacred white inugami wolf spirit in symbiotic harmony.',
    isDefault: true
  },
  {
    id: 'skin_druid_tiger',
    name: 'Wild Tiger Shifter',
    classType: 'DRUID',
    folderName: 'druid_tiger',
    rarity: 4,
    title: 'Primal Fang',
    description: 'Transforms into a predatory tiger to pounce and rend prey.'
  },
  {
    id: 'skin_druid_whitetiger',
    name: 'Celestial White Tiger',
    classType: 'DRUID',
    folderName: 'druid_whitetiger',
    rarity: 5,
    title: 'Byakko Sovereign',
    description: 'Reincarnation of the mythical Byakko white tiger guarding sacred groves.'
  },

  // ==========================================
  // 15. SHAMAN SKINS
  // ==========================================
  {
    id: 'skin_shaman_default',
    name: 'Inari Fox Deity',
    classType: 'SHAMAN',
    folderName: 'shaman_default',
    rarity: 5,
    title: 'Kitsune Sovereign',
    description: 'Spiritual avatar of the fox goddess commanding elemental spirit orbs.',
    isDefault: true
  },
  {
    id: 'skin_shaman_blackclaw',
    name: 'Black-Claw Storm Shaman',
    classType: 'SHAMAN',
    folderName: 'shaman_blackclaw',
    rarity: 4,
    title: 'Thunder Shifter',
    description: 'Channels fierce gale and storm lightning through ancestral tiger claws.'
  },

  // ==========================================
  // 16. MONK SKINS
  // ==========================================
  {
    id: 'skin_monk_default',
    name: 'Ascetic Staff Monk',
    classType: 'MONK',
    folderName: 'monk_default',
    rarity: 3,
    title: 'Zen Martial Artist',
    description: 'Disciplined ascetic warrior monk wielding prayer beads and staff.',
    isDefault: true
  },
  {
    id: 'skin_monk_toudou',
    name: 'Heisuke Toudou',
    classType: 'MONK',
    folderName: 'monk_toudou',
    rarity: 4,
    title: 'Eighth Unit Spear Champion',
    description: 'Youngest captain of the Shinsengumi, nimble and spirited in melee combat.'
  },
  {
    id: 'skin_monk_combosaint',
    name: 'Grandmaster Chi Striker',
    classType: 'MONK',
    folderName: 'monk_combosaint',
    rarity: 5,
    title: 'Enlightened Palm',
    description: 'Attains supreme spiritual enlightenment, unleashing destructive chi palms.'
  },

  // ==========================================
  // 17. EVOKER SKINS
  // ==========================================
  {
    id: 'skin_evoker_default',
    name: 'Emerald Dragon Evoker',
    classType: 'EVOKER',
    folderName: 'evoker_default',
    rarity: 5,
    title: 'Primordial Dragon Rider',
    description: 'Horned draconic sovereign riding an emerald sky serpent, channeling primordial storms and astral flame.',
    isDefault: true
  },
  {
    id: 'skin_evoker_bontenmaru',
    name: 'Bontenmaru One-Eyed Dragon',
    classType: 'EVOKER',
    folderName: 'evoker_bontenmaru',
    rarity: 5,
    title: 'One-Eyed Dragon Lord',
    description: 'Legendary dragon sovereign wielding dual dragon blades engulfed in primordial cosmic fire.'
  },
  {
    id: 'skin_evoker_pegasus',
    name: 'Celestial Storm Lancer',
    classType: 'EVOKER',
    folderName: 'evoker_pegasus',
    rarity: 4,
    title: 'Storm Dragon Lancer',
    description: 'Soars through thunderstorms on celestial wings, raining draconic lightning and astral gale.'
  },

  // ==========================================
  // 18. SENRAN SAMURAI LEGENDS & CROSSOVER SKINS
  // ==========================================
  {
    id: 'skin_warrior_musashi',
    name: 'Musashi Miyamoto',
    classType: 'WARRIOR',
    folderName: 'warrior_musashi',
    rarity: 5,
    title: 'Niten Ichi-ryu Grandmaster',
    description: 'Peerless wandering duelist commanding surging azure water-dragon twin blades.'
  },
  {
    id: 'skin_guardian_tadakatsu',
    name: 'Tadakatsu Honda',
    classType: 'GUARDIAN',
    folderName: 'guardian_tadakatsu',
    rarity: 5,
    title: 'Unmatched Steel Titan',
    description: 'Unbreakable armored colossus wielding the legendary emerald-edge Tonbokiri.'
  },
  {
    id: 'skin_berserker_katsuie',
    name: 'Katsuie Shibata',
    classType: 'BERSERKER',
    folderName: 'berserker_katsuie',
    rarity: 4,
    title: 'Oni Shibata Charger',
    description: 'Fierce frontline vanguard smashing battlements with twin heavy battle axes.'
  },
  {
    id: 'skin_rogue_sarutobi',
    name: 'Sasuke Sarutobi',
    classType: 'ROGUE',
    folderName: 'rogue_sarutobi',
    rarity: 4,
    title: 'Sanada Ten Braves Shinobi',
    description: 'Supersonic shadow scout riding tempest crow winds and verdant gale kunai.'
  },
  {
    id: 'skin_assassin_gennosuke',
    name: 'Gennosuke Kouga',
    classType: 'ASSASSIN',
    folderName: 'assassin_gennosuke',
    rarity: 4,
    title: 'Kouga Eye Master',
    description: 'Master of the Mystic Eyes who turns every enemy counterattack back upon its caster.'
  },
  {
    id: 'skin_hunter_saika',
    name: 'Magoichi Saika',
    classType: 'HUNTER',
    folderName: 'hunter_saika',
    rarity: 4,
    title: 'Saika Mercenary Captain',
    description: 'Deadeye sharpshooter unleashing blistering matchlock volleys in crimson coats.'
  },
  {
    id: 'skin_mage_neptune',
    name: 'Neptune (Planeptune)',
    classType: 'MAGE',
    folderName: 'mage_neptune',
    rarity: 5,
    title: 'Dimensional Protagonist',
    description: 'Cheerful dimension-hopper channeling radiant astral sword beams and starlight slashes.'
  },
  {
    id: 'skin_archmage_noire',
    name: 'Noire (Lastation)',
    classType: 'ARCHMAGE',
    folderName: 'archmage_noire',
    rarity: 5,
    title: 'Crimson Lotus Arcanist',
    description: 'Regal obsidian duelist invoking celestial radiance bursts and rose-steel spells.'
  },
  {
    id: 'skin_warlock_oichi',
    name: 'Oichi (Abyssal Hands)',
    classType: 'WARLOCK',
    folderName: 'warlock_oichi',
    rarity: 4,
    title: 'Maid of Shadow Hands',
    description: 'Melancholic noblewoman summoning towering spectral shadow palms from dark pools.'
  },
  {
    id: 'skin_death_knight_kurozonae',
    name: 'Messhi Kurozonae',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_kurozonae',
    rarity: 3,
    title: 'Obsidian Horseman',
    description: 'Black-armored calamity rider cleaving lines atop a shadow warhorse.'
  },
  {
    id: 'skin_demon_hunter_masamune',
    name: 'Masamune Date (Six Claws)',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_masamune',
    rarity: 5,
    title: 'One-Eyed Dragon',
    description: 'Oshu warlord wielding six lightning-charged katana claws at blinding speed.'
  },
  {
    id: 'skin_priest_vert',
    name: 'Vert (Leanbox)',
    classType: 'PRIEST',
    folderName: 'priest_vert',
    rarity: 5,
    title: 'Emerald Tempest Oracle',
    description: 'Elegant holy lance maiden radiating emerald sanctuary blessings across allies.'
  },
  {
    id: 'skin_paladin_satake',
    name: 'Yoshishige Satake',
    classType: 'PALADIN',
    folderName: 'paladin_satake',
    rarity: 3,
    title: 'Heaven-Blessed Demon Ogre',
    description: 'Golden-horned bastion knight infused with blazing solar retribution.'
  },
  {
    id: 'skin_druid_jiraiya',
    name: 'Jiraiya (Toad Sage)',
    classType: 'DRUID',
    folderName: 'druid_jiraiya',
    rarity: 4,
    title: 'Gallant Toad Hermit',
    description: 'Accompanied by giant spirit toads, invoking wild river tides and nature flame.'
  },
  {
    id: 'skin_shaman_jinrai',
    name: 'Jinrai Aozonae',
    classType: 'SHAMAN',
    folderName: 'shaman_jinrai',
    rarity: 3,
    title: 'Azure Thunder General',
    description: 'Sky-armored storm rider channeling cracking azure lightning halberds.'
  },
  {
    id: 'skin_monk_inshun',
    name: 'Inshun Hozoin',
    classType: 'MONK',
    folderName: 'monk_inshun',
    rarity: 3,
    title: 'Hozoin Spear Prodigy',
    description: 'Disciplined temple lancer unleashing silver crescent-spear flurries.'
  },
  {
    id: 'skin_evoker_seiryu',
    name: 'Seiryu Masakage',
    classType: 'EVOKER',
    folderName: 'evoker_seiryu',
    rarity: 4,
    title: 'Azure Dragon General',
    description: 'Draconic Takeda vanguard calling forth roaring cobalt dragon breath.'
  },

  // ==========================================
  // 19. ELEMENTAL CHROMA & PRESTIGE VARIANTS
  // ==========================================
  {
    id: 'skin_shaman_jinrai_crimson',
    name: 'Crimson Ashura Jinrai',
    classType: 'SHAMAN',
    folderName: 'shaman_jinrai_crimson',
    rarity: 5,
    title: 'Scarlet Thunder Sovereign',
    description: 'Scorching crimson lightning variant of the storm cavalry vanguard Jinrai.'
  },
  {
    id: 'skin_shaman_blackclaw_frost',
    name: 'Glacier Fang Tempest',
    classType: 'SHAMAN',
    folderName: 'shaman_blackclaw_frost',
    rarity: 4,
    title: 'Frostbite Tiger Shifter',
    description: 'Calls down glacial sleet and cerulean spirit fangs across frozen peaks.'
  },
  {
    id: 'skin_shaman_default_sakura',
    name: 'Jade Spirit Kitsune',
    classType: 'SHAMAN',
    folderName: 'shaman_default_sakura',
    rarity: 4,
    title: 'Emerald Nine-Tail Oracle',
    description: 'Veridian spirit-fire avatar weaving emerald kitsune lanterns.'
  },
  {
    id: 'skin_monk_inshun_inferno',
    name: 'Inferno Crimson Inshun',
    classType: 'MONK',
    folderName: 'monk_inshun_inferno',
    rarity: 5,
    title: 'Blazing Spear Prodigy',
    description: 'Channels blistering crimson lightning along the Hozoin cross-spear.'
  },
  {
    id: 'skin_druid_jiraiya_jade',
    name: 'Jade Sage Jiraiya',
    classType: 'DRUID',
    folderName: 'druid_jiraiya_jade',
    rarity: 5,
    title: 'Emerald Toad Hermit',
    description: 'Secret arts variant summoning jade-flame toad spirits and twilight waves.'
  },
  {
    id: 'skin_warrior_musashi_abyss',
    name: 'Void Blade Musashi',
    classType: 'WARRIOR',
    folderName: 'warrior_musashi_abyss',
    rarity: 5,
    title: 'Dusk Dual-Sword Saint',
    description: 'Master of Niten Ichi-ryu wielding twin violet void-forged katanas.'
  },
  {
    id: 'skin_evoker_seiryu_suzaku',
    name: 'Suzaku Vermilion Seiryu',
    classType: 'EVOKER',
    folderName: 'evoker_seiryu_suzaku',
    rarity: 5,
    title: 'Phoenix Wyrm General',
    description: 'Awakened vermilion-flame form commanding solar dragonfire.'
  },
  {
    id: 'skin_priest_miko_celestial',
    name: 'Celestial Violet Miko',
    classType: 'PRIEST',
    folderName: 'priest_miko_celestial',
    rarity: 5,
    title: 'Astral Shrine Archer',
    description: 'Ornate violet shrine hakama and gilded starlight longbow.'
  },
  // ==========================================
  // 20. BALANCED CLASS EXPANSION CHROMA SKINS (8 PER CLASS)
  // ==========================================
  {
    id: 'skin_warrior_hijikata_crimson',
    name: 'Crimson Shinsengumi Hijikata',
    classType: 'WARRIOR',
    folderName: 'warrior_hijikata_crimson',
    rarity: 5,
    title: 'Scarlet Demon Vice-Commander',
    description: 'Swaps indigo Shinsengumi haori for blazing crimson spirit aura.'
  },
  {
    id: 'skin_warrior_saito_gold',
    name: 'Golden Wolf Saito',
    classType: 'WARRIOR',
    folderName: 'warrior_saito_gold',
    rarity: 4,
    title: 'Gilded Fang Swordsman',
    description: 'Imperial gold sword arcs slicing like sunrise lightning.'
  },
  {
    id: 'skin_guardian_tadakatsu_cobalt',
    name: 'Tempest Cobalt Tadakatsu',
    classType: 'GUARDIAN',
    folderName: 'guardian_tadakatsu_cobalt',
    rarity: 5,
    title: 'Azure Storm Spear',
    description: 'Wields roaring cobalt gale-lightning around sapphire greatplate.'
  },
  {
    id: 'skin_guardian_tadakatsu_gold',
    name: 'Solar Bastion Tadakatsu',
    classType: 'GUARDIAN',
    folderName: 'guardian_tadakatsu_gold',
    rarity: 5,
    title: 'Gilded Spear Fortress',
    description: 'Forged in golden citadel flames with unbreakable crimson crests.'
  },
  {
    id: 'skin_guardian_elite_cobalt',
    name: 'Sapphire Shield Warden',
    classType: 'GUARDIAN',
    folderName: 'guardian_elite_cobalt',
    rarity: 4,
    title: 'Azure Phalanx',
    description: 'Royal sapphire citadel plate forged to hold any siege line.'
  },
  {
    id: 'skin_guardian_cavalry_emerald',
    name: 'Verdant Lance Sentinel',
    classType: 'GUARDIAN',
    folderName: 'guardian_cavalry_emerald',
    rarity: 4,
    title: 'Jade Iron Charger',
    description: 'Jade-armored heavy lancer charging through enchanted thickets.'
  },
  {
    id: 'skin_berserker_katsuie_inferno',
    name: 'Inferno Demon Katsuie',
    classType: 'BERSERKER',
    folderName: 'berserker_katsuie_inferno',
    rarity: 5,
    title: 'Ember Halberd Oni',
    description: 'Gold-plated berserker armor burning with crimson battle lust.'
  },
  {
    id: 'skin_berserker_katsuie_abyss',
    name: 'Abyssal Axe Katsuie',
    classType: 'BERSERKER',
    folderName: 'berserker_katsuie_abyss',
    rarity: 4,
    title: 'Void Cleaver',
    description: 'Phantom amethyst halberd cleaving shadows across the frontline.'
  },
  {
    id: 'skin_berserker_default_crimson',
    name: 'Goldflame Warlord',
    classType: 'BERSERKER',
    folderName: 'berserker_default_crimson',
    rarity: 4,
    title: 'Solar Greataxe',
    description: 'Cobalt ironplate ablaze with molten sunfire.'
  },
  {
    id: 'skin_berserker_werewolf_blood',
    name: 'Bloodmoon Dire Ravager',
    classType: 'BERSERKER',
    folderName: 'berserker_werewolf_blood',
    rarity: 5,
    title: 'Crimson Moon Fang',
    description: 'Red-furred alpha beast bathed in crimson eclipse fury.'
  },
  {
    id: 'skin_rogue_sarutobi_jade',
    name: 'Jade Tempest Sarutobi',
    classType: 'ROGUE',
    folderName: 'rogue_sarutobi_jade',
    rarity: 5,
    title: 'Emerald Whirlwind',
    description: 'Jade wind shinobi dashing beside his obsidian crow companion.'
  },
  {
    id: 'skin_rogue_sarutobi_cobalt',
    name: 'Azure Gale Sarutobi',
    classType: 'ROGUE',
    folderName: 'rogue_sarutobi_cobalt',
    rarity: 4,
    title: 'Sapphire Cyclone',
    description: 'Lightning-blue wind shinobi summoning spinning sky vortices.'
  },
  {
    id: 'skin_rogue_hanzo_crimson',
    name: 'Scarlet Shadow Hanzo',
    classType: 'ROGUE',
    folderName: 'rogue_hanzo_crimson',
    rarity: 5,
    title: 'Blood-Mist Ninja',
    description: 'Master assassin in blood-crimson garb emerging from red smoke.'
  },
  {
    id: 'skin_rogue_goemon_emerald',
    name: 'Emerald Phantom Goemon',
    classType: 'ROGUE',
    folderName: 'rogue_goemon_emerald',
    rarity: 4,
    title: 'Jade Night-Thief',
    description: 'Velvet emerald shinobi striking swiftly under moonlit eaves.'
  },
  {
    id: 'skin_assassin_gennosuke_crimson',
    name: 'Scarlet Shadow Gennosuke',
    classType: 'ASSASSIN',
    folderName: 'assassin_gennosuke_crimson',
    rarity: 5,
    title: 'Crimson Iga Eye',
    description: 'Scarlet-robed ninja unleashing blood-red iaido slashes.'
  },
  {
    id: 'skin_assassin_okita_crimson',
    name: 'Blood Blossom Okita',
    classType: 'ASSASSIN',
    folderName: 'assassin_okita_crimson',
    rarity: 5,
    title: 'Crimson Petal First-Captain',
    description: 'Sweeps autumn blood-petals along every razor-sharp lunge.'
  },
  {
    id: 'skin_assassin_default_violet',
    name: 'Twilight Blade Ronin',
    classType: 'ASSASSIN',
    folderName: 'assassin_default_violet',
    rarity: 4,
    title: 'Dusk Venom Blade',
    description: 'Violet-cloaked nightstalker veiled in amethyst shadow mist.'
  },
  {
    id: 'skin_assassin_pirate_emerald',
    name: 'Jade Corsair Assassin',
    classType: 'ASSASSIN',
    folderName: 'assassin_pirate_emerald',
    rarity: 3,
    title: 'Sea-Jade Cutlass',
    description: 'Jade coat and gilded blade forged for swift dual ambushes.'
  },
  {
    id: 'skin_hunter_saika_azure',
    name: 'Azure Volt Saika',
    classType: 'HUNTER',
    folderName: 'hunter_saika_azure',
    rarity: 5,
    title: 'Sapphire Fusilier',
    description: 'Fires supercharged azure plasma volleys from twin pistols.'
  },
  {
    id: 'skin_hunter_hawkeye_cobalt',
    name: 'Frostwind Hawkeye',
    classType: 'HUNTER',
    folderName: 'hunter_hawkeye_cobalt',
    rarity: 4,
    title: 'Glacier Falconer',
    description: 'Ice-blue coat sharp-shooter loosing piercing frost bolts.'
  },
  {
    id: 'skin_hunter_musketeer_emerald',
    name: 'Verdant Dragoon Musketeer',
    classType: 'HUNTER',
    folderName: 'hunter_musketeer_emerald',
    rarity: 4,
    title: 'Forest Ranger Carbine',
    description: 'Emerald-plumed sharpshooter guarding frontier trails.'
  },
  {
    id: 'skin_mage_neptune_sakura',
    name: 'Sakura Cyber Neptune',
    classType: 'MAGE',
    folderName: 'mage_neptune_sakura',
    rarity: 5,
    title: 'Blossom CPU Sorceress',
    description: 'Cherry-pink processor gear summoning a radiant golden cyberblade.'
  },
  {
    id: 'skin_mage_neptune_cobalt',
    name: 'Astral Cobalt Neptune',
    classType: 'MAGE',
    folderName: 'mage_neptune_cobalt',
    rarity: 4,
    title: 'Sapphire Dimension Mage',
    description: 'Royal cobalt tunic channeling cyan arcane circuits.'
  },
  {
    id: 'skin_mage_warden_frost',
    name: 'Glacier Arcane Warden',
    classType: 'MAGE',
    folderName: 'mage_warden_frost',
    rarity: 4,
    title: 'Rimefire Invoker',
    description: 'Frozen sapphire robes casting piercing ice-comet rings.'
  },
  {
    id: 'skin_mage_musketeer_crimson',
    name: 'Crimson Spell-Gunner',
    classType: 'MAGE',
    folderName: 'mage_musketeer_crimson',
    rarity: 4,
    title: 'Ruby Mana Fusilier',
    description: 'Scarlet battlemage infusing arcane bolts into enchanted barrels.'
  },
  {
    id: 'skin_archmage_noire_frost',
    name: 'Glacier Astral Noire',
    classType: 'ARCHMAGE',
    folderName: 'archmage_noire_frost',
    rarity: 5,
    title: 'Frost Queen of Lastation',
    description: 'Ice-blue blade arcs weaving a radiant frozen star halo.'
  },
  {
    id: 'skin_archmage_noire_crimson',
    name: 'Crimson Comet Noire',
    classType: 'ARCHMAGE',
    folderName: 'archmage_noire_crimson',
    rarity: 5,
    title: 'Scarlet Starlight Empress',
    description: 'Deep crimson robes slicing radiant scarlet crescent seals.'
  },
  {
    id: 'skin_archmage_default_crimson',
    name: 'Scarlet Grand Magus',
    classType: 'ARCHMAGE',
    folderName: 'archmage_default_crimson',
    rarity: 4,
    title: 'Pyre Codex Sovereign',
    description: 'Ruby-robed high archmage channeling blistering crimson storms.'
  },
  {
    id: 'skin_archmage_default_emerald',
    name: 'Jade Starlight Archmage',
    classType: 'ARCHMAGE',
    folderName: 'archmage_default_emerald',
    rarity: 4,
    title: 'Verdant Astral Sage',
    description: 'Emerald sigil robes bending pure emerald ether rays.'
  },
  {
    id: 'skin_warlock_oichi_emerald',
    name: 'Spectral Emerald Oichi',
    classType: 'WARLOCK',
    folderName: 'warlock_oichi_emerald',
    rarity: 5,
    title: 'Jade Phantom Oracle',
    description: 'Calls forth shadowy jade wisps and spectral emerald hands.'
  },
  {
    id: 'skin_warlock_oichi_crimson',
    name: 'Blood Pact Oichi',
    classType: 'WARLOCK',
    folderName: 'warlock_oichi_crimson',
    rarity: 4,
    title: 'Scarlet Curse Maiden',
    description: 'Weaves dark crimson hexes beneath an eerie blood-moon shroud.'
  },
  {
    id: 'skin_warlock_puppet_frost',
    name: 'Frost Hex Puppeteer',
    classType: 'WARLOCK',
    folderName: 'warlock_puppet_frost',
    rarity: 4,
    title: 'Glacier Soul-Binder',
    description: 'Rime-chilled marionette strings binding spectral frost totems.'
  },
  {
    id: 'skin_warlock_karakuri_violet',
    name: 'Void Karakuri Necromancer',
    classType: 'WARLOCK',
    folderName: 'warlock_karakuri_violet',
    rarity: 5,
    title: 'Amethyst Automaton Seer',
    description: 'Arcane clockwork warlock glowing with abyssal violet flames.'
  },
  {
    id: 'skin_death_knight_kurozonae_frost',
    name: 'Glacial Reaper Kurozonae',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_kurozonae_frost',
    rarity: 5,
    title: 'Frozen Dread Vanguard',
    description: 'Death-frost cavalry cleaving ice crescents atop a glacial charger.'
  },
  {
    id: 'skin_death_knight_horseman_frost',
    name: 'Lich Rider Kurokishi',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_horseman_frost',
    rarity: 5,
    title: 'Rimewraith Horseman',
    description: 'Eerie blue soulfire blazing across the undead nightmare steed.'
  },
  {
    id: 'skin_death_knight_horseman_plague',
    name: 'Blightfire Pale Rider',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_horseman_plague',
    rarity: 4,
    title: 'Toxic Grave Cavalier',
    description: 'Sickly jade necromantic flames trailing an armored warhorse.'
  },
  {
    id: 'skin_death_knight_bandit_crimson',
    name: 'Crimson Dread Knight',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_bandit_crimson',
    rarity: 3,
    title: 'Bloodsteel Marauder',
    description: 'Scarlet-forged cursed plate harvesting vitality on every swing.'
  },
  {
    id: 'skin_demon_hunter_masamune_eclipse',
    name: 'Eclipse Masamune',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_masamune_eclipse',
    rarity: 5,
    title: 'Crimson-Moon Dragon Slayer',
    description: 'Violet crescent helm and blazing crimson six-clawed slash arcs.'
  },
  {
    id: 'skin_demon_hunter_masamune_fel',
    name: 'Fel Flame Masamune',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_masamune_fel',
    rarity: 5,
    title: 'Verdant Abyss Slayer',
    description: 'Wields venomous emerald fel-fire across six spectral claws.'
  },
  {
    id: 'skin_demon_hunter_default_crimson',
    name: 'Bloodhunter Nightblade',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_default_crimson',
    rarity: 4,
    title: 'Scarlet Fiend Stalker',
    description: 'Cursed crimson glaives and horned demon wings dyed in bloodfire.'
  },
  {
    id: 'skin_demon_hunter_default_emerald',
    name: 'Fel-Rift Slayer',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_default_emerald',
    rarity: 4,
    title: 'Emerald Demonbane',
    description: 'Pure emerald fel-magic coursing through demonic shadow blades.'
  },
  {
    id: 'skin_priest_vert_sakura',
    name: 'Sakura Blossom Vert',
    classType: 'PRIEST',
    folderName: 'priest_vert_sakura',
    rarity: 5,
    title: 'Blossom Goddess Oracle',
    description: 'Graceful rose-gold vestments calling healing cherry storms.'
  },
  {
    id: 'skin_priest_missionary_azure',
    name: 'Sapphire Cleric Seraph',
    classType: 'PRIEST',
    folderName: 'priest_missionary_azure',
    rarity: 4,
    title: 'Azure Temple Healer',
    description: 'Sky-blue sanctuary robes mending allies with calm water grace.'
  },
  {
    id: 'skin_priest_princess_emerald',
    name: 'Emerald Astral Princess',
    classType: 'PRIEST',
    folderName: 'priest_princess_emerald',
    rarity: 4,
    title: 'Jade Shrine Dancer',
    description: 'Lush emerald silks shimmering beside sacred restorative lotus seals.'
  },
  {
    id: 'skin_paladin_satake_cobalt',
    name: 'Celestial Azure Satake',
    classType: 'PALADIN',
    folderName: 'paladin_satake_cobalt',
    rarity: 5,
    title: 'Sapphire Lightning Knight',
    description: 'Commands blinding azure lightning bursts from a hallowed katana.'
  },
  {
    id: 'skin_paladin_holybeast_shadow',
    name: 'Abyssal Panther Cavalier',
    classType: 'PALADIN',
    folderName: 'paladin_holybeast_shadow',
    rarity: 5,
    title: 'Violet Flame Rider',
    description: 'Charges atop a phantom violet-flamed beast with crimson cape.'
  },
  {
    id: 'skin_paladin_harada_cobalt',
    name: 'Azure Oathkeeper Harada',
    classType: 'PALADIN',
    folderName: 'paladin_harada_cobalt',
    rarity: 4,
    title: 'Sapphire Spear Templar',
    description: 'Sky-forged cobalt spear vanguard sworn to shield the realm.'
  },
  {
    id: 'skin_paladin_default_emerald',
    name: 'Verdant Crusade Paladin',
    classType: 'PALADIN',
    folderName: 'paladin_default_emerald',
    rarity: 4,
    title: 'Jade Sanctuary Blade',
    description: 'Emerald sacred fire sanctifying every defensive strike.'
  },
  {
    id: 'skin_druid_whitetiger_sakura',
    name: 'Sakura Spirit Tiger',
    classType: 'DRUID',
    folderName: 'druid_whitetiger_sakura',
    rarity: 5,
    title: 'Blossom Byakko Avatar',
    description: 'Cherry-blossom white tiger radiating gentle spring spirit flame.'
  },
  {
    id: 'skin_druid_tiger_cobalt',
    name: 'Azure Fang Guardian',
    classType: 'DRUID',
    folderName: 'druid_tiger_cobalt',
    rarity: 4,
    title: 'Glacier Beast Shifter',
    description: 'Frost-blue beast form leaping cleanly through enchanted woods.'
  },
  {
    id: 'skin_druid_default_emerald',
    name: 'Emerald Grove Summoner',
    classType: 'DRUID',
    folderName: 'druid_default_emerald',
    rarity: 4,
    title: 'Verdant Inugami Warden',
    description: 'Moss-emerald vestments channeling ancient woodland beasts.'
  },
  {
    id: 'skin_shaman_jinrai_gold',
    name: 'Imperial Thunder Jinrai',
    classType: 'SHAMAN',
    folderName: 'shaman_jinrai_gold',
    rarity: 5,
    title: 'Golden Sky Rider',
    description: 'Dazzling golden armor & thunderbolt arcs cleaving darkness.'
  },
  {
    id: 'skin_shaman_default_amethyst',
    name: 'Astral Void Kitsune',
    classType: 'SHAMAN',
    folderName: 'shaman_default_amethyst',
    rarity: 4,
    title: 'Twilight Fox Oracle',
    description: 'Deep amethyst spirit foxfire swirling inside golden shrine rings.'
  },
  {
    id: 'skin_monk_combosaint_cobalt',
    name: 'Azure Chi Grandmaster',
    classType: 'MONK',
    folderName: 'monk_combosaint_cobalt',
    rarity: 5,
    title: 'Sapphire Lotus Fist',
    description: 'Channels serene azure chi bursts into rapid martial palms.'
  },
  {
    id: 'skin_monk_default_jade',
    name: 'Emerald Ascetic Monk',
    classType: 'MONK',
    folderName: 'monk_default_jade',
    rarity: 4,
    title: 'Jade Lotus Striker',
    description: 'Lush jade vestments channeling tranquil forest ki blasts.'
  },
  {
    id: 'skin_monk_toudou_crimson',
    name: 'Scarlet Spear Toudou',
    classType: 'MONK',
    folderName: 'monk_toudou_crimson',
    rarity: 4,
    title: 'Blazing Eighth-Captain',
    description: 'Fiery scarlet garb vaulting swiftly across lightning lances.'
  },
  {
    id: 'skin_evoker_default_crimson',
    name: 'Crimson Dragonheart',
    classType: 'EVOKER',
    folderName: 'evoker_default_crimson',
    rarity: 5,
    title: 'Scarlet Wyrm Summoner',
    description: 'Ruby dragon robes breathing incandescent crimson breath.'
  },
  {
    id: 'skin_evoker_bontenmaru_emerald',
    name: 'Jade Tempest Bontenmaru',
    classType: 'EVOKER',
    folderName: 'evoker_bontenmaru_emerald',
    rarity: 5,
    title: 'Emerald Dragon Prince',
    description: 'Verdant dragonwings summoning radiant jade crescent gales.'
  },
  {
    id: 'skin_evoker_pegasus_crimson',
    name: 'Crimson Sky Pegasus',
    classType: 'EVOKER',
    folderName: 'evoker_pegasus_crimson',
    rarity: 4,
    title: 'Solar Wing Rider',
    description: 'Vermilion-plumed sky steed streaking blazing comets overhead.'
  },
  // ==========================================
  // 21. PRESTIGE 12-PER-CLASS EXPANSION SKINS
  // ==========================================
  {
    id: 'skin_warrior_musashi_crimson',
    name: 'Crimson Duelist Musashi',
    classType: 'WARRIOR',
    folderName: 'warrior_musashi_crimson',
    rarity: 5,
    title: 'Scarlet Twin-Blade',
    description: 'Dual ruby-flamed katanas burning with Niten fury.'
  },
  {
    id: 'skin_warrior_musashi_azure',
    name: 'Frostwave Musashi',
    classType: 'WARRIOR',
    folderName: 'warrior_musashi_azure',
    rarity: 4,
    title: 'Glacial Sword Saint',
    description: 'Ice-blue double blades cleaving wintry cross-slashes.'
  },
  {
    id: 'skin_warrior_hijikata_emerald',
    name: 'Jade Demon Hijikata',
    classType: 'WARRIOR',
    folderName: 'warrior_hijikata_emerald',
    rarity: 4,
    title: 'Emerald Vice-Captain',
    description: 'Emerald spirit aura circling twin Shinsengumi steel.'
  },
  {
    id: 'skin_warrior_saito_crimson',
    name: 'Blood-Moon Wolf Saito',
    classType: 'WARRIOR',
    folderName: 'warrior_saito_crimson',
    rarity: 3,
    title: 'Scarlet Gatotsu Master',
    description: 'Red lightning arcs bursting across every forward lunge.'
  },
  {
    id: 'skin_guardian_default_crimson',
    name: 'Crimson Vanguard Titan',
    classType: 'GUARDIAN',
    folderName: 'guardian_default_crimson',
    rarity: 4,
    title: 'Scarlet Bulwark',
    description: 'Molten ruby armor standing firm against dragon fire.'
  },
  {
    id: 'skin_guardian_elite_emerald',
    name: 'Emerald Ironclad Sentinel',
    classType: 'GUARDIAN',
    folderName: 'guardian_elite_emerald',
    rarity: 3,
    title: 'Moss-Steel Bastion',
    description: 'Emerald shieldwall guard defending Kamigawa\'s stone gates.'
  },
  {
    id: 'skin_guardian_cavalry_gold',
    name: 'Golden Sovereign Lancer',
    classType: 'GUARDIAN',
    folderName: 'guardian_cavalry_gold',
    rarity: 5,
    title: 'Aurelian Horseman',
    description: 'Solar gold lance barding trampling hostile lines.'
  },
  {
    id: 'skin_guardian_tadakatsu_crimson',
    name: 'Inferno Dragon Tadakatsu',
    classType: 'GUARDIAN',
    folderName: 'guardian_tadakatsu_crimson',
    rarity: 5,
    title: 'Crimson Dragonfly Pike',
    description: 'Scorching crimson gale erupting from Honda\'s legendary pike.'
  },
  {
    id: 'skin_berserker_katsuie_frost',
    name: 'Glacial Cleaver Katsuie',
    classType: 'BERSERKER',
    folderName: 'berserker_katsuie_frost',
    rarity: 4,
    title: 'Frostbite Halberdier',
    description: 'Icy cerulean armor crushing frozen foes underfoot.'
  },
  {
    id: 'skin_berserker_default_emerald',
    name: 'Emerald Berserk Fang',
    classType: 'BERSERKER',
    folderName: 'berserker_default_emerald',
    rarity: 3,
    title: 'Jade War-Axe',
    description: 'Wild jade warpaint & axe aura roaring across frontiers.'
  },
  {
    id: 'skin_berserker_saint_violet',
    name: 'Amethyst Crusader Fury',
    classType: 'BERSERKER',
    folderName: 'berserker_saint_violet',
    rarity: 4,
    title: 'Dusk Breaker',
    description: 'Dark violet war-crest channeling berserk tempest slashes.'
  },
  {
    id: 'skin_berserker_werewolf_frost',
    name: 'Frostfang Silver Lycan',
    classType: 'BERSERKER',
    folderName: 'berserker_werewolf_frost',
    rarity: 5,
    title: 'Glacial Lupine Oni',
    description: 'Rime-chilled silver-blue wolf mauling enemies in blizzards.'
  },
  {
    id: 'skin_rogue_sarutobi_crimson',
    name: 'Crimson Gale Sarutobi',
    classType: 'ROGUE',
    folderName: 'rogue_sarutobi_crimson',
    rarity: 5,
    title: 'Blood-Wind Ninja',
    description: 'Scarlet cyclone jutsu tearing across the battlefield.'
  },
  {
    id: 'skin_rogue_hanzo_emerald',
    name: 'Verdant Phantom Hanzo',
    classType: 'ROGUE',
    folderName: 'rogue_hanzo_emerald',
    rarity: 4,
    title: 'Jade Mist Assassin',
    description: 'Forest-emerald cloak vanishing into bamboo canopies.'
  },
  {
    id: 'skin_rogue_goemon_cobalt',
    name: 'Sapphire Thief Goemon',
    classType: 'ROGUE',
    folderName: 'rogue_goemon_cobalt',
    rarity: 4,
    title: 'Cobalt Smoke Outlaw',
    description: 'Sapphire shinobi leaping with azure smoke bombs.'
  },
  {
    id: 'skin_rogue_default_gold',
    name: 'Gilded Shadow Bandit',
    classType: 'ROGUE',
    folderName: 'rogue_default_gold',
    rarity: 3,
    title: 'Solar Blade Trickster',
    description: 'Sunlit amber tunic darting behind enemy guards.'
  },
  {
    id: 'skin_assassin_gennosuke_emerald',
    name: 'Venom Eye Gennosuke',
    classType: 'ASSASSIN',
    folderName: 'assassin_gennosuke_emerald',
    rarity: 5,
    title: 'Jade Koga Master',
    description: 'Emerald mist slashes radiating deadly Kouga gaze.'
  },
  {
    id: 'skin_assassin_okita_sakura',
    name: 'Sakura Petal Okita',
    classType: 'ASSASSIN',
    folderName: 'assassin_okita_sakura',
    rarity: 5,
    title: 'Spring Blade Captain',
    description: 'Dances inside rosy blossom eddies with blinding iaido.'
  },
  {
    id: 'skin_assassin_default_crimson',
    name: 'Crimson Viper Ninja',
    classType: 'ASSASSIN',
    folderName: 'assassin_default_crimson',
    rarity: 4,
    title: 'Ruby Kunai Shadow',
    description: 'Scarlet shinobi garb trailing blood-red kunai ribbons.'
  },
  {
    id: 'skin_assassin_pirate_crimson',
    name: 'Crimson Corsair Cutlass',
    classType: 'ASSASSIN',
    folderName: 'assassin_pirate_crimson',
    rarity: 3,
    title: 'Ruby Sea-Wolf',
    description: 'Burgundy coat raiding coastal vessels at dusk.'
  },
  {
    id: 'skin_hunter_saika_emerald',
    name: 'Emerald Sniper Saika',
    classType: 'HUNTER',
    folderName: 'hunter_saika_emerald',
    rarity: 5,
    title: 'Jade Mercenary Gunner',
    description: 'Verdant tracer volleys piercing heavily armored foes.'
  },
  {
    id: 'skin_hunter_saika_violet',
    name: 'Amethyst Volt Saika',
    classType: 'HUNTER',
    folderName: 'hunter_saika_violet',
    rarity: 4,
    title: 'Nightfire Gunslinger',
    description: 'Void-amethyst powder bursts illuminating night skies.'
  },
  {
    id: 'skin_hunter_hawkeye_emerald',
    name: 'Forest Ranger Hawkeye',
    classType: 'HUNTER',
    folderName: 'hunter_hawkeye_emerald',
    rarity: 4,
    title: 'Emerald Longbowman',
    description: 'Verdant feathered hat & emerald bowstring aura.'
  },
  {
    id: 'skin_hunter_greenwind_gold',
    name: 'Solar Gale Archer',
    classType: 'HUNTER',
    folderName: 'hunter_greenwind_gold',
    rarity: 3,
    title: 'Golden Wind Marksman',
    description: 'Radiant golden gale-feather cloak speeding arrow volleys.'
  },
  {
    id: 'skin_mage_neptune_emerald',
    name: 'Emerald Cyber Neptune',
    classType: 'MAGE',
    folderName: 'mage_neptune_emerald',
    rarity: 5,
    title: 'Jade Processor Mage',
    description: 'Viridian processor blade glowing with emerald data streams.'
  },
  {
    id: 'skin_mage_neptune_gold',
    name: 'Solar Gold Neptune',
    classType: 'MAGE',
    folderName: 'mage_neptune_gold',
    rarity: 4,
    title: 'Aurelian Star Mage',
    description: 'Golden starlight tunic calling radiant solar cyber-swords.'
  },
  {
    id: 'skin_mage_default_crimson',
    name: 'Pyromancer High Magus',
    classType: 'MAGE',
    folderName: 'mage_default_crimson',
    rarity: 3,
    title: 'Ruby Elemental Caster',
    description: 'Crimson arcane cloak crackling with ember sparks.'
  },
  {
    id: 'skin_mage_warden_emerald',
    name: 'Verdant Arcane Warden',
    classType: 'MAGE',
    folderName: 'mage_warden_emerald',
    rarity: 4,
    title: 'Jade Grimoire Keeper',
    description: 'Emerald mystic wings unleashing verdant ether rings.'
  },
  {
    id: 'skin_archmage_noire_emerald',
    name: 'Emerald Astral Noire',
    classType: 'ARCHMAGE',
    folderName: 'archmage_noire_emerald',
    rarity: 5,
    title: 'Jade Star Empress',
    description: 'Viridian astral blade drawing emerald moon haloes.'
  },
  {
    id: 'skin_archmage_noire_sakura',
    name: 'Sakura Starlight Noire',
    classType: 'ARCHMAGE',
    folderName: 'archmage_noire_sakura',
    rarity: 5,
    title: 'Rosy Goddess Archmage',
    description: 'Blossom-pink magic halo orbiting an ornate sakura saber.'
  },
  {
    id: 'skin_archmage_miko_azure',
    name: 'Azure Shrine Archmage',
    classType: 'ARCHMAGE',
    folderName: 'archmage_miko_azure',
    rarity: 4,
    title: 'Celestial Rain Sorceress',
    description: 'Sky-blue shrine robes chanting tidal arcane hymns.'
  },
  {
    id: 'skin_archmage_default_gold',
    name: 'Solar Sovereign Magus',
    classType: 'ARCHMAGE',
    folderName: 'archmage_default_gold',
    rarity: 4,
    title: 'Suncrest High Wizard',
    description: 'Dazzling gold vestments pouring pure light meteors.'
  },
  {
    id: 'skin_warlock_oichi_frost',
    name: 'Glacial Shade Oichi',
    classType: 'WARLOCK',
    folderName: 'warlock_oichi_frost',
    rarity: 5,
    title: 'Frostwraith Medium',
    description: 'Icy blue spirit fog drifting around dark warlock silks.'
  },
  {
    id: 'skin_warlock_oichi_gold',
    name: 'Gilded Curse Oichi',
    classType: 'WARLOCK',
    folderName: 'warlock_oichi_gold',
    rarity: 4,
    title: 'Sunless Gold Hexer',
    description: 'Cursed amber seals binding ancient phantom hands.'
  },
  {
    id: 'skin_warlock_puppet_crimson',
    name: 'Crimson Marionette Warlock',
    classType: 'WARLOCK',
    folderName: 'warlock_puppet_crimson',
    rarity: 4,
    title: 'Blood-String Conjurer',
    description: 'Scarlet fox mask puppeting bloodfire shikigami.'
  },
  {
    id: 'skin_warlock_karakuri_emerald',
    name: 'Plague Karakuri Binder',
    classType: 'WARLOCK',
    folderName: 'warlock_karakuri_emerald',
    rarity: 3,
    title: 'Verdant Dollmaker',
    description: 'Toxic jade energy pulsing through enchanted puppet strings.'
  },
  {
    id: 'skin_death_knight_kurozonae_crimson',
    name: 'Bloodfire Kurozonae',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_kurozonae_crimson',
    rarity: 5,
    title: 'Scarlet Dread Charger',
    description: 'Crimson demonic cavalry galloping through ember storms.'
  },
  {
    id: 'skin_death_knight_kurozonae_emerald',
    name: 'Plagueblade Kurozonae',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_kurozonae_emerald',
    rarity: 4,
    title: 'Blighted Iron Rider',
    description: 'Emerald unholy aura creeping over obsidian horseplate.'
  },
  {
    id: 'skin_death_knight_horseman_violet',
    name: 'Void Nightmare Horseman',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_horseman_violet',
    rarity: 5,
    title: 'Abyssal Dullahan',
    description: 'Phantom amethyst hellfire surging across dark cavalry.'
  },
  {
    id: 'skin_death_knight_default_gold',
    name: 'Gilded Fallen Paladin',
    classType: 'DEATH_KNIGHT',
    folderName: 'death_knight_default_gold',
    rarity: 4,
    title: 'Ashen Crown Knight',
    description: 'Gold-etched cursed armor swinging heavy runic blades.'
  },
  {
    id: 'skin_demon_hunter_masamune_frost',
    name: 'Glacier Fang Masamune',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_masamune_frost',
    rarity: 5,
    title: 'Frost-Dragon Slayer',
    description: 'Sapphire six-clawed wyrm arcs tearing icy rifts.'
  },
  {
    id: 'skin_demon_hunter_masamune_gold',
    name: 'Solar Dragon Masamune',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_masamune_gold',
    rarity: 5,
    title: 'Golden One-Eyed Demon',
    description: 'Blinding golden crescent bursts erupting from six claws.'
  },
  {
    id: 'skin_demon_hunter_default_frost',
    name: 'Rimeblade Fiend Hunter',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_default_frost',
    rarity: 4,
    title: 'Glacial Wing Stalker',
    description: 'Cryo-blue spirit blades shimmering inside dark wings.'
  },
  {
    id: 'skin_demon_hunter_demon_sakura',
    name: 'Sakura Abyss Warblade',
    classType: 'DEMON_HUNTER',
    folderName: 'demon_hunter_demon_sakura',
    rarity: 4,
    title: 'Blossom Fiend',
    description: 'Sakura-tinted demon hunter cloaked in rose ether mist.'
  },
  {
    id: 'skin_priest_vert_cobalt',
    name: 'Sapphire Spear Vert',
    classType: 'PRIEST',
    folderName: 'priest_vert_cobalt',
    rarity: 5,
    title: 'Azure Wind Seraph',
    description: 'Sky-sapphire lance weaving glowing blue sanctuary barriers.'
  },
  {
    id: 'skin_priest_vert_gold',
    name: 'Aurelian Goddess Vert',
    classType: 'PRIEST',
    folderName: 'priest_vert_gold',
    rarity: 5,
    title: 'Dawnlight Oracle',
    description: 'Radiant golden spear vestments blessing allies with hope.'
  },
  {
    id: 'skin_priest_miko_jade',
    name: 'Verdant Shrine Miko',
    classType: 'PRIEST',
    folderName: 'priest_miko_jade',
    rarity: 4,
    title: 'Grove Bow Maiden',
    description: 'Emerald hakama and celestial jade bow healing vanguard squads.'
  },
  {
    id: 'skin_priest_princess_sakura',
    name: 'Sakura Blossom Princess',
    classType: 'PRIEST',
    folderName: 'priest_princess_sakura',
    rarity: 4,
    title: 'Spring Fan Maiden',
    description: 'Rosy cherry-blossom silks fluttering beside healing lotus seals.'
  },
  {
    id: 'skin_paladin_satake_crimson',
    name: 'Crimson Thunderbolt Satake',
    classType: 'PALADIN',
    folderName: 'paladin_satake_crimson',
    rarity: 5,
    title: 'Scarlet Lightning Paladin',
    description: 'Ignites crimson thunder strikes across righteous battlegrounds.'
  },
  {
    id: 'skin_paladin_satake_emerald',
    name: 'Emerald Lightning Satake',
    classType: 'PALADIN',
    folderName: 'paladin_satake_emerald',
    rarity: 4,
    title: 'Jade Judgement Cavalier',
    description: 'Tempest emerald bolts crackling off sacred blade arcs.'
  },
  {
    id: 'skin_paladin_holybeast_frost',
    name: 'Glacial Beast Cavalier',
    classType: 'PALADIN',
    folderName: 'paladin_holybeast_frost',
    rarity: 5,
    title: 'Rimefang Steed',
    description: 'Rides an ice-flamed divine tiger blazing with glacier fury.'
  },
  {
    id: 'skin_paladin_harada_emerald',
    name: 'Jade Lance Harada',
    classType: 'PALADIN',
    folderName: 'paladin_harada_emerald',
    rarity: 3,
    title: 'Verdant Spear Knight',
    description: 'Emerald flame lance standing resolute beside wounded allies.'
  },
  {
    id: 'skin_druid_jiraiya_cobalt',
    name: 'Cobalt Toad Sage Jiraiya',
    classType: 'DRUID',
    folderName: 'druid_jiraiya_cobalt',
    rarity: 5,
    title: 'Azure Wave Hermit',
    description: 'Sapphire waterfall scrolls surging around frog guardians.'
  },
  {
    id: 'skin_druid_whitetiger_emerald',
    name: 'Jade Spirit Tiger',
    classType: 'DRUID',
    folderName: 'druid_whitetiger_emerald',
    rarity: 5,
    title: 'Verdant Byakko Avatar',
    description: 'Lush emerald tiger stripes blazing with forest sanctuary fire.'
  },
  {
    id: 'skin_druid_whitetiger_crimson',
    name: 'Crimson Spirit Tiger',
    classType: 'DRUID',
    folderName: 'druid_whitetiger_crimson',
    rarity: 4,
    title: 'Autumn Fang Byakko',
    description: 'Fiery vermilion stripes tearing through ancient beast trials.'
  },
  {
    id: 'skin_druid_tiger_violet',
    name: 'Twilight Panther Druid',
    classType: 'DRUID',
    folderName: 'druid_tiger_violet',
    rarity: 3,
    title: 'Dusk Stalker Shifter',
    description: 'Shadow-violet wild tiger bounding through moonlit glades.'
  },
  {
    id: 'skin_shaman_jinrai_emerald',
    name: 'Jade Storm Jinrai',
    classType: 'SHAMAN',
    folderName: 'shaman_jinrai_emerald',
    rarity: 5,
    title: 'Verdant Gale Cavalry',
    description: 'Emerald gale armor tearing cleanly through hostile ranks.'
  },
  {
    id: 'skin_shaman_jinrai_violet',
    name: 'Abyssal Bolt Jinrai',
    classType: 'SHAMAN',
    folderName: 'shaman_jinrai_violet',
    rarity: 4,
    title: 'Twilight Storm Rider',
    description: 'Deep violet thunderbolts arcing off twin storm gauntlets.'
  },
  {
    id: 'skin_shaman_blackclaw_gold',
    name: 'Golden Claw Shaman',
    classType: 'SHAMAN',
    folderName: 'shaman_blackclaw_gold',
    rarity: 5,
    title: 'Solar Tiger Medium',
    description: 'Blazing golden tiger aura shattering dark totemic seals.'
  },
  {
    id: 'skin_shaman_default_cobalt',
    name: 'Sapphire Fox Shrine',
    classType: 'SHAMAN',
    folderName: 'shaman_default_cobalt',
    rarity: 4,
    title: 'Azure Kitsune Oracle',
    description: 'Cobalt foxfire lanterns swirling inside gilded spirit rings.'
  },
  {
    id: 'skin_monk_inshun_gold',
    name: 'Solar Spear Inshun',
    classType: 'MONK',
    folderName: 'monk_inshun_gold',
    rarity: 5,
    title: 'Golden Cross-Spear',
    description: 'Blinding golden lightning bursting from Hozoin lunges.'
  },
  {
    id: 'skin_monk_inshun_emerald',
    name: 'Jade Thunderbolt Inshun',
    classType: 'MONK',
    folderName: 'monk_inshun_emerald',
    rarity: 4,
    title: 'Verdant Spear Prodigy',
    description: 'Emerald lightning arcs flashing across soaring spear combos.'
  },
  {
    id: 'skin_monk_combosaint_crimson',
    name: 'Blood-Chi Grandmaster',
    classType: 'MONK',
    folderName: 'monk_combosaint_crimson',
    rarity: 5,
    title: 'Scarlet Palm Saint',
    description: 'Seismic crimson ki eruptions shattering stone shields.'
  },
  {
    id: 'skin_monk_toudou_cobalt',
    name: 'Sapphire Captain Toudou',
    classType: 'MONK',
    folderName: 'monk_toudou_cobalt',
    rarity: 3,
    title: 'Azure Vanguard Spear',
    description: 'Cobalt haori rushing rapidly beside thunderous spears.'
  },
  {
    id: 'skin_evoker_seiryu_emerald',
    name: 'Emerald Wyrm Seiryu',
    classType: 'EVOKER',
    folderName: 'evoker_seiryu_emerald',
    rarity: 5,
    title: 'Jade Dragon General',
    description: 'Verdant dragon breath roaring from Takeda crests.'
  },
  {
    id: 'skin_evoker_seiryu_gold',
    name: 'Aurelian Wyrm Seiryu',
    classType: 'EVOKER',
    folderName: 'evoker_seiryu_gold',
    rarity: 5,
    title: 'Golden Dragon General',
    description: 'Radiant golden wyrm aura soaring above celestial spires.'
  },
  {
    id: 'skin_evoker_bontenmaru_crimson',
    name: 'Crimson Wing Bontenmaru',
    classType: 'EVOKER',
    folderName: 'evoker_bontenmaru_crimson',
    rarity: 4,
    title: 'Scarlet Dragon Prince',
    description: 'Fiery scarlet dragonwings sweeping wide crescent blasts.'
  },
  {
    id: 'skin_evoker_pegasus_emerald',
    name: 'Emerald Sky Pegasus',
    classType: 'EVOKER',
    folderName: 'evoker_pegasus_emerald',
    rarity: 3,
    title: 'Verdant Pegasus Rider',
    description: 'Emerald wings gliding smoothly above sanctuary clouds.'
  }
];

export const SKINS_BY_CLASS: Record<JobType, HeroSkin[]> = ALL_HERO_SKINS.reduce((acc, skin) => {
  if (!acc[skin.classType]) acc[skin.classType] = [];
  acc[skin.classType].push(skin);
  return acc;
}, {} as Record<JobType, HeroSkin[]>);

export const DEFAULT_UNLOCKED_SKINS: Record<string, boolean> = ALL_HERO_SKINS.reduce((acc, skin) => {
  if (skin.isDefault) {
    acc[skin.id] = true;
  }
  return acc;
}, {} as Record<string, boolean>);

export const DEFAULT_EQUIPPED_SKINS: Partial<Record<JobType, string>> = ALL_HERO_SKINS.reduce((acc, skin) => {
  if (skin.isDefault) {
    acc[skin.classType] = skin.folderName;
  }
  return acc;
}, {} as Partial<Record<JobType, string>>);


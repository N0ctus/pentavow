export interface MaterialItem {
  id: string;
  name: string;
  icon: string;
  shardCost: number;
  rarity: 1 | 2 | 3 | 4 | 5;
  description: string;
  dropSource: string;
}

export const CRAFTING_MATERIALS: Record<string, MaterialItem> = {
  'mat-slime-essence': {
    id: 'mat-slime-essence',
    name: 'Slime Essence',
    icon: './materials/slime_essence.png',
    shardCost: 4,
    rarity: 1,
    description: 'Pure translucent jelly collected from Moss Slimes. Used for basic weapon tempering (+1 to +3).',
    dropSource: 'Moss Slimes'
  },
  'mat-thorn-fang': {
    id: 'mat-thorn-fang',
    name: 'Thorn Fang',
    icon: './materials/thorn_fang.png',
    shardCost: 7,
    rarity: 2,
    description: 'Hardened wooden canine tooth from Thorn Wolves. Used for mid-tier weapon refinement (+4 to +6).',
    dropSource: 'Thorn Wolves'
  },
  'mat-gale-feather': {
    id: 'mat-gale-feather',
    name: 'Gale Feather',
    icon: './materials/gale_feather.png',
    shardCost: 12,
    rarity: 3,
    description: 'Razor-sharp sky plume vibrating with wind pressure from Gale Hawks. Used for advanced refinement (+7 to +9).',
    dropSource: 'Gale Hawks'
  },
  'mat-abyssal-core': {
    id: 'mat-abyssal-core',
    name: 'Celestial Dragon Core',
    icon: './materials/dragon_core.png',
    shardCost: 28,
    rarity: 4,
    description: 'Pulsing condensed azure matter from Guardian Deity Seiryu. Required to forge masterwork relics.',
    dropSource: 'Guardian Deity Seiryu World Boss'
  },
  'mat-sovereign-crest': {
    id: 'mat-sovereign-crest',
    name: 'Sovereign Starlight Crest',
    icon: './materials/sovereign_crest.png',
    shardCost: 180,
    rarity: 5,
    description: 'Rare crimson-gold astral relic dropped by powerful World Bosses & Dungeons. Essential to Over-Forge Mythic weapons (+11 to +15).',
    dropSource: 'Lv.15+ World Bosses & Celestial Dungeons'
  }
};

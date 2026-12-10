export interface HonorShopItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  kind: 'SHARDS' | 'FEATHERS' | 'MATERIAL' | 'CRATE_4' | 'CRATE_5' | 'TITLE';
  amount?: number;
  matId?: string;
  titleId?: string;
  tag: string;
}

export const HONOR_SHOP_ITEMS: HonorShopItem[] = [
  {
    id: 'pvp-shards-pack',
    name: 'Astral Shard Pouch',
    description: 'Exchange arena honor for +250 Astral Shards.',
    cost: 120,
    kind: 'SHARDS',
    amount: 250,
    tag: 'CURRENCY',
  },
  {
    id: 'pvp-core-cache',
    name: 'Abyssal Core Pair',
    description: 'Essential late-game forge material (+2 Abyssal Cores).',
    cost: 140,
    kind: 'MATERIAL',
    matId: 'mat-abyssal-core',
    amount: 2,
    tag: 'FORGE',
  },
  {
    id: 'pvp-feathers-pack',
    name: 'Hero Feather Plume',
    description: 'Grants +8 Hero Feathers for Celestial Summons.',
    cost: 160,
    kind: 'FEATHERS',
    amount: 8,
    tag: 'SUMMON',
  },
  {
    id: 'pvp-crest-seal',
    name: 'Sovereign Starlight Crest',
    description: 'High-mythic +11..+15 Over-Forge seal (+1 Crest).',
    cost: 220,
    kind: 'MATERIAL',
    matId: 'mat-sovereign-crest',
    amount: 1,
    tag: 'OVER-FORGE',
  },
  {
    id: 'pvp-crate-4star',
    name: 'Gladiator 4★ Weapon Vault',
    description: 'Grants an unowned 4★ weapon matching your job when available.',
    cost: 280,
    kind: 'CRATE_4',
    tag: '4★ GEAR',
  },
  {
    id: 'pvp-title-champion',
    name: 'Title: Colosseum Champion',
    description: 'Unlocks Epic PvP Title (+8% ATK/MATK, +10% Crit DMG, +20% Honor).',
    cost: 450,
    kind: 'TITLE',
    titleId: 'title-colosseum-champion',
    tag: 'UNIQUE TITLE',
  },
  {
    id: 'pvp-crate-5star',
    name: 'Sovereign 5★ Arena Relic',
    description: 'Forges an unowned 5★ weapon for your armory (world/boss pool).',
    cost: 650,
    kind: 'CRATE_5',
    tag: '5★ GEAR',
  },
];

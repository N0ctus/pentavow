import { ElementType } from '../types/game';
import { ALL_BATTLEGROUNDS, BattlegroundDefinition } from './battlegrounds';

export type GateDirection = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' | 'NEXUS';

export type ContinentProvinceId =
  | 'HEARTLAND'
  | 'WILDWOOD'
  | 'HIGHLANDS'
  | 'CALDERA'
  | 'ABYSS'
  | 'MIRAGE'
  | 'SACRED'
  | 'FARPLANE';

export interface RealmGate {
  id: string;
  sourceRealmId: string;
  name: string;
  direction: GateDirection;
  x: number; // world px on source map (0..2880)
  y: number; // world px on source map (0..2880)
  targetRealmId: string;
  targetGateName: string;
  targetSpawnCoords: { x: number; y: number };
  element: ElementType;
  recommendedLevel: number;
  accentColor: string;
  description: string;
}

export interface ContinentNode {
  id: string;
  name: string;
  jpName: string;
  subtitle: string;
  element: ElementType;
  level: number;
  xPct: number;
  yPct: number;
  color: string;
  isCoreRealm: boolean;
  category: BattlegroundDefinition['category'] | 'CORE';
  provinceId: ContinentProvinceId;
}

export interface ContinentHighway {
  from: string;
  to: string;
  color: string;
  kind: 'CORE' | 'PROVINCE' | 'BRIDGE' | 'NEXUS';
}

export interface ContinentProvinceMeta {
  id: ContinentProvinceId;
  name: string;
  subtitle: string;
  anchorRealmId: string;
  color: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export const CONTINENT_PROVINCES: ContinentProvinceMeta[] = [
  {
    id: 'HEARTLAND',
    name: 'Emerald Heartland',
    subtitle: 'Central Plains & Kamigawa Sanctuary',
    anchorRealmId: 'whispering-glade',
    color: '#34d399',
    cx: 50,
    cy: 56,
    rx: 17,
    ry: 13,
  },
  {
    id: 'WILDWOOD',
    name: 'Enchanted Wildwood',
    subtitle: 'Mystic Groves & Root Labyrinths',
    anchorRealmId: 'whispering-glade',
    color: '#22c55e',
    cx: 23,
    cy: 22,
    rx: 13,
    ry: 12,
  },
  {
    id: 'HIGHLANDS',
    name: 'Stormbreak Highlands',
    subtitle: 'Northern Crags & Frost Peaks',
    anchorRealmId: 'galebreak-crags',
    color: '#a855f7',
    cx: 50,
    cy: 16,
    rx: 15,
    ry: 10.5,
  },
  {
    id: 'CALDERA',
    name: 'Caldera & Iron Bastions',
    subtitle: 'Volcanic Canyons & Fortress Citadels',
    anchorRealmId: 'infernal-caldera',
    color: '#f97316',
    cx: 81,
    cy: 39,
    rx: 14,
    ry: 24,
  },
  {
    id: 'ABYSS',
    name: 'Sunken Abyss Basin',
    subtitle: 'Indigo Seas & Submerged Ruins',
    anchorRealmId: 'sunken-abyss',
    color: '#38bdf8',
    cx: 48,
    cy: 83,
    rx: 17,
    ry: 11.5,
  },
  {
    id: 'MIRAGE',
    name: 'Golden Mirage Desert',
    subtitle: 'Shifting Dunes & Ancient Wastelands',
    anchorRealmId: 'sunken-sands',
    color: '#fbbf24',
    cx: 18,
    cy: 55,
    rx: 12,
    ry: 17.5,
  },
  {
    id: 'SACRED',
    name: 'Sacred Shrine Isles',
    subtitle: 'Hallowed Temples & Crystal Towers',
    anchorRealmId: 'sunken-abyss',
    color: '#facc15',
    cx: 80,
    cy: 79,
    rx: 13.5,
    ry: 13.5,
  },
  {
    id: 'FARPLANE',
    name: 'Celestial Farplane Zenith',
    subtitle: 'Astral Rift & Dimensional Nexus',
    anchorRealmId: 'celestial-farplane',
    color: '#c084fc',
    cx: 50,
    cy: 34,
    rx: 10.5,
    ry: 7,
  },
];

const CATEGORY_TO_PROVINCE: Record<BattlegroundDefinition['category'], ContinentProvinceId> = {
  PLAINS: 'HEARTLAND',
  FOREST: 'WILDWOOD',
  MOUNTAIN: 'HIGHLANDS',
  VOLCANO: 'CALDERA',
  FORTRESS: 'CALDERA',
  WATER: 'ABYSS',
  DESERT: 'MIRAGE',
  SACRED: 'SACRED',
  COSMIC: 'FARPLANE',
};

const CORE_REALM_DEFS: Array<{
  id: string;
  name: string;
  jpName: string;
  subtitle: string;
  element: ElementType;
  level: number;
  xPct: number;
  yPct: number;
  color: string;
  provinceId: ContinentProvinceId;
}> = [
  {
    id: 'whispering-glade',
    name: 'Whispering Glade',
    jpName: '翠緑の林 - 大地の神殿',
    subtitle: 'Emerald Plains & Kamigawa Sanctuary',
    element: 'WIND',
    level: 5,
    xPct: 50,
    yPct: 53,
    color: '#34d399',
    provinceId: 'HEARTLAND',
  },
  {
    id: 'galebreak-crags',
    name: 'Galebreak Crags',
    jpName: '裂風の断崖 - 天裂きの峰',
    subtitle: 'Highland Summits & Storm Bastions',
    element: 'WIND',
    level: 35,
    xPct: 50,
    yPct: 16,
    color: '#a855f7',
    provinceId: 'HIGHLANDS',
  },
  {
    id: 'infernal-caldera',
    name: 'Infernal Caldera',
    jpName: '灼熱の渓谷 - ゴルザス',
    subtitle: 'Volcanic Canyons & Molten Basalt',
    element: 'FIRE',
    level: 15,
    xPct: 79,
    yPct: 46,
    color: '#f97316',
    provinceId: 'CALDERA',
  },
  {
    id: 'sunken-abyss',
    name: 'Sunken Abyss',
    jpName: '蒼海の湖畔 - ドール湖',
    subtitle: 'Lake Dorr & Sunken Caverns',
    element: 'WATER',
    level: 25,
    xPct: 48,
    yPct: 82,
    color: '#38bdf8',
    provinceId: 'ABYSS',
  },
  {
    id: 'sunken-sands',
    name: 'Golden Mirage Sands',
    jpName: '黄金の砂漠 - 浮遊砂丘',
    subtitle: 'Floating Mesas & Ancient Pyramids',
    element: 'LIGHT',
    level: 45,
    xPct: 18,
    yPct: 54,
    color: '#fbbf24',
    provinceId: 'MIRAGE',
  },
  {
    id: 'celestial-farplane',
    name: 'The Farplane Nexus',
    jpName: '異界の天蓋 - 遥かなる彼方',
    subtitle: 'Astral Void & Celestial Spire',
    element: 'DARK',
    level: 60,
    xPct: 50,
    yPct: 34,
    color: '#c084fc',
    provinceId: 'FARPLANE',
  },
];

/**
 * Handcrafted Grand Continental Gate Network for the 6 Core Realms.
 * Plus a 5th Frontier Nexus Gate connecting each Core Realm to its Province's 72 Realms Index trail.
 */
const CORE_REALM_GATES: Record<string, RealmGate[]> = {
  // 1. Whispering Glade (Central Haven Continent · Lv. 5 · Wind/Nature)
  'whispering-glade': [
    {
      id: 'gate-wg-north',
      sourceRealmId: 'whispering-glade',
      name: 'North Gale Gate',
      direction: 'NORTH',
      x: 1440,
      y: 240,
      targetRealmId: 'galebreak-crags',
      targetGateName: 'South Bastion Gate',
      targetSpawnCoords: { x: 1440, y: 2600 },
      element: 'WIND',
      recommendedLevel: 35,
      accentColor: '#34d399',
      description: 'The ancient stone arches leading to the highland storm peaks of Galebreak Crags.',
    },
    {
      id: 'gate-wg-east',
      sourceRealmId: 'whispering-glade',
      name: 'East Caldera Gate',
      direction: 'EAST',
      x: 2660,
      y: 1440,
      targetRealmId: 'infernal-caldera',
      targetGateName: 'West Gorge Gate',
      targetSpawnCoords: { x: 300, y: 1440 },
      element: 'FIRE',
      recommendedLevel: 15,
      accentColor: '#f97316',
      description: 'The volcanic basalt waygate bridging the green plains into the scorched canyons of Infernal Caldera.',
    },
    {
      id: 'gate-wg-south',
      sourceRealmId: 'whispering-glade',
      name: 'South Tide Gate',
      direction: 'SOUTH',
      x: 1440,
      y: 2740,
      targetRealmId: 'sunken-abyss',
      targetGateName: 'North Shore Gate',
      targetSpawnCoords: { x: 1440, y: 320 },
      element: 'WATER',
      recommendedLevel: 25,
      accentColor: '#38bdf8',
      description: 'The sacred water gate over the southern lotus river descending into the Sunken Abyss.',
    },
    {
      id: 'gate-wg-west',
      sourceRealmId: 'whispering-glade',
      name: 'West Mirage Gate',
      direction: 'WEST',
      x: 220,
      y: 1440,
      targetRealmId: 'sunken-sands',
      targetGateName: 'East Dune Gate',
      targetSpawnCoords: { x: 2580, y: 1440 },
      element: 'LIGHT',
      recommendedLevel: 45,
      accentColor: '#fbbf24',
      description: 'The golden sandstone pylons opening into the rolling dunes of Golden Mirage Sands.',
    },
  ],

  // 2. Infernal Caldera (Eastern Volcano · Lv. 15 · Fire)
  'infernal-caldera': [
    {
      id: 'gate-ic-west',
      sourceRealmId: 'infernal-caldera',
      name: 'West Glade Gate',
      direction: 'WEST',
      x: 220,
      y: 1440,
      targetRealmId: 'whispering-glade',
      targetGateName: 'East Caldera Gate',
      targetSpawnCoords: { x: 2580, y: 1440 },
      element: 'WIND',
      recommendedLevel: 5,
      accentColor: '#34d399',
      description: 'Return to the lush emerald plains and Kamigawa Sanctuary.',
    },
    {
      id: 'gate-ic-north',
      sourceRealmId: 'infernal-caldera',
      name: 'North Storm Ridge Gate',
      direction: 'NORTH',
      x: 1440,
      y: 240,
      targetRealmId: 'galebreak-crags',
      targetGateName: 'East Ridge Gate',
      targetSpawnCoords: { x: 2580, y: 1440 },
      element: 'WIND',
      recommendedLevel: 35,
      accentColor: '#a855f7',
      description: 'Ascend the thermal ridge updrafts toward Galebreak Crags.',
    },
    {
      id: 'gate-ic-south',
      sourceRealmId: 'infernal-caldera',
      name: 'South Steam Strait Gate',
      direction: 'SOUTH',
      x: 1440,
      y: 2740,
      targetRealmId: 'sunken-abyss',
      targetGateName: 'East Coral Gate',
      targetSpawnCoords: { x: 2580, y: 1440 },
      element: 'WATER',
      recommendedLevel: 25,
      accentColor: '#38bdf8',
      description: 'Descent through cooling steam vents into the crystal waters of Sunken Abyss.',
    },
  ],

  // 3. Sunken Abyss (Southern Water · Lv. 25 · Water)
  'sunken-abyss': [
    {
      id: 'gate-sa-north',
      sourceRealmId: 'sunken-abyss',
      name: 'North Sanctuary Gate',
      direction: 'NORTH',
      x: 1440,
      y: 240,
      targetRealmId: 'whispering-glade',
      targetGateName: 'South Tide Gate',
      targetSpawnCoords: { x: 1440, y: 2650 },
      element: 'WIND',
      recommendedLevel: 5,
      accentColor: '#34d399',
      description: 'Ascend the sacred lotus river into Kamigawa Sanctuary.',
    },
    {
      id: 'gate-sa-east',
      sourceRealmId: 'sunken-abyss',
      name: 'East Magma Channel Gate',
      direction: 'EAST',
      x: 2660,
      y: 1440,
      targetRealmId: 'infernal-caldera',
      targetGateName: 'South Steam Strait Gate',
      targetSpawnCoords: { x: 1440, y: 2650 },
      element: 'FIRE',
      recommendedLevel: 15,
      accentColor: '#f97316',
      description: 'Cross the boiling sea channels into Infernal Caldera.',
    },
    {
      id: 'gate-sa-west',
      sourceRealmId: 'sunken-abyss',
      name: 'West Mirage Oasis Gate',
      direction: 'WEST',
      x: 220,
      y: 1440,
      targetRealmId: 'sunken-sands',
      targetGateName: 'South Oasis Gate',
      targetSpawnCoords: { x: 1440, y: 2650 },
      element: 'LIGHT',
      recommendedLevel: 45,
      accentColor: '#fbbf24',
      description: 'Journey westward through the sunken oasis into Golden Mirage Sands.',
    },
  ],

  // 4. Galebreak Crags (Northern Peaks · Lv. 35 · Wind/Thunder)
  'galebreak-crags': [
    {
      id: 'gate-gc-south',
      sourceRealmId: 'galebreak-crags',
      name: 'South Haven Trail Gate',
      direction: 'SOUTH',
      x: 1440,
      y: 2740,
      targetRealmId: 'whispering-glade',
      targetGateName: 'North Gale Gate',
      targetSpawnCoords: { x: 1440, y: 320 },
      element: 'WIND',
      recommendedLevel: 5,
      accentColor: '#34d399',
      description: 'Descend the southern ridge back down into the Whispering Glade.',
    },
    {
      id: 'gate-gc-east',
      sourceRealmId: 'galebreak-crags',
      name: 'East Ridge Descent Gate',
      direction: 'EAST',
      x: 2660,
      y: 1440,
      targetRealmId: 'infernal-caldera',
      targetGateName: 'North Storm Ridge Gate',
      targetSpawnCoords: { x: 1440, y: 320 },
      element: 'FIRE',
      recommendedLevel: 15,
      accentColor: '#f97316',
      description: 'Follow the eastern ridgeline into the canyons of Infernal Caldera.',
    },
    {
      id: 'gate-gc-north',
      sourceRealmId: 'galebreak-crags',
      name: 'Apex Void Rift Gate',
      direction: 'NEXUS',
      x: 1440,
      y: 240,
      targetRealmId: 'celestial-farplane',
      targetGateName: 'Storm Nexus Portal',
      targetSpawnCoords: { x: 1440, y: 2600 },
      element: 'DARK',
      recommendedLevel: 60,
      accentColor: '#c084fc',
      description: 'The swirling dimensional vortex at Heavensplit Summit ascending to The Farplane Nexus.',
    },
  ],

  // 5. Golden Mirage Sands (Western Desert · Lv. 45 · Light)
  'sunken-sands': [
    {
      id: 'gate-ss-east',
      sourceRealmId: 'sunken-sands',
      name: 'East Caravan Gate',
      direction: 'EAST',
      x: 2660,
      y: 1440,
      targetRealmId: 'whispering-glade',
      targetGateName: 'West Mirage Gate',
      targetSpawnCoords: { x: 300, y: 1440 },
      element: 'WIND',
      recommendedLevel: 5,
      accentColor: '#34d399',
      description: 'Return east across the desert borders to Whispering Glade.',
    },
    {
      id: 'gate-ss-south',
      sourceRealmId: 'sunken-sands',
      name: 'South Oasis Trail Gate',
      direction: 'SOUTH',
      x: 1440,
      y: 2740,
      targetRealmId: 'sunken-abyss',
      targetGateName: 'West Mirage Oasis Gate',
      targetSpawnCoords: { x: 300, y: 1440 },
      element: 'WATER',
      recommendedLevel: 25,
      accentColor: '#38bdf8',
      description: 'Descend south into the crystal shores of Sunken Abyss.',
    },
    {
      id: 'gate-ss-north',
      sourceRealmId: 'sunken-sands',
      name: 'Solar Pyramid Celestial Gate',
      direction: 'NEXUS',
      x: 1440,
      y: 240,
      targetRealmId: 'celestial-farplane',
      targetGateName: 'Solar Nexus Portal',
      targetSpawnCoords: { x: 1440, y: 2600 },
      element: 'DARK',
      recommendedLevel: 60,
      accentColor: '#c084fc',
      description: 'The levitating sandstone monoliths opening a celestial rift to The Farplane Nexus.',
    },
  ],

  // 6. The Farplane Nexus (Zenith Void Realm · Lv. 60 · Dark/Void)
  'celestial-farplane': [
    {
      id: 'gate-cf-sanctuary',
      sourceRealmId: 'celestial-farplane',
      name: 'Sanctuary Return Rift',
      direction: 'SOUTH',
      x: 1440,
      y: 2740,
      targetRealmId: 'whispering-glade',
      targetGateName: 'Kamigawa Sanctuary',
      targetSpawnCoords: { x: 1452, y: 2500 },
      element: 'WIND',
      recommendedLevel: 5,
      accentColor: '#34d399',
      description: 'Descend through the primary astral mirror back to Kamigawa Sanctuary.',
    },
    {
      id: 'gate-cf-galebreak',
      sourceRealmId: 'celestial-farplane',
      name: 'Storm Nexus Portal',
      direction: 'NORTH',
      x: 1440,
      y: 240,
      targetRealmId: 'galebreak-crags',
      targetGateName: 'Apex Void Rift Gate',
      targetSpawnCoords: { x: 1440, y: 320 },
      element: 'WIND',
      recommendedLevel: 35,
      accentColor: '#a855f7',
      description: 'Return through the storm rift to Heavensplit Peaks.',
    },
    {
      id: 'gate-cf-caldera',
      sourceRealmId: 'celestial-farplane',
      name: 'Infernal Nexus Portal',
      direction: 'EAST',
      x: 2660,
      y: 1440,
      targetRealmId: 'infernal-caldera',
      targetGateName: 'Volcanic Peak Gate',
      targetSpawnCoords: { x: 1440, y: 420 },
      element: 'FIRE',
      recommendedLevel: 15,
      accentColor: '#f97316',
      description: 'Descend through the molten mirror to Infernal Caldera.',
    },
    {
      id: 'gate-cf-sands',
      sourceRealmId: 'celestial-farplane',
      name: 'Solar Nexus Portal',
      direction: 'WEST',
      x: 220,
      y: 1440,
      targetRealmId: 'sunken-sands',
      targetGateName: 'Solar Pyramid Gate',
      targetSpawnCoords: { x: 1440, y: 320 },
      element: 'LIGHT',
      recommendedLevel: 45,
      accentColor: '#fbbf24',
      description: 'Descend through the solar mirror to Golden Mirage Sands.',
    },
  ],
};

// Fixed coordinates inside each province bounding box for every Battleground world
const PROVINCE_SLOTS: Record<ContinentProvinceId, Array<[number, number]>> = {
  HEARTLAND: [
    [39, 49], [61, 49], [36, 56], [64, 56],
    [40, 62], [60, 62], [45, 45], [55, 45],
    [46, 65], [54, 65], [50, 61],
  ],
  WILDWOOD: [
    [23, 21], [15, 16], [30, 15], [13, 25],
    [32, 24], [18, 30], [27, 29],
  ],
  HIGHLANDS: [
    [41, 13], [59, 13], [38, 21], [62, 21],
    [45, 9], [55, 9], [50, 23], [44, 21],
    [56, 21], [37, 15], [63, 15],
  ],
  CALDERA: [
    [73, 39], // Volcano / Golzas Canyon right beside Infernal Caldera
    [72, 22], [84, 18], [91, 25], [76, 30],
    [87, 33], [92, 42], [72, 50], [88, 52],
    [76, 58], [86, 59], [70, 32], [81, 24],
    [93, 50],
  ],
  ABYSS: [
    [38, 78], [58, 78], [34, 86], [62, 86],
    [41, 90], [55, 90], [33, 76], [63, 76],
    [48, 92], [41, 83],
  ],
  MIRAGE: [
    [11, 44], [24, 43], [9, 53], [26, 53],
    [12, 63], [24, 63], [18, 69],
  ],
  SACRED: [
    [74, 72], [86, 72], [70, 80], [81, 79],
    [91, 80], [74, 87], [86, 87], [80, 69],
    [80, 90],
  ],
  FARPLANE: [
    [43, 31], [57, 31], [43, 37], [57, 37],
  ],
};

const PAD_COORDS: Record<Exclude<GateDirection, 'NEXUS'>, { x: number; y: number; spawn: { x: number; y: number } }> = {
  NORTH: { x: 1440, y: 240, spawn: { x: 1440, y: 360 } },
  SOUTH: { x: 1440, y: 2740, spawn: { x: 1440, y: 2580 } },
  EAST: { x: 2660, y: 1440, spawn: { x: 2530, y: 1440 } },
  WEST: { x: 220, y: 1440, spawn: { x: 350, y: 1440 } },
};

const OPPOSITE_DIR: Record<Exclude<GateDirection, 'NEXUS'>, Exclude<GateDirection, 'NEXUS'>> = {
  NORTH: 'SOUTH',
  SOUTH: 'NORTH',
  EAST: 'WEST',
  WEST: 'EAST',
};

function buildUnifiedContinentWorld() {
  const nodes: ContinentNode[] = CORE_REALM_DEFS.map(c => ({
    ...c,
    isCoreRealm: true,
    category: 'CORE',
  }));

  const nodeMap = new Map<string, ContinentNode>(nodes.map(n => [n.id, n]));
  const provinceLists: Record<ContinentProvinceId, BattlegroundDefinition[]> = {
    HEARTLAND: [],
    WILDWOOD: [],
    HIGHLANDS: [],
    CALDERA: [],
    ABYSS: [],
    MIRAGE: [],
    SACRED: [],
    FARPLANE: [],
  };

  ALL_BATTLEGROUNDS.forEach(bg => {
    const prov = CATEGORY_TO_PROVINCE[bg.category];
    provinceLists[prov].push(bg);
  });

  // Sort each province's realms by level ascending so frontier progression flows naturally
  (Object.keys(provinceLists) as ContinentProvinceId[]).forEach(prov => {
    provinceLists[prov].sort((a, b) => a.recommendedLevel - b.recommendedLevel || a.name.localeCompare(b.name));
    const slots = PROVINCE_SLOTS[prov];
    provinceLists[prov].forEach((bg, idx) => {
      const slot = slots[idx] || [
        CONTINENT_PROVINCES.find(p => p.id === prov)!.cx + ((idx % 3) - 1) * 5,
        CONTINENT_PROVINCES.find(p => p.id === prov)!.cy + Math.floor(idx / 3) * 4,
      ];
      const node: ContinentNode = {
        id: bg.id,
        name: bg.name,
        jpName: `${bg.category} • World #${ALL_BATTLEGROUNDS.indexOf(bg) + 1}`,
        subtitle: bg.description,
        element: bg.element,
        level: bg.recommendedLevel,
        xPct: slot[0],
        yPct: slot[1],
        color: bg.accentColor,
        isCoreRealm: false,
        category: bg.category,
        provinceId: prov,
      };
      nodes.push(node);
      nodeMap.set(node.id, node);
    });
  });

  // Build connected gate map for ALL realms (6 Core + All Battlegrounds)
  const gatesByRealm: Record<string, RealmGate[]> = {};
  Object.entries(CORE_REALM_GATES).forEach(([id, list]) => {
    gatesByRealm[id] = [...list];
  });

  const highways: ContinentHighway[] = [];
  const edgeKeys = new Set<string>();
  const addHighway = (a: string, b: string, color: string, kind: ContinentHighway['kind']) => {
    const key = a < b ? `${a}__${b}` : `${b}__${a}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    highways.push({ from: a, to: b, color, kind });
  };

  // Add existing Core Realm highways
  Object.values(CORE_REALM_GATES).flat().forEach(g => {
    addHighway(g.sourceRealmId, g.targetRealmId, g.accentColor, g.direction === 'NEXUS' ? 'NEXUS' : 'CORE');
  });

  const addGate = (
    sourceId: string,
    targetId: string,
    direction: GateDirection,
    name: string,
    desc: string,
    kind: ContinentHighway['kind'],
    customPos?: { x: number; y: number }
  ) => {
    const src = nodeMap.get(sourceId);
    const tgt = nodeMap.get(targetId);
    if (!src || !tgt) return;
    if (!gatesByRealm[sourceId]) gatesByRealm[sourceId] = [];

    // Avoid colliding on the same physical border pad on any map
    const existingGates = gatesByRealm[sourceId];
    if (existingGates.some(existing => existing.targetRealmId === targetId)) {
      addHighway(sourceId, targetId, tgt.color, kind);
      return;
    }

    const basePad = direction === 'NEXUS'
      ? { x: 1680, y: 2600, spawn: { x: 1680, y: 2510 } }
      : PAD_COORDS[direction];
    let finalDir = direction;
    let finalX = customPos ? customPos.x : basePad.x;
    let finalY = customPos ? customPos.y : basePad.y;
    if (!customPos) {
      const usedDirs = new Set(existingGates.map(e => e.direction));
      if (usedDirs.has(finalDir)) {
        const freeDir = (['NORTH', 'EAST', 'WEST', 'SOUTH'] as const).find(d => !usedDirs.has(d));
        if (freeDir) {
          finalDir = freeDir;
          finalX = PAD_COORDS[freeDir].x;
          finalY = PAD_COORDS[freeDir].y;
        } else {
          // Offset along border if all 4 cardinal pads are occupied
          finalX = Math.min(2540, Math.max(340, finalX + existingGates.length * 160));
        }
      }
    }

    const opp = finalDir === 'NEXUS' ? 'SOUTH' : OPPOSITE_DIR[finalDir];
    const targetSpawn = tgt.isCoreRealm
      ? (finalDir === 'NEXUS' ? { x: 1680, y: 2510 } : PAD_COORDS[opp].spawn)
      : PAD_COORDS[opp].spawn;

    const gate: RealmGate = {
      id: `gate-${sourceId}-${finalDir.toLowerCase()}-${targetId}`,
      sourceRealmId: sourceId,
      name,
      direction: finalDir,
      x: finalX,
      y: finalY,
      targetRealmId: targetId,
      targetGateName: `${tgt.name} Gate`,
      targetSpawnCoords: targetSpawn,
      element: tgt.element,
      recommendedLevel: tgt.level,
      accentColor: tgt.color,
      description: desc,
    };

    existingGates.push(gate);
    addHighway(sourceId, targetId, tgt.color, kind);
  };

  // 1. Connect each Province's realms into a continuous chain + Core Anchor link
  CONTINENT_PROVINCES.forEach(prov => {
    const list = provinceLists[prov.id];
    if (list.length === 0) return;

    const anchorId = prov.anchorRealmId;
    const anchorNode = nodeMap.get(anchorId)!;

    // Connect Core Realm -> first Battleground in its primary provinces (without colliding with existing Haven NPCs)
    const firstBg = list[0];
    const isPrimaryAnchor =
      (anchorId === 'whispering-glade' && prov.id === 'HEARTLAND') ||
      (anchorId === 'galebreak-crags' && prov.id === 'HIGHLANDS') ||
      (anchorId === 'infernal-caldera' && prov.id === 'CALDERA') ||
      (anchorId === 'sunken-abyss' && prov.id === 'ABYSS') ||
      (anchorId === 'sunken-sands' && prov.id === 'MIRAGE') ||
      (anchorId === 'celestial-farplane' && prov.id === 'FARPLANE');

    if (isPrimaryAnchor) {
      addGate(
        anchorId,
        firstBg.id,
        'NEXUS',
        `${prov.name} Trail Gate`,
        `Step into the connected ${prov.name} frontier (${firstBg.name}).`,
        'PROVINCE',
        { x: 1680, y: 2600 }
      );
      addGate(
        firstBg.id,
        anchorId,
        'SOUTH',
        `Return to ${anchorNode.name}`,
        `Travel back to the provincial citadel of ${anchorNode.name}.`,
        'PROVINCE'
      );
    } else {
      // Secondary provinces (WILDWOOD -> HEARTLAND frontier, SACRED -> ABYSS frontier)
      addGate(
        firstBg.id,
        anchorId,
        'SOUTH',
        `Sanctuary Waygate (${anchorNode.name})`,
        `Cross the regional highway back to ${anchorNode.name}.`,
        'BRIDGE'
      );
    }

    // Chain battlegrounds sequentially WEST <-> EAST across each province
    for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      if (i > 0) {
        const prev = list[i - 1];
        addGate(
          cur.id,
          prev.id,
          'WEST',
          `Westward: ${prev.name}`,
          `Follow the western border road toward ${prev.name}.`,
          'PROVINCE'
        );
      }
      if (i < list.length - 1) {
        const next = list[i + 1];
        addGate(
          cur.id,
          next.id,
          'EAST',
          `Eastward: ${next.name}`,
          `Advance along the eastern trail toward ${next.name}.`,
          'PROVINCE'
        );
      }

      // Connect mid-tier & frontier nodes back to their Core Anchor on NORTH/SOUTH if free
      if (i > 0 && i % 3 === 0) {
        const hasNorth = (gatesByRealm[cur.id] || []).some(g => g.direction === 'NORTH');
        if (!hasNorth) {
          addGate(
            cur.id,
            anchorId,
            'NORTH',
            `${anchorNode.name} Portal`,
            `Direct leyline gate back to ${anchorNode.name}.`,
            'BRIDGE'
          );
        }
      }
    }
  });

  // 2. Cross-Province Ring Bridges so every province seamlessly borders its neighbors on the Continent
  const provinceBridges: Array<[ContinentProvinceId, ContinentProvinceId, string]> = [
    ['HEARTLAND', 'WILDWOOD', 'Wildwood Border Trail'],
    ['WILDWOOD', 'HIGHLANDS', 'Highland Pass'],
    ['HIGHLANDS', 'CALDERA', 'Obsidian Ridge Bridge'],
    ['CALDERA', 'SACRED', 'Sacred Strait Ferry'],
    ['SACRED', 'ABYSS', 'Tidal Shrine Causeway'],
    ['ABYSS', 'MIRAGE', 'Oasis Caravan Route'],
    ['MIRAGE', 'WILDWOOD', 'Canyon Timber Road'],
    ['HEARTLAND', 'FARPLANE', 'Astral Leyline Gate'],
    ['SACRED', 'FARPLANE', 'Crystal Spire Ascent'],
  ];

  provinceBridges.forEach(([pA, pB, label]) => {
    const listA = provinceLists[pA];
    const listB = provinceLists[pB];
    if (!listA.length || !listB.length) return;
    const nodeA = listA[listA.length - 1];
    const nodeB = listB[0];

    const dirA: Exclude<GateDirection, 'NEXUS'> =
      (gatesByRealm[nodeA.id] || []).some(g => g.direction === 'NORTH') ? 'EAST' : 'NORTH';
    const dirB: Exclude<GateDirection, 'NEXUS'> =
      (gatesByRealm[nodeB.id] || []).some(g => g.direction === 'SOUTH') ? 'WEST' : 'SOUTH';

    addGate(nodeA.id, nodeB.id, dirA, `${label}: ${nodeB.name}`, `Cross-province highway to ${nodeB.name}.`, 'BRIDGE');
    addGate(nodeB.id, nodeA.id, dirB, `${label}: ${nodeA.name}`, `Cross-province highway to ${nodeA.name}.`, 'BRIDGE');
  });

  return {
    nodes,
    nodeMap,
    highways,
    gatesByRealm,
  };
}

const UNIFIED_CONTINENT = buildUnifiedContinentWorld();

export const CONTINENT_MAP_NODES: ContinentNode[] = UNIFIED_CONTINENT.nodes;
export const CONTINENT_HIGHWAYS: ContinentHighway[] = UNIFIED_CONTINENT.highways;
export const REALM_GATES: Record<string, RealmGate[]> = UNIFIED_CONTINENT.gatesByRealm;

/**
 * Returns the list of physical travel gates positioned on any of the 79 connected continent realms.
 */
export function getGatesForRealm(realmId: string): RealmGate[] {
  return REALM_GATES[realmId] || REALM_GATES['whispering-glade'] || [];
}

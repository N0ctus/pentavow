import { ElementType, PlayerProfile } from '../types/game';
import { ALL_BATTLEGROUNDS, BattlegroundDefinition } from './battlegrounds';
import { MAX_JOB_LEVEL } from './jobs';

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
 * Level-Ordered Core Citadel Progression Chain:
 * Whispering Glade (Lv. 1+ / Sanctuary) -> Infernal Caldera (Lv. 15) -> Sunken Abyss (Lv. 25)
 * -> Galebreak Crags (Lv. 35) -> Golden Mirage Sands (Lv. 45) -> The Farplane Nexus (Lv. 60).
 */
const CORE_REALM_GATES: Record<string, RealmGate[]> = {
  // 1. Whispering Glade (Starter Sanctuary Hub · Lv. 1–14)
  'whispering-glade': [
    {
      id: 'gate-wg-east',
      sourceRealmId: 'whispering-glade',
      name: 'East Caldera Trial Gate',
      direction: 'EAST',
      x: 2660,
      y: 1440,
      targetRealmId: 'infernal-caldera',
      targetGateName: 'West Glade Gate',
      targetSpawnCoords: { x: 350, y: 1440 },
      element: 'FIRE',
      recommendedLevel: 15,
      accentColor: '#f97316',
      description: 'Tier 2 Frontier (Requires Lv. 15): Cross into the volcanic canyons of Infernal Caldera.',
    },
  ],

  // 2. Infernal Caldera (Tier 2 Citadel · Lv. 15–24)
  'infernal-caldera': [
    {
      id: 'gate-ic-west',
      sourceRealmId: 'infernal-caldera',
      name: 'West Sanctuary Return Gate',
      direction: 'WEST',
      x: 220,
      y: 1440,
      targetRealmId: 'whispering-glade',
      targetGateName: 'East Caldera Trial Gate',
      targetSpawnCoords: { x: 2530, y: 1440 },
      element: 'WIND',
      recommendedLevel: 1,
      accentColor: '#34d399',
      description: 'Return to Whispering Glade & Kamigawa Sanctuary.',
    },
    {
      id: 'gate-ic-south',
      sourceRealmId: 'infernal-caldera',
      name: 'South Abyssal Descent Gate',
      direction: 'SOUTH',
      x: 1440,
      y: 2740,
      targetRealmId: 'sunken-abyss',
      targetGateName: 'East Caldera Return Gate',
      targetSpawnCoords: { x: 2530, y: 1440 },
      element: 'WATER',
      recommendedLevel: 25,
      accentColor: '#38bdf8',
      description: 'Tier 3 Frontier (Requires Lv. 25): Descend into the crystal depths of Sunken Abyss.',
    },
  ],

  // 3. Sunken Abyss (Tier 3 Citadel · Lv. 25–34)
  'sunken-abyss': [
    {
      id: 'gate-sa-east',
      sourceRealmId: 'sunken-abyss',
      name: 'East Caldera Return Gate',
      direction: 'EAST',
      x: 2660,
      y: 1440,
      targetRealmId: 'infernal-caldera',
      targetGateName: 'South Abyssal Descent Gate',
      targetSpawnCoords: { x: 1440, y: 2580 },
      element: 'FIRE',
      recommendedLevel: 15,
      accentColor: '#f97316',
      description: 'Return through the steam vents to Infernal Caldera.',
    },
    {
      id: 'gate-sa-north',
      sourceRealmId: 'sunken-abyss',
      name: 'North Stormbreak Ascent Gate',
      direction: 'NORTH',
      x: 1776,
      y: 240,
      targetRealmId: 'galebreak-crags',
      targetGateName: 'South Abyssal Return Gate',
      targetSpawnCoords: { x: 1440, y: 2580 },
      element: 'WIND',
      recommendedLevel: 35,
      accentColor: '#a855f7',
      description: 'Tier 4 Frontier (Requires Lv. 35): Ascend the northern gales to Galebreak Crags.',
    },
  ],

  // 4. Galebreak Crags (Tier 4 Citadel · Lv. 35–44)
  'galebreak-crags': [
    {
      id: 'gate-gc-south',
      sourceRealmId: 'galebreak-crags',
      name: 'South Abyssal Return Gate',
      direction: 'SOUTH',
      x: 1440,
      y: 2740,
      targetRealmId: 'sunken-abyss',
      targetGateName: 'North Stormbreak Ascent Gate',
      targetSpawnCoords: { x: 1776, y: 360 },
      element: 'WATER',
      recommendedLevel: 25,
      accentColor: '#38bdf8',
      description: 'Descend back to the crystal shores of Sunken Abyss.',
    },
    {
      id: 'gate-gc-west',
      sourceRealmId: 'galebreak-crags',
      name: 'West Mirage Summit Gate',
      direction: 'WEST',
      x: 220,
      y: 1440,
      targetRealmId: 'sunken-sands',
      targetGateName: 'North Crags Return Gate',
      targetSpawnCoords: { x: 1776, y: 360 },
      element: 'LIGHT',
      recommendedLevel: 45,
      accentColor: '#fbbf24',
      description: 'Tier 5 Frontier (Requires Lv. 45): Cross westward into Golden Mirage Sands.',
    },
  ],

  // 5. Golden Mirage Sands (Tier 5 Citadel · Lv. 45–59)
  'sunken-sands': [
    {
      id: 'gate-ss-north',
      sourceRealmId: 'sunken-sands',
      name: 'North Crags Return Gate',
      direction: 'NORTH',
      x: 1776,
      y: 240,
      targetRealmId: 'galebreak-crags',
      targetGateName: 'West Mirage Summit Gate',
      targetSpawnCoords: { x: 350, y: 1440 },
      element: 'WIND',
      recommendedLevel: 35,
      accentColor: '#a855f7',
      description: 'Return across the highlands to Galebreak Crags.',
    },
    {
      id: 'gate-ss-east',
      sourceRealmId: 'sunken-sands',
      name: 'Solar Farplane Rift Gate',
      direction: 'EAST',
      x: 2660,
      y: 1440,
      targetRealmId: 'celestial-farplane',
      targetGateName: 'West Mirage Return Portal',
      targetSpawnCoords: { x: 350, y: 1440 },
      element: 'DARK',
      recommendedLevel: 60,
      accentColor: '#c084fc',
      description: 'Tier 6 Zenith (Requires Lv. 60): Enter the celestial rift to The Farplane Nexus.',
    },
  ],

  // 6. The Farplane Nexus (Tier 6 Zenith · Lv. 60+)
  'celestial-farplane': [
    {
      id: 'gate-cf-west',
      sourceRealmId: 'celestial-farplane',
      name: 'West Mirage Return Portal',
      direction: 'WEST',
      x: 220,
      y: 1440,
      targetRealmId: 'sunken-sands',
      targetGateName: 'Solar Farplane Rift Gate',
      targetSpawnCoords: { x: 2530, y: 1440 },
      element: 'LIGHT',
      recommendedLevel: 45,
      accentColor: '#fbbf24',
      description: 'Descend through the solar mirror to Golden Mirage Sands.',
    },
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
      recommendedLevel: 1,
      accentColor: '#34d399',
      description: 'Return directly through the astral mirror to Whispering Glade Sanctuary.',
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
    [73, 39],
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
  NORTH: { x: 1776, y: 240, spawn: { x: 1776, y: 360 } },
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

function getTierAnchorForLevel(level: number): string {
  if (level >= 60) return 'celestial-farplane';
  if (level >= 45) return 'sunken-sands';
  if (level >= 35) return 'galebreak-crags';
  if (level >= 25) return 'sunken-abyss';
  if (level >= 15) return 'infernal-caldera';
  return 'whispering-glade';
}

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

  // Sort each province ascending by level so paths always progress low -> high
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

  Object.values(CORE_REALM_GATES).flat().forEach(g => {
    addHighway(g.sourceRealmId, g.targetRealmId, g.accentColor, 'CORE');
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

    const existingGates = gatesByRealm[sourceId];
    if (existingGates.some(existing => existing.targetRealmId === targetId)) {
      addHighway(sourceId, targetId, tgt.color, kind);
      return;
    }

    const basePad = direction === 'NEXUS'
      ? { x: 1660, y: 2595, spawn: { x: 1660, y: 2505 } }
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
          finalX = Math.min(2540, Math.max(340, finalX + existingGates.length * 160));
        }
      }
    }

    const opp = finalDir === 'NEXUS' ? 'SOUTH' : OPPOSITE_DIR[finalDir];
    const targetSpawn = tgt.isCoreRealm
      ? (finalDir === 'NEXUS' ? { x: 1660, y: 2505 } : PAD_COORDS[opp].spawn)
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
      recommendedLevel: tgt.id === 'whispering-glade' ? 1 : tgt.level,
      accentColor: tgt.color,
      description: desc,
    };

    existingGates.push(gate);
    addHighway(sourceId, targetId, tgt.color, kind);
  };

  // 1. Chain each province ascending by level + connect each world to its matching-level Core Tier Anchor
  CONTINENT_PROVINCES.forEach(prov => {
    const list = provinceLists[prov.id];
    if (list.length === 0) return;

    for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      if (i > 0) {
        const prev = list[i - 1];
        addGate(
          cur.id,
          prev.id,
          'WEST',
          `Westward: ${prev.name}`,
          `Follow the border road back to ${prev.name} (Lv. ${prev.recommendedLevel}).`,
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
          `Advance to ${next.name} (Requires Lv. ${next.recommendedLevel}).`,
          'PROVINCE'
        );
      }

      // Connect every realm to its appropriate Level-Tier Core Citadel (never jumping upward unfairly!)
      const tierAnchorId = getTierAnchorForLevel(cur.recommendedLevel);
      const tierAnchor = nodeMap.get(tierAnchorId)!;
      if (i === 0 || i % 3 === 0 || cur.recommendedLevel === tierAnchor.level) {
        addGate(
          cur.id,
          tierAnchor.id,
          'SOUTH',
          `Citadel Gate: ${tierAnchor.name}`,
          `Travel to ${tierAnchor.name} (Lv. ${tierAnchor.id === 'whispering-glade' ? 1 : tierAnchor.level}).`,
          'BRIDGE'
        );
      }
    }
  });

  // 2. Connect each Core Citadel's NEXUS Frontier Gate to the lowest-level Index world in its Tier (>= Citadel Level)
  const sortedIndexAll = [...ALL_BATTLEGROUNDS].sort(
    (a, b) => a.recommendedLevel - b.recommendedLevel || a.name.localeCompare(b.name)
  );

  const coreTrailTargets: Array<{ coreId: string; minLv: number; label: string }> = [
    { coreId: 'whispering-glade', minLv: 4, label: 'Heartland Trail Gate' },
    { coreId: 'infernal-caldera', minLv: 15, label: 'Volcanic Frontier Gate' },
    { coreId: 'sunken-abyss', minLv: 25, label: 'Abyssal Trail Gate' },
    { coreId: 'galebreak-crags', minLv: 35, label: 'Highland Frontier Gate' },
    { coreId: 'sunken-sands', minLv: 45, label: 'Mirage Frontier Gate' },
    { coreId: 'celestial-farplane', minLv: 60, label: 'Zenith Outer Gate' },
  ];

  coreTrailTargets.forEach(({ coreId, minLv, label }) => {
    const coreProv = nodeMap.get(coreId)!.provinceId;
    const matchInProv =
      provinceLists[coreProv].find(bg => bg.recommendedLevel >= minLv) ||
      sortedIndexAll.find(bg => bg.recommendedLevel >= minLv);
    if (!matchInProv) return;

    addGate(
      coreId,
      matchInProv.id,
      'NEXUS',
      `${label}: ${matchInProv.name}`,
      `Enter ${matchInProv.name} (Requires Lv. ${matchInProv.recommendedLevel}).`,
      'PROVINCE',
      { x: 1660, y: 2595 }
    );
    addGate(
      matchInProv.id,
      coreId,
      'SOUTH',
      `Return to ${nodeMap.get(coreId)!.name}`,
      `Return to ${nodeMap.get(coreId)!.name}.`,
      'PROVINCE'
    );
  });

  // 3. Connect Tier-Boundary Index Worlds to the Next Core Citadel by Level
  //    So progressing through Lv. 13-14 -> Infernal Caldera (15) -> ... -> Farplane (60) works seamlessly!
  const tierTransitions: Array<{ fromMin: number; fromMax: number; targetCoreId: string; label: string }> = [
    { fromMin: 11, fromMax: 14, targetCoreId: 'infernal-caldera', label: 'Tier 2 Ascent' },
    { fromMin: 22, fromMax: 24, targetCoreId: 'sunken-abyss', label: 'Tier 3 Descent' },
    { fromMin: 32, fromMax: 34, targetCoreId: 'galebreak-crags', label: 'Tier 4 Ridge Gate' },
    { fromMin: 42, fromMax: 44, targetCoreId: 'sunken-sands', label: 'Tier 5 Caravan Gate' },
    { fromMin: 52, fromMax: 59, targetCoreId: 'celestial-farplane', label: 'Tier 6 Astral Gate' },
  ];

  tierTransitions.forEach(({ fromMin, fromMax, targetCoreId, label }) => {
    const coreNode = nodeMap.get(targetCoreId)!;
    const candidates = sortedIndexAll.filter(
      bg => bg.recommendedLevel >= fromMin && bg.recommendedLevel <= fromMax
    );
    const frontier = candidates[candidates.length - 1];
    if (!frontier) return;
    addGate(
      frontier.id,
      coreNode.id,
      'NORTH',
      `${label}: ${coreNode.name}`,
      `Advance to ${coreNode.name} (Requires Lv. ${coreNode.level}).`,
      'BRIDGE'
    );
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

const REALM_REQUIRED_LEVEL_MAP = new Map<string, number>(
  CONTINENT_MAP_NODES.map(n => [n.id, n.id === 'whispering-glade' ? 1 : n.level])
);

/**
 * Computes the player's effective Hunter Level for realm progression:
 * Uses the higher of active job level or cumulative levels gained across all trained classes,
 * so mastering one class and switching to a fresh Lv. 1 evolution never re-locks maps.
 */
export function getEffectivePlayerLevel(player: Pick<PlayerProfile, 'currentJob' | 'jobs'>): number {
  const activeLvl = Math.min(MAX_JOB_LEVEL, Math.max(1, player.jobs?.[player.currentJob]?.level || 1));
  const totalGained = Object.values(player.jobs || {}).reduce(
    (sum, prog) => sum + Math.max(0, Math.min(MAX_JOB_LEVEL, prog?.level || 1) - 1),
    0
  );
  return Math.min(MAX_JOB_LEVEL, Math.max(activeLvl, 1 + totalGained));
}

/**
 * Minimum Hunter Level required to enter a given realm.
 */
export function getRealmRequiredLevel(realmId: string): number {
  return REALM_REQUIRED_LEVEL_MAP.get(realmId) ?? 1;
}

/**
 * Returns true if the player meets the level requirement to enter the given realm.
 */
export function isRealmUnlocked(realmId: string, playerLevel: number): boolean {
  return playerLevel >= getRealmRequiredLevel(realmId);
}

/**
 * Returns the list of physical travel gates positioned on any of the 78 connected continent realms.
 */
export function getGatesForRealm(realmId: string): RealmGate[] {
  return REALM_GATES[realmId] || REALM_GATES['whispering-glade'] || [];
}

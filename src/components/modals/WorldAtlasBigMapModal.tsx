import React, { useState, useMemo } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { REALMS, RealmDefinition } from '../../data/realms';
import { ALL_BATTLEGROUNDS, BattlegroundDefinition } from '../../data/battlegrounds';
import { REALM_GATES, getGatesForRealm, RealmGate } from '../../data/realmGates';
import { ENEMY_TEMPLATES } from '../../data/enemies';
import { SpriteRenderer } from '../common/SpriteRenderer';
import { soundManager } from '../../utils/audioManager';
import {
  X,
  Compass,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  Layers,
  ArrowRight,
  Flame,
  Droplets,
  Wind,
  Zap,
  Sun,
  Moon,
  Shield,
  Skull,
} from 'lucide-react';
import { getElementBgClass } from '../../utils/combatUtils';

interface WorldAtlasBigMapModalProps {
  onClose: () => void;
  onCrossGate?: (gate: RealmGate) => void;
}

interface ContinentalRealmNode {
  id: string;
  name: string;
  jpName: string;
  subtitle: string;
  element: 'WIND' | 'FIRE' | 'WATER' | 'LIGHT' | 'DARK';
  level: number;
  xPct: number; // percentage in continent map (0..100)
  yPct: number; // percentage in continent map (0..100)
  color: string;
  bgGradient: string;
  borderColor: string;
  icon: React.ReactNode;
}

const CONTINENT_NODES: ContinentalRealmNode[] = [
  {
    id: 'whispering-glade',
    name: 'Whispering Glade',
    jpName: '翠緑の林 - 大地の神殿',
    subtitle: 'Emerald Plains & Kamigawa Sanctuary',
    element: 'WIND',
    level: 5,
    xPct: 50,
    yPct: 52,
    color: '#34d399',
    bgGradient: 'from-emerald-950/90 via-slate-900 to-emerald-950/90',
    borderColor: 'border-emerald-400',
    icon: <Wind className="w-4 h-4 text-emerald-400" />,
  },
  {
    id: 'galebreak-crags',
    name: 'Galebreak Crags',
    jpName: '裂風の断崖 - 天裂きの峰',
    subtitle: 'Highland Summits & Storm Bastions',
    element: 'WIND',
    level: 35,
    xPct: 50,
    yPct: 18,
    color: '#a855f7',
    bgGradient: 'from-purple-950/90 via-slate-900 to-indigo-950/90',
    borderColor: 'border-purple-400',
    icon: <Zap className="w-4 h-4 text-purple-400" />,
  },
  {
    id: 'infernal-caldera',
    name: 'Infernal Caldera',
    jpName: '灼熱の渓谷 - ゴルザス',
    subtitle: 'Volcanic Canyons & Molten Basalt',
    element: 'FIRE',
    level: 15,
    xPct: 82,
    yPct: 52,
    color: '#f97316',
    bgGradient: 'from-red-950/90 via-slate-900 to-orange-950/90',
    borderColor: 'border-orange-400',
    icon: <Flame className="w-4 h-4 text-orange-400" />,
  },
  {
    id: 'sunken-abyss',
    name: 'Sunken Abyss',
    jpName: '蒼海の湖畔 - ドール湖',
    subtitle: 'Lake Dorr & Sunken Caverns',
    element: 'WATER',
    level: 25,
    xPct: 50,
    yPct: 84,
    color: '#38bdf8',
    bgGradient: 'from-cyan-950/90 via-slate-900 to-blue-950/90',
    borderColor: 'border-cyan-400',
    icon: <Droplets className="w-4 h-4 text-cyan-400" />,
  },
  {
    id: 'sunken-sands',
    name: 'Golden Mirage Sands',
    jpName: '黄金の砂漠 - 浮遊砂丘',
    subtitle: 'Floating Mesas & Ancient Pyramids',
    element: 'LIGHT',
    level: 45,
    xPct: 18,
    yPct: 52,
    color: '#fbbf24',
    bgGradient: 'from-amber-950/90 via-slate-900 to-yellow-950/90',
    borderColor: 'border-amber-400',
    icon: <Sun className="w-4 h-4 text-amber-400" />,
  },
  {
    id: 'celestial-farplane',
    name: 'The Farplane Nexus',
    jpName: '異界の天蓋 - 遥かなる彼方',
    subtitle: 'Astral Void & Celestial Spire',
    element: 'DARK',
    level: 60,
    xPct: 50,
    yPct: 35,
    color: '#c084fc',
    bgGradient: 'from-violet-950/90 via-slate-950 to-fuchsia-950/90',
    borderColor: 'border-fuchsia-400',
    icon: <Moon className="w-4 h-4 text-fuchsia-400" />,
  },
];

const HIGHWAY_ROUTES = [
  { from: 'whispering-glade', to: 'galebreak-crags', name: 'North Gale Highway', color: '#34d399' },
  { from: 'whispering-glade', to: 'infernal-caldera', name: 'East Caldera Highway', color: '#f97316' },
  { from: 'whispering-glade', to: 'sunken-abyss', name: 'South Tide Highway', color: '#38bdf8' },
  { from: 'whispering-glade', to: 'sunken-sands', name: 'West Mirage Highway', color: '#fbbf24' },
  { from: 'infernal-caldera', to: 'sunken-abyss', name: 'Steam Strait Highway', color: '#fb7185' },
  { from: 'infernal-caldera', to: 'galebreak-crags', name: 'Storm Ridge Highway', color: '#c084fc' },
  { from: 'sunken-sands', to: 'sunken-abyss', name: 'Oasis Highway', color: '#38bdf8' },
  { from: 'galebreak-crags', to: 'celestial-farplane', name: 'Apex Astral Rift', color: '#c084fc' },
  { from: 'sunken-sands', to: 'celestial-farplane', name: 'Solar Astral Rift', color: '#e879f9' },
];

export const WorldAtlasBigMapModal: React.FC<WorldAtlasBigMapModalProps> = ({
  onClose,
  onCrossGate,
}) => {
  const store = useGameStore();
  const currentRealmId = store.currentRealmId;
  const player = store.player;

  const [activeTab, setActiveTab] = useState<'CONTINENT' | 'INDEX72'>('CONTINENT');
  const [selectedRealmId, setSelectedRealmId] = useState<string>(currentRealmId);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | BattlegroundDefinition['category']>('ALL');

  const selectedRealm = useMemo(() => {
    return REALMS.find(r => r.id === selectedRealmId) || REALMS[0];
  }, [selectedRealmId]);

  const selectedRealmGates = useMemo(() => {
    return getGatesForRealm(selectedRealmId);
  }, [selectedRealmId]);

  const bossTemplate = selectedRealm ? ENEMY_TEMPLATES[selectedRealm.bossTemplateId] : null;

  const handleTravelToRealm = (realmId: string) => {
    if (realmId === currentRealmId) return;
    soundManager.playUltimate();
    gameActions.changeRealm(realmId);
    onClose();
  };

  const handleWarpGate = (gate: RealmGate) => {
    soundManager.playUltimate();
    if (onCrossGate) {
      onCrossGate(gate);
    } else {
      gameActions.changeRealm(gate.targetRealmId, gate.targetSpawnCoords);
      gameActions.setPlayerPosition(gate.targetSpawnCoords.x, gate.targetSpawnCoords.y);
    }
    onClose();
  };

  const filteredBattlegrounds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_BATTLEGROUNDS.filter(bg => {
      if (categoryFilter !== 'ALL' && bg.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        bg.name.toLowerCase().includes(q) ||
        bg.description.toLowerCase().includes(q) ||
        bg.category.toLowerCase().includes(q) ||
        bg.element.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, categoryFilter]);

  const getNodePos = (realmId: string) => {
    const n = CONTINENT_NODES.find(node => node.id === realmId);
    return n ? { x: n.xPct, y: n.yPct } : { x: 50, y: 50 };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-4xl bg-slate-900 border-2 border-amber-500/70 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Grand Header */}
        <div className="relative px-4 py-3 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-amber-500/40 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.5)]">
              <Compass className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-sm sm:text-base font-black text-amber-300 tracking-wider uppercase font-mono">
                  Pentavow Continental Atlas
                </h2>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-500/40">
                  Connected World
                </span>
              </div>
              <span className="text-[10px] text-slate-400">
                Explore connected elemental gates & travel the 72 realms of Pentavow
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* View Mode Switcher */}
            <div className="bg-slate-950/80 border border-slate-700/80 rounded-xl p-0.5 flex">
              <button
                onClick={() => {
                  soundManager.playClick();
                  setActiveTab('CONTINENT');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-black transition-all flex items-center space-x-1.5 ${
                  activeTab === 'CONTINENT'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Continent Map</span>
              </button>

              <button
                onClick={() => {
                  soundManager.playClick();
                  setActiveTab('INDEX72');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-black transition-all flex items-center space-x-1.5 ${
                  activeTab === 'INDEX72'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>72 Realms Index</span>
              </button>
            </div>

            <button
              onClick={() => {
                soundManager.playClick();
                onClose();
              }}
              className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        {activeTab === 'CONTINENT' ? (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-slate-950">
            {/* Visual Continent Map Area */}
            <div className="flex-1 relative overflow-hidden bg-slate-950 border-b md:border-b-0 md:border-r border-slate-800 min-h-[380px] sm:min-h-[440px] flex items-center justify-center p-3">
              {/* Background Map Water & Grid Aesthetics */}
              <div
                className="absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.15) 0%, transparent 70%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                  backgroundSize: '100% 100%, 32px 32px, 32px 32px',
                }}
              />

              {/* Decorative Celestial Compass Rose */}
              <div className="absolute top-4 left-4 flex flex-col items-start text-[9px] font-mono text-slate-400 space-y-0.5 pointer-events-none z-10">
                <span className="text-amber-400 font-bold tracking-widest uppercase">PENTAVOW LANDMASS</span>
                <span>Coordinates: 2880 × 2880 km</span>
                <span className="text-emerald-400">Gate Topology: Connected Cardinal Rings</span>
              </div>

              {/* SVG Connecting Highways & Leylines */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
                <defs>
                  <linearGradient id="leylineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#34d399" stopOpacity="0.8" />
                    <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.8" />
                  </linearGradient>
                  <filter id="glow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                    <feMerge>
                      <feMergeNode in="coloredBlur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Draw Highways */}
                {HIGHWAY_ROUTES.map((route, rIdx) => {
                  const p1 = getNodePos(route.from);
                  const p2 = getNodePos(route.to);
                  const isRouteActive = selectedRealmId === route.from || selectedRealmId === route.to;
                  return (
                    <g key={rIdx}>
                      <line
                        x1={`${p1.x}%`}
                        y1={`${p1.y}%`}
                        x2={`${p2.x}%`}
                        y2={`${p2.y}%`}
                        stroke={route.color}
                        strokeWidth={isRouteActive ? '3' : '1.5'}
                        strokeDasharray={isRouteActive ? '6 4' : '4 4'}
                        strokeOpacity={isRouteActive ? '0.9' : '0.45'}
                        filter={isRouteActive ? 'url(#glow)' : undefined}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Interactive Realm Nodes on Continent */}
              <div className="relative w-full h-full">
                {CONTINENT_NODES.map((node) => {
                  const isCurrent = node.id === currentRealmId;
                  const isSelected = node.id === selectedRealmId;
                  const realmGates = getGatesForRealm(node.id);

                  return (
                    <div
                      key={node.id}
                      onClick={() => {
                        soundManager.playClick();
                        setSelectedRealmId(node.id);
                      }}
                      className={`absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-all duration-300 z-20 group ${
                        isSelected ? 'scale-110 z-30' : 'hover:scale-105'
                      }`}
                      style={{ left: `${node.xPct}%`, top: `${node.yPct}%` }}
                    >
                      {/* Pulse Ring for Current Realm */}
                      {isCurrent && (
                        <div
                          className="absolute -inset-3 rounded-full border-2 border-amber-400 animate-ping opacity-60 pointer-events-none"
                        />
                      )}

                      {/* Node Card */}
                      <div
                        className={`relative px-3 py-2 rounded-2xl border-2 flex items-center space-x-2.5 shadow-2xl backdrop-blur-md transition-all whitespace-nowrap min-w-max select-none ${
                          isSelected
                            ? `bg-slate-900 ${node.borderColor} shadow-[0_0_24px_rgba(251,191,36,0.6)] ring-2 ring-amber-400/40`
                            : `bg-slate-950/90 border-slate-700/80 hover:${node.borderColor}`
                        }`}
                      >
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center border shadow-inner shrink-0"
                          style={{
                            backgroundColor: `${node.color}25`,
                            borderColor: `${node.color}80`,
                          }}
                        >
                          {node.icon}
                        </div>

                        <div className="flex flex-col">
                          <div className="flex items-center space-x-1.5 leading-none">
                            <span className="text-xs font-black text-slate-100 group-hover:text-amber-300 transition-colors whitespace-nowrap">
                              {node.name}
                            </span>
                            {isCurrent && (
                              <span className="text-[8px] font-black px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 shrink-0">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center space-x-1.5 text-[9px] text-slate-400 font-mono whitespace-nowrap leading-none">
                            <span className="text-amber-400 font-bold">Lv. {node.level}</span>
                            <span>•</span>
                            <span className="text-slate-300">{realmGates.length} Gates</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Selected Realm Detail Sidebar */}
            <div className="w-full md:w-80 bg-slate-900/95 flex flex-col justify-between p-4 border-t md:border-t-0 md:border-l border-slate-800 overflow-y-auto">
              <div className="space-y-3.5">
                {/* Realm Header */}
                <div className="relative rounded-2xl overflow-hidden border border-slate-700/80 p-3 bg-slate-950">
                  <div
                    className="absolute inset-0 opacity-20 bg-cover bg-center"
                    style={{ backgroundImage: `url('${selectedRealm.battleground}')` }}
                  />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${getElementBgClass(selectedRealm.element)}`}>
                        {selectedRealm.element} REALM
                      </span>
                      <span className="text-[10px] font-mono text-amber-300 font-bold">
                        Rec. Lv. {selectedRealm.recommendedLevel}
                      </span>
                    </div>

                    <h3 className="text-base font-black text-slate-100">
                      {selectedRealm.name}
                    </h3>
                    <p className="text-[10px] text-amber-200/80 font-serif">
                      {selectedRealm.jpName}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                      {selectedRealm.description}
                    </p>
                  </div>
                </div>

                {/* Boss Preview */}
                {bossTemplate && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 flex items-center space-x-3">
                    <div className="w-12 h-12 rounded-lg bg-slate-900 border border-amber-500/40 flex items-center justify-center shrink-0 overflow-hidden">
                      <SpriteRenderer
                        spriteType={bossTemplate.spriteType}
                        element={bossTemplate.element}
                        scale={0.8}
                      />
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center space-x-1">
                        <Skull className="w-3 h-3 text-red-400" />
                        <span className="text-[9px] font-bold uppercase text-red-400">Realm Apex Warden</span>
                      </div>
                      <span className="text-xs font-black text-slate-100">{bossTemplate.name}</span>
                      <span className="text-[9px] text-slate-400 font-mono">
                        HP: {bossTemplate.maxHp.toLocaleString()} • ATK: {bossTemplate.atk}
                      </span>
                    </div>
                  </div>
                )}

                {/* Connected Highway Gates */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold text-amber-300 uppercase tracking-wider">
                    <span>⛩️ Connected Border Gates ({selectedRealmGates.length})</span>
                    <span className="text-slate-400">Click to Warp</span>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {selectedRealmGates.map((gate) => {
                      const targetRealm = REALMS.find(r => r.id === gate.targetRealmId) || REALMS[0];
                      return (
                        <div
                          key={gate.id}
                          onClick={() => handleWarpGate(gate)}
                          className="w-full text-left p-2 rounded-xl border border-slate-800 bg-slate-950 hover:border-amber-400 hover:bg-slate-900/90 transition-all cursor-pointer group flex items-center justify-between"
                        >
                          <div className="flex flex-col">
                            <div className="flex items-center space-x-1.5">
                              <span className="text-xs font-black text-amber-300 group-hover:text-amber-200">
                                {gate.name}
                              </span>
                              <span className="text-[8px] font-bold px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
                                {gate.direction}
                              </span>
                            </div>
                            <span className="text-[9px] text-slate-400">
                              Leads to: <strong className="text-slate-200">{targetRealm.name}</strong> (Lv. {gate.recommendedLevel})
                            </span>
                          </div>

                          <div className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors">
                            <ArrowRight className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Direct Travel Action Button */}
              <div className="pt-3 border-t border-slate-800">
                {selectedRealmId === currentRealmId ? (
                  <div className="w-full py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-center text-xs font-black flex items-center justify-center space-x-1.5">
                    <MapPin className="w-4 h-4" />
                    <span>CURRENTLY AT THIS REALM</span>
                  </div>
                ) : (
                  <button
                    onClick={() => handleTravelToRealm(selectedRealmId)}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950 text-xs font-black shadow-[0_0_16px_rgba(251,191,36,0.5)] transition-all flex items-center justify-center space-x-2"
                  >
                    <Navigation className="w-4 h-4 text-slate-950" />
                    <span>TRAVEL TO {selectedRealm.name.toUpperCase()}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* 72 Realms Index View */
          <div className="flex-1 flex flex-col p-4 overflow-hidden bg-slate-950">
            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-2.5 mb-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search 72 battleground worlds by name, description, element..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
                {(['ALL', 'PLAINS', 'FOREST', 'WATER', 'MOUNTAIN', 'VOLCANO', 'DESERT'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      soundManager.playClick();
                      setCategoryFilter(cat);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all shrink-0 ${
                      categoryFilter === cat
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid of 72 Worlds */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pr-1">
              {filteredBattlegrounds.map((bg) => {
                const isCurrent = bg.id === currentRealmId;
                return (
                  <div
                    key={bg.id}
                    onClick={() => handleTravelToRealm(bg.id)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer group flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-amber-950/40 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                        : 'bg-slate-900/90 border-slate-800 hover:border-amber-400/80 hover:bg-slate-850'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${getElementBgClass(bg.element)}`}>
                          {bg.element} • {bg.category}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-amber-300">
                          Lv. {bg.recommendedLevel}
                        </span>
                      </div>
                      <h4 className="text-xs font-black text-slate-100 group-hover:text-amber-300 transition-colors">
                        {bg.name}
                      </h4>
                      <p className="text-[9px] text-slate-400 line-clamp-2 mt-1">
                        {bg.description}
                      </p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between">
                      <span className="text-[8px] text-slate-400 font-mono">
                        Tileset: {bg.tilesetId}
                      </span>
                      <button className="text-[9px] font-black text-amber-400 group-hover:text-amber-300 flex items-center space-x-1">
                        <span>{isCurrent ? 'Current' : 'Warp'}</span>
                        <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

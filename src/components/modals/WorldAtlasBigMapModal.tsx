import React, { useState, useMemo, useRef } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { getRealmById } from '../../data/realms';
import { ALL_BATTLEGROUNDS, BattlegroundDefinition } from '../../data/battlegrounds';
import {
  CONTINENT_PROVINCES,
  CONTINENT_MAP_NODES,
  CONTINENT_HIGHWAYS,
  ContinentNode,
  ContinentProvinceId,
  getGatesForRealm,
  getEffectivePlayerLevel,
  getRealmRequiredLevel,
  isRealmUnlocked,
  RealmGate,
} from '../../data/realmGates';
import { ENEMY_TEMPLATES } from '../../data/enemies';
import { SpriteRenderer } from '../common/SpriteRenderer';
import { soundManager } from '../../utils/audioManager';
import {
  X,
  Compass,
  MapPin,
  Navigation,
  Search,
  Layers,
  ArrowRight,
  Flame,
  Droplets,
  Wind,
  Sun,
  Moon,
  Skull,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  CheckCircle2,
  Eye,
  Lock,
} from 'lucide-react';
import { getElementBgClass } from '../../utils/combatUtils';
import { ElementType } from '../../types/game';

interface WorldAtlasBigMapModalProps {
  onClose: () => void;
  onCrossGate?: (gate: RealmGate) => void;
}

const SVG_W = 1000;
const SVG_H = 720;

function getElementIcon(element: ElementType, sizeClass = 'w-3.5 h-3.5') {
  switch (element) {
    case 'FIRE':
      return <Flame className={`${sizeClass} text-orange-400`} />;
    case 'WATER':
      return <Droplets className={`${sizeClass} text-cyan-400`} />;
    case 'LIGHT':
      return <Sun className={`${sizeClass} text-amber-400`} />;
    case 'DARK':
      return <Moon className={`${sizeClass} text-fuchsia-400`} />;
    case 'WIND':
    default:
      return <Wind className={`${sizeClass} text-emerald-400`} />;
  }
}

export const WorldAtlasBigMapModal: React.FC<WorldAtlasBigMapModalProps> = ({
  onClose,
  onCrossGate,
}) => {
  const store = useGameStore();
  const currentRealmId = store.currentRealmId;
  const player = store.player;

  const [activeTab, setActiveTab] = useState<'CONTINENT' | 'INDEX72'>('CONTINENT');
  const [selectedRealmId, setSelectedRealmId] = useState<string>(currentRealmId);
  const [hoveredRealmId, setHoveredRealmId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | BattlegroundDefinition['category']>('ALL');
  const [provinceFilter, setProvinceFilter] = useState<'ALL' | 'CORE' | ContinentProvinceId>('ALL');

  // Pan & Zoom state for the unified 79-realm Continent Map
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const nodeMap = useMemo(() => {
    return new Map<string, ContinentNode>(CONTINENT_MAP_NODES.map(n => [n.id, n]));
  }, []);

  const selectedRealm = useMemo(() => {
    return getRealmById(selectedRealmId);
  }, [selectedRealmId]);

  const selectedNode = useMemo(() => {
    return nodeMap.get(selectedRealmId) || CONTINENT_MAP_NODES[0];
  }, [selectedRealmId, nodeMap]);

  const selectedRealmGates = useMemo(() => {
    return getGatesForRealm(selectedRealmId);
  }, [selectedRealmId]);

  const connectedTargetIds = useMemo(() => {
    const s = new Set<string>();
    selectedRealmGates.forEach(g => s.add(g.targetRealmId));
    CONTINENT_HIGHWAYS.forEach(h => {
      if (h.from === selectedRealmId) s.add(h.to);
      if (h.to === selectedRealmId) s.add(h.from);
    });
    return s;
  }, [selectedRealmId, selectedRealmGates]);

  const bossTemplate = selectedRealm ? ENEMY_TEMPLATES[selectedRealm.bossTemplateId] : null;
  const isSelectedBossDefeated = Boolean(player.defeatedRealmBosses?.[selectedRealm.id]);
  const playerLevel = useMemo(() => getEffectivePlayerLevel(player), [player]);
  const selectedRequiredLevel = getRealmRequiredLevel(selectedRealm.id);
  const isSelectedUnlocked = isRealmUnlocked(selectedRealm.id, playerLevel);
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  const triggerLockNotice = (realmName: string, reqLv: number) => {
    soundManager.playClick();
    const msg = `🔒 Reach Lv. ${reqLv} to enter ${realmName} (Your Hunter Lv: ${playerLevel})`;
    setLockNotice(msg);
    gameActions.addNotification(msg, 2200);
    setTimeout(() => {
      setLockNotice(prev => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleTravelToRealm = (realmId: string) => {
    if (realmId === currentRealmId) return;
    const reqLv = getRealmRequiredLevel(realmId);
    if (!isRealmUnlocked(realmId, playerLevel)) {
      const target = getRealmById(realmId);
      triggerLockNotice(target.name, reqLv);
      return;
    }
    soundManager.playUltimate();
    gameActions.changeRealm(realmId);
    onClose();
  };

  const handleWarpGate = (gate: RealmGate) => {
    const reqLv = getRealmRequiredLevel(gate.targetRealmId);
    if (!isRealmUnlocked(gate.targetRealmId, playerLevel)) {
      const target = getRealmById(gate.targetRealmId);
      triggerLockNotice(target.name, reqLv);
      return;
    }
    soundManager.playUltimate();
    if (onCrossGate) {
      onCrossGate(gate);
    } else {
      gameActions.changeRealm(gate.targetRealmId, gate.targetSpawnCoords);
      gameActions.setPlayerPosition(gate.targetSpawnCoords.x, gate.targetSpawnCoords.y);
    }
    onClose();
  };

  const focusNodeOnMap = (realmId: string, targetZoom = 1.65) => {
    const node = nodeMap.get(realmId);
    setProvinceFilter('ALL');
    setSelectedRealmId(realmId);
    setActiveTab('CONTINENT');
    if (node) {
      // Center pan on node in SVG coordinate space
      const offsetX = (50 - node.xPct) * 5;
      const offsetY = (50 - node.yPct) * 3.5;
      setZoom(targetZoom);
      setPan({ x: offsetX, y: offsetY });
    }
  };

  const focusProvince = (provId: 'ALL' | 'CORE' | ContinentProvinceId) => {
    setProvinceFilter(provId);
    if (provId === 'ALL' || provId === 'CORE') {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const prov = CONTINENT_PROVINCES.find(p => p.id === provId);
    if (prov) {
      setZoom(1.75);
      setPan({
        x: (50 - prov.cx) * 5.2,
        y: (50 - prov.cy) * 3.8,
      });
    }
  };

  const resetViewport = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setProvinceFilter('ALL');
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

  const matchingContinentIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return new Set(
      CONTINENT_MAP_NODES.filter(n => {
        if (provinceFilter === 'CORE' && !n.isCoreRealm) return false;
        if (provinceFilter !== 'ALL' && provinceFilter !== 'CORE' && n.provinceId !== provinceFilter) return false;
        if (!q) return true;
        return (
          n.name.toLowerCase().includes(q) ||
          n.subtitle.toLowerCase().includes(q) ||
          n.element.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
        );
      }).map(n => n.id)
    );
  }, [searchQuery, provinceFilter]);

  const getCurvedPath = (x1: number, y1: number, x2: number, y2: number) => {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const curveAmount = Math.min(len * 0.16, 26);
    const cx = mx - (dy / len) * curveAmount;
    const cy = my + (dx / len) * curveAmount;
    return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
  };

  const hoveredNode = hoveredRealmId ? nodeMap.get(hoveredRealmId) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/88 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-6xl bg-slate-900 border-2 border-amber-500/70 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Grand Header */}
        <div className="relative px-4 py-3 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-amber-500/40 flex flex-wrap items-center justify-between gap-2">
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
                  {CONTINENT_MAP_NODES.length} Connected Realms
                </span>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-950/80 text-amber-300 border border-amber-500/40 font-mono">
                  Hunter Lv. {playerLevel}
                </span>
              </div>
              {lockNotice ? (
                <span className="text-[10px] font-bold text-rose-300 animate-pulse">
                  {lockNotice}
                </span>
              ) : (
                <span className="text-[10px] text-slate-400">
                  Level-ordered Continent Progression • Reach each realm&apos;s level to unlock travel
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Search Box */}
            <div className="relative hidden sm:block w-52">
              <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Find realm or element..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1 bg-slate-950/90 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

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
                <span>Realms Index ({ALL_BATTLEGROUNDS.length})</span>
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
            {/* Unified Continent Map Area */}
            <div className="flex-1 flex flex-col overflow-hidden border-b md:border-b-0 md:border-r border-slate-800">
              {/* Province Quick-Filter Bar */}
              <div className="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center gap-1">
                <button
                  onClick={() => {
                    soundManager.playClick();
                    focusProvince('ALL');
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 transition-all ${
                    provinceFilter === 'ALL'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ALL ({CONTINENT_MAP_NODES.length})
                </button>
                <button
                  onClick={() => {
                    soundManager.playClick();
                    focusProvince('CORE');
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 transition-all ${
                    provinceFilter === 'CORE'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950 border-slate-700 text-amber-300/80 hover:text-amber-200'
                  }`}
                >
                  6 Core Citadels
                </button>
                {CONTINENT_PROVINCES.map(prov => (
                  <button
                    key={prov.id}
                    onClick={() => {
                      soundManager.playClick();
                      focusProvince(prov.id);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 transition-all flex items-center space-x-1 ${
                      provinceFilter === prov.id
                        ? 'bg-slate-800 text-white border-amber-400'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: prov.color }} />
                    <span>{prov.name}</span>
                  </button>
                ))}
              </div>

              {/* Interactive Pan/Zoom SVG Canvas */}
              <div
                className="relative flex-1 overflow-hidden bg-[#040e1a] min-h-[380px] sm:min-h-[480px] cursor-grab active:cursor-grabbing"
                onWheel={(e) => {
                  e.preventDefault();
                  const delta = e.deltaY < 0 ? 0.18 : -0.18;
                  setZoom(z => Math.max(0.85, Math.min(2.8, Number((z + delta).toFixed(2)))));
                }}
                onMouseDown={(e) => {
                  if ((e.target as HTMLElement).closest('[data-realm-node="true"]')) return;
                  dragRef.current = {
                    active: true,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: pan.x,
                    origY: pan.y,
                  };
                }}
                onMouseMove={(e) => {
                  if (!dragRef.current.active) return;
                  const dx = e.clientX - dragRef.current.startX;
                  const dy = e.clientY - dragRef.current.startY;
                  setPan({
                    x: Math.max(-420, Math.min(420, dragRef.current.origX + dx / zoom)),
                    y: Math.max(-320, Math.min(320, dragRef.current.origY + dy / zoom)),
                  });
                }}
                onMouseUp={() => {
                  dragRef.current.active = false;
                }}
                onMouseLeave={() => {
                  dragRef.current.active = false;
                }}
              >
                <svg
                  viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                  className="w-full h-full select-none"
                  preserveAspectRatio="xMidYMid meet"
                >
                  <defs>
                    <radialGradient id="oceanGrad" cx="50%" cy="52%" r="72%">
                      <stop offset="0%" stopColor="#0e2c4d" />
                      <stop offset="58%" stopColor="#07182b" />
                      <stop offset="100%" stopColor="#030a14" />
                    </radialGradient>
                    <radialGradient id="biomeHEARTLAND" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#166534" stopOpacity="0.88" />
                      <stop offset="100%" stopColor="#052e16" stopOpacity="0.65" />
                    </radialGradient>
                    <radialGradient id="biomeWILDWOOD" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#14532d" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#064e3b" stopOpacity="0.62" />
                    </radialGradient>
                    <radialGradient id="biomeHIGHLANDS" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#4c1d95" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0.65" />
                    </radialGradient>
                    <radialGradient id="biomeCALDERA" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#7c2d12" stopOpacity="0.88" />
                      <stop offset="100%" stopColor="#431407" stopOpacity="0.68" />
                    </radialGradient>
                    <radialGradient id="biomeABYSS" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#0c4a6e" stopOpacity="0.88" />
                      <stop offset="100%" stopColor="#082f49" stopOpacity="0.65" />
                    </radialGradient>
                    <radialGradient id="biomeMIRAGE" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#78350f" stopOpacity="0.88" />
                      <stop offset="100%" stopColor="#451a03" stopOpacity="0.68" />
                    </radialGradient>
                    <radialGradient id="biomeSACRED" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#713f12" stopOpacity="0.82" />
                      <stop offset="100%" stopColor="#1e293b" stopOpacity="0.65" />
                    </radialGradient>
                    <radialGradient id="biomeFARPLANE" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#581c87" stopOpacity="0.92" />
                      <stop offset="100%" stopColor="#2e1065" stopOpacity="0.72" />
                    </radialGradient>
                    <filter id="nodeGlow" x="-60%" y="-60%" width="220%" height="220%">
                      <feGaussianBlur stdDeviation="4" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                    <filter id="routeGlow" x="-40%" y="-40%" width="180%" height="180%">
                      <feGaussianBlur stdDeviation="3" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Deep Ocean Backdrop */}
                  <rect width={SVG_W} height={SVG_H} fill="url(#oceanGrad)" />

                  {/* Latitude & Longitude Chart Lines */}
                  {[120, 240, 360, 480, 600].map(y => (
                    <line key={`lat-${y}`} x1="0" y1={y} x2={SVG_W} y2={y} stroke="#38bdf8" strokeOpacity="0.06" strokeWidth="1" />
                  ))}
                  {[125, 250, 375, 500, 625, 750, 875].map(x => (
                    <line key={`lon-${x}`} x1={x} y1="0" x2={x} y2={SVG_H} stroke="#38bdf8" strokeOpacity="0.06" strokeWidth="1" />
                  ))}

                  {/* Ocean wave ripples & sea chart accents */}
                  <g className="pointer-events-none" opacity="0.22">
                    {[
                      [70, 120], [925, 110], [48, 330], [955, 390],
                      [80, 620], [910, 640], [280, 58], [720, 58],
                      [300, 675], [685, 675],
                    ].map(([wx, wy], i) => (
                      <path
                        key={`ow-${i}`}
                        d={`M ${wx - 14} ${wy} Q ${wx - 7} ${wy - 4} ${wx} ${wy} T ${wx + 14} ${wy}`}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="1.2"
                      />
                    ))}
                  </g>

                  {/* Pan & Zoom Transformed World Group */}
                  <g
                    transform={`translate(${SVG_W / 2}, ${SVG_H / 2}) scale(${zoom}) translate(${-SVG_W / 2 + pan.x}, ${-SVG_H / 2 + pan.y})`}
                  >
                    {/* Unified Continental Shelf Underlay connecting all provinces */}
                    <g className="pointer-events-none">
                      <path
                        d="M 180 140 C 310 60, 690 55, 845 140 C 950 220, 965 530, 880 635 C 760 700, 340 705, 195 625 C 75 550, 70 250, 180 140 Z"
                        fill="#0b1f33"
                        fillOpacity="0.55"
                        stroke="#38bdf8"
                        strokeOpacity="0.18"
                        strokeWidth="2"
                        strokeDasharray="6 6"
                      />
                      <path
                        d="M 200 156 C 325 82, 675 78, 825 158 C 920 230, 935 510, 860 612 C 748 672, 355 676, 218 602 C 102 534, 96 258, 200 156 Z"
                        fill="none"
                        stroke="#7dd3fc"
                        strokeOpacity="0.1"
                        strokeWidth="1.2"
                      />

                      {/* 8 Geographic Province Landmasses + Handcrafted Biome Terrain Details */}
                      {CONTINENT_PROVINCES.map(prov => {
                        const cx = (prov.cx / 100) * SVG_W;
                        const cy = (prov.cy / 100) * SVG_H;
                        const rx = (prov.rx / 100) * SVG_W;
                        const ry = (prov.ry / 100) * SVG_H;
                        const isProvActive = provinceFilter === prov.id;
                        const labelY =
                          prov.id === 'ABYSS' || prov.id === 'SACRED' || prov.id === 'CALDERA'
                            ? cy - ry + 14
                            : cy + ry - 8;
                        return (
                          <g key={prov.id}>
                            <ellipse
                              cx={cx}
                              cy={cy}
                              rx={rx}
                              ry={ry}
                              fill={`url(#biome${prov.id})`}
                              stroke={prov.color}
                              strokeWidth={isProvActive ? 2.4 : 1.2}
                              strokeOpacity={isProvActive ? 0.85 : 0.38}
                              strokeDasharray={prov.id === 'FARPLANE' ? '4 3' : undefined}
                            />

                            {/* Biome Terrain Features */}
                            {prov.id === 'HEARTLAND' && (
                              <g opacity="0.34">
                                <path d={`M ${cx - 110} ${cy + 25} Q ${cx - 25} ${cy - 35} ${cx + 95} ${cy + 15}`} fill="none" stroke="#38bdf8" strokeWidth="3" strokeOpacity="0.55" />
                                {[[-85, -35], [-40, 35], [45, -40], [90, 28], [18, 45]].map(([dx, dy], ti) => (
                                  <g key={`ht-${ti}`} transform={`translate(${cx + dx}, ${cy + dy})`}>
                                    <circle cx="0" cy="0" r="6.5" fill="#22c55e" />
                                    <circle cx="4" cy="2" r="5" fill="#16a34a" />
                                  </g>
                                ))}
                              </g>
                            )}

                            {prov.id === 'WILDWOOD' && (
                              <g opacity="0.36">
                                {[[-65, -28], [-20, -45], [35, -32], [-45, 22], [15, 26], [58, 12]].map(([dx, dy], ti) => (
                                  <g key={`wt-${ti}`} transform={`translate(${cx + dx}, ${cy + dy})`}>
                                    <polygon points="0,-10 -7,4 7,4" fill="#22c55e" />
                                    <polygon points="0,-5 -8,8 8,8" fill="#15803d" />
                                  </g>
                                ))}
                              </g>
                            )}

                            {prov.id === 'HIGHLANDS' && (
                              <g opacity="0.34">
                                {[[-88, 12], [-45, -18], [0, -26], [48, -16], [86, 10]].map(([dx, dy], mi) => (
                                  <g key={`mt-${mi}`} transform={`translate(${cx + dx}, ${cy + dy})`}>
                                    <polygon points="0,-16 -14,10 14,10" fill="#a855f7" />
                                    <polygon points="0,-16 -5,-6 5,-6" fill="#e9d5ff" fillOpacity="0.7" />
                                  </g>
                                ))}
                              </g>
                            )}

                            {prov.id === 'CALDERA' && (
                              <g opacity="0.35">
                                {[[-55, -70], [40, -90], [-40, 45], [52, 55], [10, -15]].map(([dx, dy], vi) => (
                                  <g key={`vc-${vi}`} transform={`translate(${cx + dx}, ${cy + dy})`}>
                                    <polygon points="0,-14 -13,10 13,10" fill="#ef4444" />
                                    <ellipse cx="0" cy="-12" rx="4" ry="1.8" fill="#fbbf24" />
                                  </g>
                                ))}
                                <path d={`M ${cx - 50} ${cy - 20} Q ${cx} ${cy + 25} ${cx + 45} ${cy + 100}`} fill="none" stroke="#f97316" strokeWidth="2.5" strokeDasharray="4 3" />
                              </g>
                            )}

                            {prov.id === 'ABYSS' && (
                              <g opacity="0.32">
                                {[[-82, -14], [-30, 24], [35, -18], [78, 22], [0, 36]].map(([dx, dy], ri) => (
                                  <ellipse key={`rp-${ri}`} cx={cx + dx} cy={cy + dy} rx="18" ry="6" fill="none" stroke="#38bdf8" strokeWidth="1.4" />
                                ))}
                              </g>
                            )}

                            {prov.id === 'MIRAGE' && (
                              <g opacity="0.34">
                                {[[-46, -55], [24, -40], [-36, 48], [32, 65]].map(([dx, dy], di) => (
                                  <path key={`dn-${di}`} d={`M ${cx + dx - 22} ${cy + dy} Q ${cx + dx} ${cy + dy - 12} ${cx + dx + 22} ${cy + dy}`} fill="none" stroke="#fbbf24" strokeWidth="2" />
                                ))}
                                <polygon points={`${cx - 32},${cy - 8} ${cx - 46},${cy + 12} ${cx - 18},${cy + 12}`} fill="#f59e0b" />
                                <polygon points={`${cx + 38},${cy + 12} ${cx + 25},${cy + 28} ${cx + 51},${cy + 28}`} fill="#d97706" />
                              </g>
                            )}

                            {prov.id === 'SACRED' && (
                              <g opacity="0.34">
                                {[[-52, -22], [45, -18], [0, 32]].map(([dx, dy], si) => (
                                  <g key={`sc-${si}`} transform={`translate(${cx + dx}, ${cy + dy})`}>
                                    <line x1="-10" y1="-6" x2="10" y2="-6" stroke="#facc15" strokeWidth="2.2" />
                                    <line x1="-7" y1="-2" x2="7" y2="-2" stroke="#facc15" strokeWidth="1.5" />
                                    <line x1="-5" y1="-6" x2="-5" y2="8" stroke="#facc15" strokeWidth="1.8" />
                                    <line x1="5" y1="-6" x2="5" y2="8" stroke="#facc15" strokeWidth="1.8" />
                                  </g>
                                ))}
                              </g>
                            )}

                            {prov.id === 'FARPLANE' && (
                              <g opacity="0.55">
                                {[[-52, -16], [-18, -28], [26, -24], [58, -10], [-42, 16], [42, 18]].map(([dx, dy], fi) => (
                                  <circle key={`fp-${fi}`} cx={cx + dx} cy={cy + dy} r={fi % 2 === 0 ? 2 : 1.3} fill="#f0abfc" />
                                ))}
                              </g>
                            )}

                            <text
                              x={cx}
                              y={labelY}
                              textAnchor="middle"
                              fill={prov.color}
                              fillOpacity="0.78"
                              fontSize="9.5"
                              fontFamily="monospace"
                              fontWeight="bold"
                              letterSpacing="1.5"
                            >
                              {prov.name.toUpperCase()}
                            </text>
                          </g>
                        );
                      })}

                      {/* Connected Border Gate Highways (All 78 Realms) */}
                      {CONTINENT_HIGHWAYS.map((route, idx) => {
                        const n1 = nodeMap.get(route.from);
                        const n2 = nodeMap.get(route.to);
                        if (!n1 || !n2) return null;
                        const x1 = (n1.xPct / 100) * SVG_W;
                        const y1 = (n1.yPct / 100) * SVG_H;
                        const x2 = (n2.xPct / 100) * SVG_W;
                        const y2 = (n2.yPct / 100) * SVG_H;
                        const isSelectedEdge = route.from === selectedRealmId || route.to === selectedRealmId;
                        const isHoveredEdge = hoveredRealmId && (route.from === hoveredRealmId || route.to === hoveredRealmId);
                        const d = getCurvedPath(x1, y1, x2, y2);

                        return (
                          <g key={`hw-${idx}`}>
                            {(isSelectedEdge || isHoveredEdge) && (
                              <path
                                d={d}
                                fill="none"
                                stroke={route.color}
                                strokeWidth={5}
                                strokeOpacity={0.28}
                                filter="url(#routeGlow)"
                              />
                            )}
                            <path
                              d={d}
                              fill="none"
                              stroke={route.color}
                              strokeWidth={
                                isSelectedEdge || isHoveredEdge
                                  ? 2.4
                                  : route.kind === 'CORE'
                                    ? 1.5
                                    : 0.95
                              }
                              strokeOpacity={
                                isSelectedEdge || isHoveredEdge
                                  ? 0.95
                                  : route.kind === 'CORE'
                                    ? 0.45
                                    : 0.28
                              }
                              strokeDasharray={isSelectedEdge || route.kind === 'CORE' ? '7 4' : '3 4'}
                            >
                              {(isSelectedEdge || isHoveredEdge) && (
                                <animate
                                  attributeName="stroke-dashoffset"
                                  from="22"
                                  to="0"
                                  dur="1.1s"
                                  repeatCount="indefinite"
                                />
                              )}
                            </path>
                          </g>
                        );
                      })}
                    </g>

                    {/* Pass 1: Interactive Realm Nodes (Circles + generous hit target) */}
                    {CONTINENT_MAP_NODES.map(node => {
                      const cx = (node.xPct / 100) * SVG_W;
                      const cy = (node.yPct / 100) * SVG_H;
                      const isCurrent = node.id === currentRealmId;
                      const isSelected = node.id === selectedRealmId;
                      const isNeighbor = connectedTargetIds.has(node.id);
                      const isMatch = matchingContinentIds.has(node.id);
                      const isDefeated = Boolean(player.defeatedRealmBosses?.[node.id]);
                      const isUnlocked = isRealmUnlocked(node.id, playerLevel);

                      const r = node.isCoreRealm
                        ? (isSelected ? 17 : 14)
                        : (isSelected ? 11 : isNeighbor ? 8.5 : 6.8);

                      return (
                        <g
                          key={node.id}
                          data-realm-node="true"
                          style={{ cursor: 'pointer', opacity: isMatch ? (isUnlocked ? 1 : 0.48) : 0.18 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            soundManager.playClick();
                            setSelectedRealmId(node.id);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            handleTravelToRealm(node.id);
                          }}
                          onMouseEnter={() => setHoveredRealmId(node.id)}
                          onMouseLeave={() => setHoveredRealmId(prev => (prev === node.id ? null : prev))}
                        >
                          {/* Transparent hit target so every node is effortlessly clickable */}
                          <circle cx={cx} cy={cy} r={Math.max(14, r + 5)} fill="transparent" />

                          {/* Current Player Location Pulse */}
                          {isCurrent && (
                            <circle cx={cx} cy={cy} r={r + 8} fill="none" stroke="#fbbf24" strokeWidth="2" className="pointer-events-none">
                              <animate attributeName="r" values={`${r + 4};${r + 14};${r + 4}`} dur="2s" repeatCount="indefinite" />
                              <animate attributeName="stroke-opacity" values="0.9;0.1;0.9" dur="2s" repeatCount="indefinite" />
                            </circle>
                          )}

                          {/* Selected or Neighbor Highlight Ring */}
                          {(isSelected || isNeighbor) && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={r + 4}
                              fill="none"
                              stroke={isSelected ? '#fbbf24' : isUnlocked ? node.color : '#f43f5e'}
                              strokeWidth={isSelected ? 2.2 : 1.2}
                              strokeOpacity={isSelected ? 0.95 : 0.7}
                              filter="url(#nodeGlow)"
                              className="pointer-events-none"
                            />
                          )}

                          {/* Node Jewel / Citadel Circle */}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={r}
                            fill={isSelected ? '#1e293b' : '#09111f'}
                            stroke={isSelected ? '#fbbf24' : isUnlocked ? node.color : '#64748b'}
                            strokeWidth={node.isCoreRealm ? 2.4 : 1.6}
                            strokeDasharray={isUnlocked ? undefined : '3 2'}
                            filter={node.isCoreRealm || isSelected ? 'url(#nodeGlow)' : undefined}
                          />
                          <circle
                            cx={cx}
                            cy={cy}
                            r={Math.max(2.5, r - 4)}
                            fill={isUnlocked ? node.color : '#475569'}
                            fillOpacity={isUnlocked ? (node.isCoreRealm ? 0.65 : 0.55) : 0.45}
                          />

                          {/* Boss Defeated Green Pip or Locked Rose Pip */}
                          {isDefeated ? (
                            <circle
                              cx={cx + r * 0.72}
                              cy={cy - r * 0.72}
                              r={3.2}
                              fill="#22c55e"
                              stroke="#052e16"
                              strokeWidth="1"
                            />
                          ) : !isUnlocked ? (
                            <circle
                              cx={cx + r * 0.72}
                              cy={cy - r * 0.72}
                              r={2.8}
                              fill="#f43f5e"
                              stroke="#4c0519"
                              strokeWidth="1"
                            />
                          ) : null}
                        </g>
                      );
                    })}

                    {/* Pass 2: Floating Realm Labels rendered cleanly above all nodes */}
                    <g className="pointer-events-none">
                      {CONTINENT_MAP_NODES.map(node => {
                        const cx = (node.xPct / 100) * SVG_W;
                        const cy = (node.yPct / 100) * SVG_H;
                        const isCurrent = node.id === currentRealmId;
                        const isSelected = node.id === selectedRealmId;
                        const isHovered = node.id === hoveredRealmId;
                        const isNeighbor = connectedTargetIds.has(node.id);
                        const isMatch = matchingContinentIds.has(node.id);
                        const isUnlocked = isRealmUnlocked(node.id, playerLevel);
                        const reqLv = getRealmRequiredLevel(node.id);
                        const r = node.isCoreRealm
                          ? (isSelected ? 17 : 14)
                          : (isSelected ? 11 : isNeighbor ? 8.5 : 6.8);

                        const showLabel =
                          node.isCoreRealm ||
                          isCurrent ||
                          isSelected ||
                          isHovered ||
                          isNeighbor ||
                          zoom >= 2.25 ||
                          (searchQuery.trim().length > 0 && isMatch);

                        if (!showLabel) return null;

                        const shortName = node.name.length > 18 ? `${node.name.slice(0, 17)}…` : node.name;
                        const labelText = `${isCurrent ? '★ ' : !isUnlocked ? '🔒 ' : ''}${shortName} ·${reqLv}`;
                        const boxW = Math.min(146, labelText.length * 5.2 + 16);

                        return (
                          <g
                            key={`lbl-${node.id}`}
                            transform={`translate(${cx}, ${cy - r - 6})`}
                            style={{ opacity: isMatch ? 1 : 0.25 }}
                          >
                            <rect
                              x={-boxW / 2}
                              y={-13}
                              width={boxW}
                              height={14}
                              rx={4}
                              fill={isSelected ? '#fbbf24' : !isUnlocked ? '#1f0b14' : '#020617'}
                              fillOpacity={isSelected ? 0.96 : 0.88}
                              stroke={isSelected ? '#fef08a' : !isUnlocked ? '#f43f5e' : node.color}
                              strokeWidth={0.9}
                              strokeOpacity={0.8}
                            />
                            <text
                              x={0}
                              y={-3.5}
                              textAnchor="middle"
                              fill={isSelected ? '#0f172a' : !isUnlocked ? '#fecdd3' : '#f8fafc'}
                              fontSize={node.isCoreRealm ? '8.2' : '7.4'}
                              fontFamily="monospace"
                              fontWeight="bold"
                            >
                              {labelText}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  </g>

                  {/* HUD Overlay: Compass Rose */}
                  <g transform="translate(36, 40)" className="pointer-events-none">
                    <circle cx="0" cy="0" r="16" fill="#09111f" fillOpacity="0.88" stroke="#fbbf24" strokeOpacity="0.55" />
                    <text x="0" y="-19" textAnchor="middle" fill="#fbbf24" fontSize="9" fontWeight="bold">N</text>
                    <text x="0" y="26" textAnchor="middle" fill="#94a3b8" fontSize="8">S</text>
                    <text x="22" y="3" textAnchor="middle" fill="#94a3b8" fontSize="8">E</text>
                    <text x="-22" y="3" textAnchor="middle" fill="#94a3b8" fontSize="8">W</text>
                    <polygon points="0,-12 3,0 0,3 -3,0" fill="#fbbf24" opacity="0.85" />
                    <polygon points="0,12 3,0 0,-3 -3,0" fill="#64748b" opacity="0.7" />
                  </g>

                  {/* Map Title Banner */}
                  <g className="pointer-events-none">
                    <text x={SVG_W / 2} y="24" textAnchor="middle" fill="#fbbf24" fontSize="13" fontFamily="monospace" fontWeight="bold" letterSpacing="4">
                      CONTINENT OF PENTAVOW
                    </text>
                    <text x={SVG_W / 2} y="38" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
                      {CONTINENT_MAP_NODES.length} Connected Realms • {CONTINENT_HIGHWAYS.length} Gate Highways • Drag to Pan / Scroll to Zoom
                    </text>
                  </g>

                  {/* Scale Bar */}
                  <g transform={`translate(${SVG_W - 125}, 24)`} className="pointer-events-none">
                    <line x1="0" y1="10" x2="96" y2="10" stroke="#94a3b8" strokeWidth="1.2" strokeOpacity="0.65" />
                    <line x1="0" y1="5" x2="0" y2="15" stroke="#94a3b8" strokeWidth="1.2" strokeOpacity="0.65" />
                    <line x1="48" y1="7" x2="48" y2="13" stroke="#94a3b8" strokeWidth="1" strokeOpacity="0.5" />
                    <line x1="96" y1="5" x2="96" y2="15" stroke="#94a3b8" strokeWidth="1.2" strokeOpacity="0.65" />
                    <text x="48" y="4" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
                      1440 km
                    </text>
                  </g>
                </svg>

                {/* Zoom & Reset Controls */}
                <div className="absolute bottom-3 right-3 z-20 flex items-center space-x-1 bg-slate-900/90 border border-slate-700 rounded-xl p-1 shadow-xl">
                  <button
                    onClick={() => setZoom(z => Math.min(2.8, Number((z + 0.3).toFixed(2))))}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-amber-300 transition-colors"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <span className="text-[10px] font-mono text-amber-300 px-1.5 font-bold">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    onClick={() => setZoom(z => Math.max(0.85, Number((z - 0.3).toFixed(2))))}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-amber-300 transition-colors"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    onClick={resetViewport}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-amber-300 transition-colors border-l border-slate-700"
                    title="Reset View"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Hover Quick Preview Pill */}
                {hoveredNode && (
                  <div className="absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-xl bg-slate-950/92 border border-amber-500/50 shadow-xl pointer-events-none flex items-center space-x-2">
                    {getElementIcon(hoveredNode.element)}
                    <div>
                      <div className="text-[11px] font-black text-amber-200 leading-none">
                        {hoveredNode.name}
                      </div>
                      <div className="text-[9px] text-slate-400 font-mono mt-0.5 leading-none">
                        Lv.{hoveredNode.level} • {hoveredNode.isCoreRealm ? 'Core Citadel' : hoveredNode.category} • Double-click to Travel
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Selected Realm Detail Sidebar */}
            <div className="w-full md:w-80 bg-slate-900/95 flex flex-col justify-between p-4 border-t md:border-t-0 md:border-l border-slate-800 overflow-y-auto">
              <div className="space-y-3.5">
                {/* Realm Header */}
                <div className="relative rounded-2xl overflow-hidden border border-slate-700/80 p-3 bg-slate-950">
                  <div
                    className="absolute inset-0 opacity-25 bg-cover bg-center"
                    style={{ backgroundImage: `url('${selectedRealm.battleground}')` }}
                  />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${getElementBgClass(selectedRealm.element)}`}>
                        {selectedRealm.element} • {selectedNode.isCoreRealm ? 'CORE REALM' : selectedNode.category}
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
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 flex items-center justify-between space-x-2">
                    <div className="flex items-center space-x-3">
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
                    {isSelectedBossDefeated && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/40 flex items-center space-x-1 shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Slain</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Connected Highway Gates */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold text-amber-300 uppercase tracking-wider">
                    <span>⛩️ Connected Border Gates ({selectedRealmGates.length})</span>
                    <span className="text-slate-400">Click to Warp</span>
                  </div>

                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {selectedRealmGates.map((gate) => {
                      const targetRealm = getRealmById(gate.targetRealmId);
                      const gateReqLv = getRealmRequiredLevel(gate.targetRealmId);
                      const gateUnlocked = isRealmUnlocked(gate.targetRealmId, playerLevel);
                      return (
                        <div
                          key={gate.id}
                          className={`w-full text-left p-2 rounded-xl border transition-all group flex items-center justify-between gap-2 ${
                            gateUnlocked
                              ? 'border-slate-800 bg-slate-950 hover:border-amber-400 hover:bg-slate-900/90'
                              : 'border-rose-900/50 bg-slate-950/70 opacity-75'
                          }`}
                        >
                          <div
                            onClick={() => handleWarpGate(gate)}
                            className="flex-1 flex flex-col cursor-pointer"
                          >
                            <div className="flex items-center space-x-1.5">
                              <span className={`text-xs font-black ${gateUnlocked ? 'text-amber-300 group-hover:text-amber-200' : 'text-rose-300'}`}>
                                {gateUnlocked ? gate.name : `🔒 ${gate.name}`}
                              </span>
                              <span className="text-[8px] font-bold px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
                                {gate.direction}
                              </span>
                            </div>
                            <span className="text-[9px] text-slate-400">
                              Leads to: <strong className="text-slate-200">{targetRealm.name}</strong>{' '}
                              <span className={gateUnlocked ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                (Req. Lv. {gateReqLv})
                              </span>
                            </span>
                          </div>

                          <div className="flex items-center space-x-1 shrink-0">
                            <button
                              onClick={() => {
                                soundManager.playClick();
                                focusNodeOnMap(gate.targetRealmId, Math.max(zoom, 1.45));
                              }}
                              className="w-6 h-6 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-amber-300 flex items-center justify-center transition-colors"
                              title="Inspect Destination on Map"
                            >
                              <Eye className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleWarpGate(gate)}
                              disabled={!gateUnlocked}
                              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors ${
                                gateUnlocked
                                  ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500 hover:text-slate-950'
                                  : 'bg-rose-950/60 text-rose-400 cursor-not-allowed'
                              }`}
                              title={gateUnlocked ? 'Cross Gate Now' : `Locked until Lv. ${gateReqLv}`}
                            >
                              {gateUnlocked ? <ArrowRight className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                            </button>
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
                ) : !isSelectedUnlocked ? (
                  <button
                    disabled
                    className="w-full py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs font-black cursor-not-allowed flex items-center justify-center space-x-2"
                  >
                    <Lock className="w-4 h-4 text-rose-400" />
                    <span>LOCKED · REQUIRES LV. {selectedRequiredLevel} (YOU: LV. {playerLevel})</span>
                  </button>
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
          /* Realms Index View */
          <div className="flex-1 flex flex-col p-4 overflow-hidden bg-slate-950">
            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-2.5 mb-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={`Search ${ALL_BATTLEGROUNDS.length} connected worlds by name, description, element...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
                {(['ALL', 'PLAINS', 'FOREST', 'WATER', 'MOUNTAIN', 'VOLCANO', 'DESERT', 'SACRED', 'COSMIC', 'FORTRESS'] as const).map((cat) => (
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

            {/* Grid of Connected Index Worlds */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pr-1">
              {filteredBattlegrounds.map((bg) => {
                const isCurrent = bg.id === currentRealmId;
                const bgGates = getGatesForRealm(bg.id);
                const bgUnlocked = isRealmUnlocked(bg.id, playerLevel);
                const bgReqLv = getRealmRequiredLevel(bg.id);
                return (
                  <div
                    key={bg.id}
                    className={`p-3 rounded-2xl border transition-all group flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-amber-950/40 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                        : bgUnlocked
                          ? 'bg-slate-900/90 border-slate-800 hover:border-amber-400/80 hover:bg-slate-850'
                          : 'bg-slate-950/80 border-rose-900/40 opacity-80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${getElementBgClass(bg.element)}`}>
                          {bg.element} • {bg.category}
                        </span>
                        <span className={`text-[10px] font-mono font-bold ${bgUnlocked ? 'text-amber-300' : 'text-rose-400'}`}>
                          {bgUnlocked ? `Lv. ${bgReqLv}` : `🔒 Lv. ${bgReqLv}`}
                        </span>
                      </div>
                      <h4 className="text-xs font-black text-slate-100 group-hover:text-amber-300 transition-colors">
                        {bg.name}
                      </h4>
                      <p className="text-[9px] text-slate-400 line-clamp-2 mt-1">
                        {bg.description}
                      </p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <span className="text-[8px] text-slate-400 font-mono">
                        ⛩️ {bgGates.length} Connected Gates
                      </span>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            soundManager.playClick();
                            focusNodeOnMap(bg.id, 1.75);
                          }}
                          className="text-[9px] font-bold text-cyan-300 hover:text-cyan-200 flex items-center space-x-1"
                        >
                          <Compass className="w-2.5 h-2.5" />
                          <span>Map</span>
                        </button>
                        <button
                          onClick={() => handleTravelToRealm(bg.id)}
                          disabled={!bgUnlocked}
                          className={`text-[9px] font-black flex items-center space-x-1 ${
                            bgUnlocked
                              ? 'text-amber-400 hover:text-amber-300'
                              : 'text-rose-400 cursor-not-allowed'
                          }`}
                        >
                          <span>{isCurrent ? 'Current' : bgUnlocked ? 'Warp' : `Req. Lv.${bgReqLv}`}</span>
                          {bgUnlocked ? <ArrowRight className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                        </button>
                      </div>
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

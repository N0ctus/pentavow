import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useGameStore, gameActions } from '../../state/useGameStore';
import { getRealmById } from '../../data/realms';
import { drawPixelContinentMap, PIXEL_MAP_W, PIXEL_MAP_H } from '../../utils/pixelContinentRenderer';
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
  ChevronUp,
  ChevronDown,
  Swords,
  List,
  Map as MapIcon,
} from 'lucide-react';
import { getElementBgClass } from '../../utils/combatUtils';
import { ElementType } from '../../types/game';
import { usePerformanceProfile } from '../../utils/performanceMode';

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
  const perf = usePerformanceProfile();
  const currentRealmId = store.currentRealmId;
  const player = store.player;

  const [selectedRealmId, setSelectedRealmId] = useState<string>(currentRealmId);
  const [hoveredRealmId, setHoveredRealmId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [provinceFilter, setProvinceFilter] = useState<'ALL' | 'CORE' | ContinentProvinceId>('ALL');
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState<boolean>(false);
  const [atlasViewMode, setAtlasViewMode] = useState<'MAP' | 'LIST'>('MAP');
  const overlayRef = useRef<HTMLDivElement>(null);
  const [isNarrow, setIsNarrow] = useState<boolean>(() => {
    const ss = store.player.settings?.screenSize;
    if (ss === 'COMPACT' || ss === 'STANDARD') return true;
    return typeof window !== 'undefined' ? window.innerWidth < 768 : true;
  });

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;
    const checkWidth = () => {
      const w = el.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 430);
      setIsNarrow(w < 740);
    };
    checkWidth();
    const ro = new ResizeObserver(checkWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Pan & Zoom state for the unified 79-realm Continent Map
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const clampPan = (px: number, py: number, curZoom: number) => {
    const maxPanX = Math.max(24, Math.round(((curZoom - 1) / Math.max(1, curZoom)) * 320 + 24));
    const maxPanY = Math.max(24, Math.round(((curZoom - 1) / Math.max(1, curZoom)) * 230 + 24));
    return {
      x: Math.max(-maxPanX, Math.min(maxPanX, px)),
      y: Math.max(-maxPanY, Math.min(maxPanY, py)),
    };
  };
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const touchStateRef = useRef<{
    mode: 'none' | 'pan' | 'pinch';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    movedDist: number;
    touchedRealmId: string | null;
    pinchDist: number;
    pinchZoom: number;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    movedDist: 0,
    touchedRealmId: null,
    pinchDist: 0,
    pinchZoom: 1,
  });

  const pixelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (pixelCanvasRef.current) {
      drawPixelContinentMap(pixelCanvasRef.current);
    }
  }, []);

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

  const currentRealmObj = useMemo(() => getRealmById(currentRealmId), [currentRealmId]);
  const currentBossTemplate = currentRealmObj ? ENEMY_TEMPLATES[currentRealmObj.bossTemplateId] : null;
  const isCurrentBossDefeated = Boolean(
    player.defeatedRealmBosses?.[currentRealmId] ||
    (store.enemies.find(e => e.isBoss && e.id === `mob-boss-${currentRealmId}`)?.currentHp ?? 1) <= 0
  );

  const bossTemplate = selectedRealm ? ENEMY_TEMPLATES[selectedRealm.bossTemplateId] : null;
  const isSelectedBossDefeated = Boolean(player.defeatedRealmBosses?.[selectedRealm.id]);
  const playerLevel = useMemo(() => getEffectivePlayerLevel(player), [player]);
  const selectedRequiredLevel = getRealmRequiredLevel(selectedRealm.id);
  const isSelectedUnlocked = isRealmUnlocked(selectedRealm.id, playerLevel);
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  const triggerNotice = (msg: string) => {
    soundManager.playClick();
    setLockNotice(msg);
    gameActions.addNotification(msg, 2600);
    setTimeout(() => {
      setLockNotice(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  const triggerBossSealNotice = () => {
    const bossName = currentBossTemplate?.name || 'the Realm Boss';
    triggerNotice(`⚔️ Map Sealed! Defeat ${bossName} in ${currentRealmObj.name} before leaving!`);
  };

  const triggerLockNotice = (realmName: string, reqLv: number) => {
    triggerNotice(`🔒 Reach Lv. ${reqLv} to enter ${realmName} (Your Hunter Lv: ${playerLevel})`);
  };

  const handleTravelToRealm = (realmId: string) => {
    if (realmId === currentRealmId) return;
    if (!isCurrentBossDefeated) {
      triggerBossSealNotice();
      return;
    }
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
    if (!isCurrentBossDefeated) {
      triggerBossSealNotice();
      return;
    }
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
    <div
      ref={overlayRef}
      onScroll={e => {
        if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
      }}
      className={`absolute inset-0 w-full max-w-full overflow-clip z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md animate-fadeIn select-none ${
        isNarrow ? 'p-1.5' : 'p-4'
      }`}
    >
      <div
        onScroll={e => {
          if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
        }}
        className={`w-full max-w-full min-w-0 bg-slate-900 border-2 border-amber-500/70 shadow-2xl overflow-clip flex flex-col ${
          isNarrow
            ? 'rounded-2xl h-[96%] max-h-[96%]'
            : 'max-w-6xl rounded-3xl max-h-[95%]'
        }`}
      >
        {/* Grand Header */}
        <div
          className={`relative min-w-0 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-amber-500/40 flex justify-between gap-2 shrink-0 ${
            isNarrow ? 'flex-col px-2.5 py-2' : 'flex-row items-center px-4 py-3'
          }`}
        >
          <div className={`flex items-center gap-2 min-w-0 ${isNarrow ? 'justify-between' : 'justify-start'}`}>
            <div className="flex items-center space-x-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.5)] shrink-0">
                <Compass className="w-4 h-4 animate-spin-slow" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className={`${isNarrow ? 'text-xs' : 'text-base'} font-black text-amber-300 tracking-wider uppercase font-mono truncate`}>
                    Pentavow Continent Map
                  </h2>
                  <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded-full bg-amber-950/80 text-amber-300 border border-amber-500/40 font-mono">
                    Lv. {playerLevel}
                  </span>
                  {!isCurrentBossDefeated && (
                    <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded-full bg-rose-950/90 text-rose-300 border border-rose-500/50">
                      ⚔️ Slay Map Boss
                    </span>
                  )}
                </div>
                {lockNotice ? (
                  <span className="text-[10px] font-bold text-rose-300 animate-pulse block truncate">
                    {lockNotice}
                  </span>
                ) : (
                  <span className="text-[9.5px] text-slate-400 block truncate">
                    {isCurrentBossDefeated
                      ? 'Tap a realm or switch to List to travel'
                      : `Defeat ${currentBossTemplate?.name || 'Map Boss'} to unseal travel`}
                  </span>
                )}
              </div>
            </div>

            {isNarrow && (
              <button
                onClick={() => {
                  soundManager.playClick();
                  onClose();
                }}
                className="p-1.5 rounded-full bg-slate-800 text-slate-300 hover:text-white transition-colors touch-manipulation shrink-0"
                aria-label="Close Map"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center space-x-1.5 min-w-0">
            {/* Search Box */}
            <div className={`relative min-w-0 ${isNarrow ? 'flex-1' : 'w-52'}`}>
              <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search realm or element..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-2 py-1.5 bg-slate-950/90 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Map vs Scrollable Realm List Toggle */}
            <div className="flex items-center bg-slate-950 border border-slate-700 rounded-xl p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setAtlasViewMode('MAP');
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 touch-manipulation ${
                  atlasViewMode === 'MAP'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <MapIcon className="w-3 h-3" />
                <span>Map</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setAtlasViewMode('LIST');
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 touch-manipulation ${
                  atlasViewMode === 'LIST'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <List className="w-3 h-3" />
                <span>List</span>
              </button>
            </div>

            {!isNarrow && (
              <button
                onClick={() => {
                  soundManager.playClick();
                  onClose();
                }}
                className="flex p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition-colors shrink-0"
                aria-label="Close Map"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Pixel Art Continent Body */}
        <div
          onScroll={e => {
            if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
          }}
          className={`flex-1 flex overflow-clip bg-slate-950 min-h-0 min-w-0 ${isNarrow ? 'flex-col' : 'flex-row'}`}
        >
          {/* Unified Continent Map Area */}
          <div
            onScroll={e => {
              if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
            }}
            className={`flex-1 flex flex-col overflow-clip min-h-0 min-w-0 ${isNarrow ? '' : 'border-r border-slate-800'}`}
          >
            {/* Province Quick-Filter Bar */}
            <div className={`w-full max-w-full min-w-0 px-2.5 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0 ${isNarrow ? 'flex-nowrap' : 'flex-wrap'}`}>
              <button
                onClick={() => {
                  soundManager.playClick();
                  focusProvince('ALL');
                }}
                className={`px-2 py-1 sm:py-0.5 rounded-md text-[10px] font-bold border shrink-0 transition-all touch-manipulation ${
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
                className={`px-2 py-1 sm:py-0.5 rounded-md text-[10px] font-bold border shrink-0 transition-all touch-manipulation ${
                  provinceFilter === 'CORE'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-950 border-slate-700 text-amber-300/80 hover:text-amber-200'
                }`}
              >
                6 Citadels
              </button>
              {CONTINENT_PROVINCES.map(prov => (
                <button
                  key={prov.id}
                  onClick={() => {
                    soundManager.playClick();
                    focusProvince(prov.id);
                  }}
                  className={`px-2 py-1 sm:py-0.5 rounded-md text-[10px] font-bold border shrink-0 transition-all flex items-center space-x-1 touch-manipulation ${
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

            {atlasViewMode === 'LIST' ? (
              <div className="flex-1 min-h-0 overflow-y-auto dark-scrollbar p-2.5 space-y-1.5 bg-[#061325]">
                {CONTINENT_MAP_NODES.filter(n => matchingContinentIds.has(n.id))
                  .sort((a, b) => getRealmRequiredLevel(a.id) - getRealmRequiredLevel(b.id))
                  .map(node => {
                    const isCurrent = node.id === currentRealmId;
                    const isSelected = node.id === selectedRealmId;
                    const isUnlocked = isRealmUnlocked(node.id, playerLevel);
                    const reqLv = getRealmRequiredLevel(node.id);
                    const isDefeated = Boolean(player.defeatedRealmBosses?.[node.id]);
                    const realmObj = getRealmById(node.id);
                    return (
                      <div
                        key={`list-${node.id}`}
                        onClick={() => {
                          soundManager.playClick();
                          setSelectedRealmId(node.id);
                        }}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-all touch-manipulation ${
                          isSelected
                            ? 'bg-amber-950/35 border-amber-400'
                            : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {getElementIcon(node.element, 'w-3.5 h-3.5 shrink-0')}
                            <span className="text-xs font-black text-slate-100 truncate">
                              {node.name}
                            </span>
                            {isCurrent && (
                              <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/50">
                                HERE
                              </span>
                            )}
                            {isDefeated && (
                              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                                Slain
                              </span>
                            )}
                          </div>
                          <p className="text-[9.5px] text-slate-400 truncate mt-0.5">
                            {realmObj.element} • Rec. Lv.{realmObj.recommendedLevel} • Gate Req Lv.{reqLv}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              soundManager.playClick();
                              setAtlasViewMode('MAP');
                              focusNodeOnMap(node.id, 1.75);
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-amber-300 touch-manipulation"
                            title="Show on Map"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isCurrent ? (
                            <span className="px-2 py-1 rounded-lg bg-slate-800 text-emerald-300 text-[9px] font-black">
                              Current
                            </span>
                          ) : !isCurrentBossDefeated ? (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                triggerBossSealNotice();
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-950/70 border border-rose-500/50 text-rose-300 text-[9px] font-black"
                            >
                              Sealed
                            </button>
                          ) : !isUnlocked ? (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                triggerLockNotice(node.name, reqLv);
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-950/70 border border-rose-500/50 text-rose-300 text-[9px] font-black flex items-center gap-0.5"
                            >
                              <Lock className="w-2.5 h-2.5" />
                              <span>Lv.{reqLv}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                handleTravelToRealm(node.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[9.5px] font-black uppercase touch-manipulation"
                            >
                              Travel
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
            /* Interactive Pan/Zoom (Mouse + 1-Finger Touch Pan + 2-Finger Pinch Zoom) */
            <div
              className="relative flex-1 w-full min-w-0 min-h-[220px] sm:min-h-0 overflow-hidden bg-[#061325] flex items-center justify-center cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'none' }}
              onWheel={(e) => {
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.18 : -0.18;
                setZoom(z => {
                  const nextZoom = Math.max(0.9, Math.min(2.8, Number((z + delta).toFixed(2))));
                  setPan(p => clampPan(p.x, p.y, nextZoom));
                  return nextZoom;
                });
              }}
              onMouseDown={(e) => {
                dragRef.current = {
                  active: true,
                  moved: false,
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
                if (Math.hypot(dx, dy) > 6) dragRef.current.moved = true;
                setPan(clampPan(dragRef.current.origX + dx / zoom, dragRef.current.origY + dy / zoom, zoom));
              }}
              onMouseUp={() => {
                dragRef.current.active = false;
              }}
              onMouseLeave={() => {
                dragRef.current.active = false;
              }}
              onTouchStart={(e) => {
                if (e.touches.length === 1) {
                  const nodeEl = (e.target as HTMLElement).closest('[data-realm-node="true"]');
                  touchStateRef.current = {
                    mode: 'pan',
                    startX: e.touches[0].clientX,
                    startY: e.touches[0].clientY,
                    origX: pan.x,
                    origY: pan.y,
                    movedDist: 0,
                    touchedRealmId: nodeEl?.getAttribute('data-realm-id') || null,
                    pinchDist: 0,
                    pinchZoom: zoom,
                  };
                } else if (e.touches.length === 2) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  touchStateRef.current = {
                    mode: 'pinch',
                    startX: 0,
                    startY: 0,
                    origX: pan.x,
                    origY: pan.y,
                    movedDist: 99,
                    touchedRealmId: null,
                    pinchDist: Math.hypot(dx, dy) || 1,
                    pinchZoom: zoom,
                  };
                }
              }}
              onTouchMove={(e) => {
                const st = touchStateRef.current;
                if (st.mode === 'pan' && e.touches.length === 1) {
                  const dx = e.touches[0].clientX - st.startX;
                  const dy = e.touches[0].clientY - st.startY;
                  st.movedDist = Math.max(st.movedDist, Math.hypot(dx, dy));
                  setPan(clampPan(st.origX + dx / zoom, st.origY + dy / zoom, zoom));
                } else if (st.mode === 'pinch' && e.touches.length === 2) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  const curDist = Math.hypot(dx, dy) || st.pinchDist;
                  const ratio = curDist / Math.max(1, st.pinchDist);
                  const nextZoom = Math.max(0.9, Math.min(2.8, Number((st.pinchZoom * ratio).toFixed(2))));
                  setZoom(nextZoom);
                  setPan(p => clampPan(p.x, p.y, nextZoom));
                }
              }}
              onTouchEnd={() => {
                const st = touchStateRef.current;
                if (st.mode === 'pan' && st.movedDist <= 10 && st.touchedRealmId) {
                  soundManager.playClick();
                  setSelectedRealmId(st.touchedRealmId);
                }
                touchStateRef.current.mode = 'none';
              }}
            >
                {/* Synchronized Pan & Zoom World Layer (250x180 Pixel Art Canvas + 1000x720 Interactive Vector Overlay) */}
                <div
                  className="relative w-full max-w-full max-h-full aspect-[250/180]"
                  style={{
                    transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
                    transformOrigin: 'center center',
                  }}
                >
                  <canvas
                    ref={pixelCanvasRef}
                    width={PIXEL_MAP_W}
                    height={PIXEL_MAP_H}
                    className="w-full h-full block pointer-events-none select-none"
                    style={{ imageRendering: 'pixelated' }}
                  />

                  <svg
                    viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                    className="absolute inset-0 w-full h-full select-none"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <filter id="nodeGlow" x="-60%" y="-60%" width="220%" height="220%">
                        <feGaussianBlur stdDeviation="3" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    {/* Province Borders & Labels */}
                    <g className="pointer-events-none">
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
                            {isProvActive && (
                              <ellipse
                                cx={cx}
                                cy={cy}
                                rx={rx}
                                ry={ry}
                                fill="none"
                                stroke={prov.color}
                                strokeWidth={2.5}
                                strokeDasharray="6 4"
                                strokeOpacity={0.9}
                              />
                            )}
                            <rect
                              x={cx - (prov.name.length * 6.5 + 14) / 2}
                              y={labelY - 10}
                              width={prov.name.length * 6.5 + 14}
                              height={13}
                              fill="#020617"
                              fillOpacity={0.78}
                              stroke={prov.color}
                              strokeWidth={1}
                              strokeOpacity={0.55}
                            />
                            <text
                              x={cx}
                              y={labelY}
                              textAnchor="middle"
                              fill={prov.color}
                              fontSize="9"
                              fontFamily="monospace"
                              fontWeight="bold"
                              letterSpacing="1.4"
                            >
                              {prov.name.toUpperCase()}
                            </text>
                          </g>
                        );
                      })}

                      {/* Connected Border Gate Highways (Criss-Cross Pixel Paths & Active Glow) */}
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
                            <path
                              d={d}
                              fill="none"
                              stroke={route.color}
                              strokeWidth={
                                isSelectedEdge || isHoveredEdge
                                  ? 2.8
                                  : route.kind === 'CORE'
                                    ? 1.6
                                    : 0.9
                              }
                              strokeOpacity={
                                isSelectedEdge || isHoveredEdge
                                  ? 0.95
                                  : route.kind === 'CORE'
                                    ? 0.5
                                    : 0.28
                              }
                              strokeDasharray={isSelectedEdge || route.kind === 'CORE' ? '6 4' : '3 5'}
                            >
                              {(isSelectedEdge || isHoveredEdge) && (
                                <animate
                                  attributeName="stroke-dashoffset"
                                  from="20"
                                  to="0"
                                  dur="1s"
                                  repeatCount="indefinite"
                                />
                              )}
                            </path>
                          </g>
                        );
                      })}
                    </g>

                    {/* Pass 1: 16-bit Pixel-Framed Realm Node Medallions */}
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
                        ? (isSelected ? 16 : 13)
                        : (isSelected ? 11 : isNeighbor ? 8.5 : 6.5);

                      return (
                        <g
                          key={node.id}
                          data-realm-node="true"
                          data-realm-id={node.id}
                          style={{ cursor: 'pointer', opacity: isMatch ? (isUnlocked ? 1 : 0.56) : 0.2 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (dragRef.current.moved) return;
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
                          {/* Generous click & touch hitbox */}
                          <rect x={cx - Math.max(18, r + 8)} y={cy - Math.max(18, r + 8)} width={Math.max(36, (r + 8) * 2)} height={Math.max(36, (r + 8) * 2)} fill="transparent" />

                          {/* Current Player Location Pixel Beacon Frame */}
                          {isCurrent && (
                            <rect
                              x={cx - (r + 7)}
                              y={cy - (r + 7)}
                              width={(r + 7) * 2}
                              height={(r + 7) * 2}
                              fill="none"
                              stroke="#fbbf24"
                              strokeWidth="2.5"
                              className="pointer-events-none"
                            >
                              <animate attributeName="stroke-opacity" values="0.95;0.2;0.95" dur="1.4s" repeatCount="indefinite" />
                            </rect>
                          )}

                          {/* Selected or Neighbor Pixel Selection Bracket */}
                          {(isSelected || isNeighbor) && (
                            <rect
                              x={cx - (r + 4)}
                              y={cy - (r + 4)}
                              width={(r + 4) * 2}
                              height={(r + 4) * 2}
                              fill="none"
                              stroke={isSelected ? '#fbbf24' : isUnlocked ? node.color : '#f43f5e'}
                              strokeWidth={isSelected ? 2.4 : 1.4}
                              strokeOpacity={0.92}
                              filter={perf.ecoActive ? undefined : 'url(#nodeGlow)'}
                              className="pointer-events-none"
                            />
                          )}

                          {/* 16-bit Pixel Tile Node Frame */}
                          <rect
                            x={cx - r}
                            y={cy - r}
                            width={r * 2}
                            height={r * 2}
                            fill={isSelected ? '#1e293b' : '#09111f'}
                            stroke={isSelected ? '#fbbf24' : isUnlocked ? node.color : '#64748b'}
                            strokeWidth={node.isCoreRealm ? 2.6 : 1.8}
                            strokeDasharray={isUnlocked ? undefined : '4 2'}
                          />
                          <rect
                            x={cx - Math.max(2.5, r - 4)}
                            y={cy - Math.max(2.5, r - 4)}
                            width={Math.max(5, (r - 4) * 2)}
                            height={Math.max(5, (r - 4) * 2)}
                            fill={isUnlocked ? node.color : '#475569'}
                            fillOpacity={isUnlocked ? 0.78 : 0.45}
                          />

                          {/* Boss Defeated Green Pip or Locked Rose Pip */}
                          {isDefeated ? (
                            <rect
                              x={cx + r - 3}
                              y={cy - r - 3}
                              width={6}
                              height={6}
                              fill="#22c55e"
                              stroke="#052e16"
                              strokeWidth="1.2"
                            />
                          ) : !isUnlocked ? (
                            <rect
                              x={cx + r - 2.5}
                              y={cy - r - 2.5}
                              width={5.5}
                              height={5.5}
                              fill="#f43f5e"
                              stroke="#4c0519"
                              strokeWidth="1.2"
                            />
                          ) : null}
                        </g>
                      );
                    })}

                    {/* Pass 2: Floating Pixel Nameplates */}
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
                          ? (isSelected ? 16 : 13)
                          : (isSelected ? 11 : isNeighbor ? 8.5 : 6.5);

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
                        const boxW = Math.min(148, labelText.length * 5.2 + 16);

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
                              fill={isSelected ? '#fbbf24' : !isUnlocked ? '#1f0b14' : '#020617'}
                              fillOpacity={isSelected ? 0.96 : 0.92}
                              stroke={isSelected ? '#fef08a' : !isUnlocked ? '#f43f5e' : node.color}
                              strokeWidth={1.1}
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
                  </svg>
                </div>

                {/* Fixed Pixel HUD Overlays (Compass Rose, Title, Scale Bar) */}
                <div className="absolute top-2 left-2 sm:top-2.5 sm:left-3 z-20 pointer-events-none flex items-center space-x-1.5 sm:space-x-2 bg-slate-950/85 border border-amber-500/60 px-2 py-1 shadow-lg">
                  <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                  <div className="font-mono leading-none">
                    <div className="text-[9px] sm:text-[10px] font-black text-amber-300 tracking-wider uppercase">
                      CONTINENT OF PENTAVOW
                    </div>
                    <div className="text-[8px] sm:text-[8.5px] text-slate-400 mt-0.5 hidden sm:block">
                      {CONTINENT_MAP_NODES.length} Realms • {CONTINENT_HIGHWAYS.length} Gate Trails • Drag / Pinch / Scroll
                    </div>
                  </div>
                </div>

                <div className="hidden sm:flex absolute top-2.5 right-3 z-20 pointer-events-none bg-slate-950/85 border border-slate-700 px-2 py-1 font-mono text-[8.5px] text-slate-300 flex-col items-center">
                  <span>1440 km</span>
                  <div className="w-16 h-1.5 border-x border-b border-amber-400/70 mt-0.5 flex">
                    <div className="w-1/2 bg-amber-400/70" />
                    <div className="w-1/2 bg-slate-700" />
                  </div>
                </div>

                {/* Zoom & Reset Controls */}
                <div className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3 z-20 flex items-center space-x-1 bg-slate-900/90 border border-slate-700 rounded-xl p-1 shadow-xl">
                  <button
                    onClick={() => setZoom(z => Math.min(2.8, Number((z + 0.3).toFixed(2))))}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-amber-300 transition-colors touch-manipulation"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <span className="text-[10px] font-mono text-amber-300 px-1 font-bold">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    onClick={() => setZoom(z => Math.max(0.85, Number((z - 0.3).toFixed(2))))}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-amber-300 transition-colors touch-manipulation"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    onClick={resetViewport}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-amber-300 transition-colors border-l border-slate-700 touch-manipulation"
                    title="Reset View"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Hover Quick Preview Pill */}
                {hoveredNode && (
                  <div className="hidden sm:flex absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-xl bg-slate-950/92 border border-amber-500/50 shadow-xl pointer-events-none items-center space-x-2">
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
            )}
          </div>

            {/* Mobile Collapsible Selected Realm Action Strip (shown in narrow / Compact phone view) */}
            {isNarrow && (
              <div className="bg-slate-900/98 border-t border-slate-800 px-3 py-2 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setMobileDetailsOpen(o => !o);
                }}
                className="flex items-center space-x-2 min-w-0 text-left flex-1 touch-manipulation"
              >
                <div className="p-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 shrink-0">
                  {mobileDetailsOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5">
                    {getElementIcon(selectedRealm.element, 'w-3 h-3 shrink-0')}
                    <span className="text-[9px] font-bold uppercase text-amber-400 shrink-0">
                      {selectedRealmId === currentRealmId ? 'Now:' : 'Target:'}
                    </span>
                    <span className="text-xs font-black text-slate-100 truncate">{selectedRealm.name}</span>
                  </div>
                  <div className="text-[9px] text-slate-400 font-mono truncate">
                    Rec. Lv.{selectedRealm.recommendedLevel} • {isSelectedBossDefeated ? 'Boss Slain ✓' : 'Boss Alive'} • Tap for Gates
                  </div>
                </div>
              </button>

              {selectedRealmId === currentRealmId ? (
                <span className="px-2.5 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-300 text-[10px] font-black shrink-0">
                  HERE
                </span>
              ) : !isCurrentBossDefeated ? (
                <button
                  type="button"
                  onClick={triggerBossSealNotice}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-300 text-[10px] font-black shrink-0 flex items-center space-x-1 touch-manipulation"
                >
                  <Swords className="w-3 h-3" />
                  <span>Slay Boss</span>
                </button>
              ) : !isSelectedUnlocked ? (
                <button
                  type="button"
                  onClick={() => triggerLockNotice(selectedRealm.name, selectedRequiredLevel)}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-300 text-[10px] font-black shrink-0 flex items-center space-x-1 touch-manipulation"
                >
                  <Lock className="w-3 h-3" />
                  <span>Lv.{selectedRequiredLevel}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleTravelToRealm(selectedRealmId)}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-[10px] font-black shrink-0 flex items-center space-x-1 shadow-lg touch-manipulation"
                >
                  <Navigation className="w-3 h-3" />
                  <span>TRAVEL</span>
                </button>
              )}
            </div>
            )}

            {/* Selected Realm Detail Sidebar (Always open on Desktop; collapsible sheet on Mobile) */}
            <div
              className={`${
                isNarrow
                  ? mobileDetailsOpen
                    ? 'flex max-h-[42%] w-full border-t p-3'
                    : 'hidden'
                  : 'flex w-80 border-l p-4'
              } bg-slate-900/95 flex-col justify-between border-slate-800 overflow-y-auto dark-scrollbar shrink-0`}
            >
              <div className="space-y-3">
                {/* Active Realm Exit Seal Banner */}
                {!isCurrentBossDefeated && (
                  <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-2.5 py-2 flex items-start space-x-2">
                    <Swords className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div className="text-[10px] text-rose-200 leading-snug">
                      <span className="font-black block">Map Sealed Until Boss Slain</span>
                      Defeat <strong className="text-amber-300">{currentBossTemplate?.name || 'the Realm Boss'}</strong> in {currentRealmObj.name} to unseal portals and gates.
                    </div>
                  </div>
                )}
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
                      <div className="w-14 h-14 rounded-lg bg-slate-900 border border-amber-500/40 flex items-center justify-center shrink-0 overflow-hidden">
                        <SpriteRenderer
                          spriteType={bossTemplate.spriteType}
                          element={bossTemplate.element}
                          scale={0.34}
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

                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 dark-scrollbar">
                    {selectedRealmGates.map((gate) => {
                      const targetRealm = getRealmById(gate.targetRealmId);
                      const gateReqLv = getRealmRequiredLevel(gate.targetRealmId);
                      const gateUnlocked = isRealmUnlocked(gate.targetRealmId, playerLevel);
                      const canCrossGate = isCurrentBossDefeated && gateUnlocked;
                      return (
                        <div
                          key={gate.id}
                          className={`w-full text-left p-2 rounded-xl border transition-all group flex items-center justify-between gap-2 ${
                            canCrossGate
                              ? 'border-slate-800 bg-slate-950 hover:border-amber-400 hover:bg-slate-900/90'
                              : 'border-rose-900/50 bg-slate-950/70 opacity-75'
                          }`}
                        >
                          <div
                            onClick={() => handleWarpGate(gate)}
                            className="flex-1 flex flex-col cursor-pointer"
                          >
                            <div className="flex items-center space-x-1.5">
                              <span className={`text-xs font-black ${canCrossGate ? 'text-amber-300 group-hover:text-amber-200' : 'text-rose-300'}`}>
                                {canCrossGate ? gate.name : `🔒 ${gate.name}`}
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
                              className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-amber-300 flex items-center justify-center transition-colors touch-manipulation"
                              title="Inspect Destination on Map"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleWarpGate(gate)}
                              disabled={!canCrossGate}
                              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors touch-manipulation ${
                                canCrossGate
                                  ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500 hover:text-slate-950'
                                  : 'bg-rose-950/60 text-rose-400 cursor-not-allowed'
                              }`}
                              title={
                                !isCurrentBossDefeated
                                  ? `Defeat ${currentBossTemplate?.name || 'Map Boss'} first`
                                  : gateUnlocked
                                    ? 'Cross Gate Now'
                                    : `Locked until Lv. ${gateReqLv}`
                              }
                            >
                              {canCrossGate ? <ArrowRight className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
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
                ) : !isCurrentBossDefeated ? (
                  <button
                    onClick={triggerBossSealNotice}
                    className="w-full py-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-200 text-xs font-black flex items-center justify-center space-x-2 hover:bg-rose-900/70 transition-colors"
                  >
                    <Swords className="w-4 h-4 text-rose-400" />
                    <span>DEFEAT {(currentBossTemplate?.name || 'MAP BOSS').toUpperCase()} FIRST</span>
                  </button>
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
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { GeneratedBigMap } from '../../data/bigMaps';
import {
  AutotiledCell,
  computeAutotileGrid,
  loadImageCached,
  loadPmdManifest,
  MAP_TILE_SIZE,
  pickGroundRow,
  pickWallRow,
  PmdTilesetMeta,
  TILE_BRIDGE,
  TILE_COURTYARD,
  TILE_ROAD,
  TILE_WALL,
  TILE_WATER,
} from '../../utils/pmdTileEngine';

interface PmdTilemapCanvasProps {
  bigMap: GeneratedBigMap;
  onTilesetColors?: (colors: { wall: string; ground: string; water: string }) => void;
}

function parseHexColor(hex?: string): { r: number; g: number; b: number } {
  if (!hex || !hex.startsWith('#')) return { r: 74, g: 52, b: 26 };
  const h = hex.slice(1);
  if (h.length === 3) {
    return {
      r: parseInt(h[0] + h[0], 16) || 74,
      g: parseInt(h[1] + h[1], 16) || 52,
      b: parseInt(h[2] + h[2], 16) || 26,
    };
  }
  return {
    r: parseInt(h.slice(0, 2), 16) || 74,
    g: parseInt(h.slice(2, 4), 16) || 52,
    b: parseInt(h.slice(4, 6), 16) || 26,
  };
}

function getShorePalette(ts?: PmdTilesetMeta | null) {
  const g = parseHexColor(ts?.colors?.ground);
  const w = parseHexColor(ts?.colors?.water);

  const isMagma = ts?.category === 'magma' || ts?.colors?.water?.startsWith('#ce') || ts?.colors?.water?.startsWith('#f7');
  const isPoison = ts?.category === 'poison' || ts?.colors?.water?.startsWith('#5a');

  return {
    bankShadow: `rgba(${Math.round(g.r * 0.35)}, ${Math.round(g.g * 0.35)}, ${Math.round(g.b * 0.35)}, 0.88)`,
    bankLip: `rgba(${Math.round(g.r * 0.65)}, ${Math.round(g.g * 0.65)}, ${Math.round(g.b * 0.65)}, 0.72)`,
    waterShadow: `rgba(${Math.round(w.r * 0.35)}, ${Math.round(w.g * 0.35)}, ${Math.round(w.b * 0.35)}, 0.50)`,
    foamColor: (alpha: number) => {
      if (isMagma) return `rgba(255, 235, 170, ${alpha})`;
      if (isPoison) return `rgba(250, 190, 255, ${alpha})`;
      return `rgba(224, 248, 255, ${alpha})`;
    },
    rippleColor: (alpha: number) => {
      if (isMagma) return `rgba(255, 245, 190, ${alpha})`;
      if (isPoison) return `rgba(255, 210, 255, ${alpha})`;
      return `rgba(224, 248, 255, ${alpha})`;
    }
  };
}

/**
 * Renders an authentic 16-bit JRPG animated shoreline bank border & wave crest.
 * Replaces sharp horizontal/vertical cuts between land and water with organic earthen banks,
 * water depth dropoffs, and lapping wave foam that oscillates rhythmically with the water frame.
 */
function drawShorelineBorder(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  shoreMask: number,
  wf: number,
  x: number,
  y: number,
  T: number,
  ts?: PmdTilesetMeta | null
) {
  if (!shoreMask) return;

  const pal = getShorePalette(ts);

  const hasN = (shoreMask & (1 << 1)) !== 0; // Land is North
  const hasS = (shoreMask & (1 << 6)) !== 0; // Land is South
  const hasW = (shoreMask & (1 << 3)) !== 0; // Land is West
  const hasE = (shoreMask & (1 << 4)) !== 0; // Land is East
  const hasNW = (shoreMask & (1 << 0)) !== 0;
  const hasNE = (shoreMask & (1 << 2)) !== 0;
  const hasSW = (shoreMask & (1 << 5)) !== 0;
  const hasSE = (shoreMask & (1 << 7)) !== 0;

  const wave = Math.sin(wf * 0.52 + x * 0.42 + y * 0.38) * 0.5 + 0.5;
  const pulse = wave > 0.5 ? 1 : 0;

  // 1. NORTH SHORELINE (Land directly above water)
  // Scalloped sinusoidal bank curves matching authentic JRPG water borders
  if (hasN) {
    for (let px = 0; px < T; px++) {
      const curve = Math.round(Math.sin((px / (T - 1)) * Math.PI) * 3);
      const curY = dy + curve;

      // Dark earthen/rock embankment shadow
      ctx.fillStyle = pal.bankShadow;
      ctx.fillRect(dx + px, curY, 1, 2);

      // Bank soil transition lip
      ctx.fillStyle = pal.bankLip;
      ctx.fillRect(dx + px, curY + 2, 1, 1);

      // Scalloped animated wave foam crest
      ctx.fillStyle = pal.foamColor(0.75 + wave * 0.22);
      ctx.fillRect(dx + px, curY + 3, 1, 1 + pulse);

      // Deep aqua/magma shoreline shadow
      ctx.fillStyle = pal.waterShadow;
      ctx.fillRect(dx + px, curY + 4 + pulse, 1, 1);
    }

    // Floating water ripple dashes (as seen in user reference)
    const ripAlpha = 0.55 + wave * 0.35;
    ctx.fillStyle = pal.rippleColor(ripAlpha);
    ctx.fillRect(dx + 3, dy + 8 + (pulse ? 1 : 0), 5, 1);
    ctx.fillRect(dx + 13, dy + 12 - (pulse ? 1 : 0), 6, 1);
  }

  // 2. SOUTH SHORELINE (Land directly below water)
  if (hasS) {
    for (let px = 0; px < T; px++) {
      const curve = Math.round(Math.sin((px / (T - 1)) * Math.PI) * 3);
      const curY = dy + T - curve;

      // Deep water shoreline shadow
      ctx.fillStyle = pal.waterShadow;
      ctx.fillRect(dx + px, curY - 5 - pulse, 1, 1);

      // Animated wave foam crest
      ctx.fillStyle = pal.foamColor(0.72 + wave * 0.22);
      ctx.fillRect(dx + px, curY - 4 - pulse, 1, 1 + pulse);

      // Lower bank lip
      ctx.fillStyle = pal.bankLip;
      ctx.fillRect(dx + px, curY - 2, 1, 2);
    }

    // Floating water ripple dashes
    const ripAlpha = 0.55 + wave * 0.35;
    ctx.fillStyle = pal.rippleColor(ripAlpha);
    ctx.fillRect(dx + 4, dy + T - 12 + (pulse ? 1 : 0), 5, 1);
    ctx.fillRect(dx + 14, dy + T - 8 - (pulse ? 1 : 0), 6, 1);
  }

  // 3. WEST SHORELINE (Land directly to the left)
  if (hasW) {
    for (let py = 0; py < T; py++) {
      const curve = Math.round(Math.sin((py / (T - 1)) * Math.PI) * 3);
      const curX = dx + curve;

      // Embankment shadow
      ctx.fillStyle = pal.bankShadow;
      ctx.fillRect(curX, dy + py, 2, 1);

      // Bank soil lip
      ctx.fillStyle = pal.bankLip;
      ctx.fillRect(curX + 2, dy + py, 1, 1);

      // Wave foam crest
      ctx.fillStyle = pal.foamColor(0.74 + wave * 0.22);
      ctx.fillRect(curX + 3, dy + py, 1 + pulse, 1);

      // Depth shadow
      ctx.fillStyle = pal.waterShadow;
      ctx.fillRect(curX + 4 + pulse, dy + py, 1, 1);
    }

    // Floating water ripple dash
    ctx.fillStyle = pal.rippleColor(0.50 + wave * 0.30);
    ctx.fillRect(dx + 9 + (pulse ? 1 : 0), dy + 7, 1, 5);
    ctx.fillRect(dx + 13 - (pulse ? 1 : 0), dy + 14, 1, 5);
  }

  // 4. EAST SHORELINE (Land directly to the right)
  if (hasE) {
    for (let py = 0; py < T; py++) {
      const curve = Math.round(Math.sin((py / (T - 1)) * Math.PI) * 3);
      const curX = dx + T - curve;

      // Depth shadow
      ctx.fillStyle = pal.waterShadow;
      ctx.fillRect(curX - 5 - pulse, dy + py, 1, 1);

      // Wave foam crest
      ctx.fillStyle = pal.foamColor(0.74 + wave * 0.22);
      ctx.fillRect(curX - 4 - pulse, dy + py, 1 + pulse, 1);

      // Bank lip
      ctx.fillStyle = pal.bankLip;
      ctx.fillRect(curX - 2, dy + py, 1, 1);

      // Embankment shadow
      ctx.fillStyle = pal.bankShadow;
      ctx.fillRect(curX - 1, dy + py, 1, 1);
    }

    // Floating water ripple dash
    ctx.fillStyle = pal.rippleColor(0.50 + wave * 0.30);
    ctx.fillRect(dx + T - 10 - (pulse ? 1 : 0), dy + 6, 1, 5);
    ctx.fillRect(dx + T - 14 + (pulse ? 1 : 0), dy + 15, 1, 5);
  }

  // 5. DIAGONAL CORNERS
  if (!hasN && !hasW && hasNW) {
    ctx.fillStyle = pal.foamColor(0.70 + wave * 0.25);
    ctx.fillRect(dx, dy, 4, 4);
    ctx.fillStyle = pal.bankShadow;
    ctx.fillRect(dx, dy, 2, 2);
  }
  if (!hasN && !hasE && hasNE) {
    ctx.fillStyle = pal.foamColor(0.70 + wave * 0.25);
    ctx.fillRect(dx + T - 4, dy, 4, 4);
    ctx.fillStyle = pal.bankShadow;
    ctx.fillRect(dx + T - 2, dy, 2, 2);
  }
  if (!hasS && !hasW && hasSW) {
    ctx.fillStyle = pal.foamColor(0.70 + wave * 0.25);
    ctx.fillRect(dx, dy + T - 4, 4, 4);
    ctx.fillStyle = pal.bankShadow;
    ctx.fillRect(dx, dy + T - 2, 2, 2);
  }
  if (!hasS && !hasE && hasSE) {
    ctx.fillStyle = pal.foamColor(0.70 + wave * 0.25);
    ctx.fillRect(dx + T - 4, dy + T - 4, 4, 4);
    ctx.fillStyle = pal.bankShadow;
    ctx.fillRect(dx + T - 2, dy + T - 2, 2, 2);
  }
}

function drawLandShoreFringe(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  shoreMask: number,
  T: number,
  ts?: PmdTilesetMeta | null
) {
  if (!shoreMask) return;
  const pal = getShorePalette(ts);

  // If water is below (South is water): draw scalloped land edge matching water wave curve
  if ((shoreMask & (1 << 6)) !== 0) {
    for (let px = 0; px < T; px++) {
      const curve = Math.round(Math.sin((px / (T - 1)) * Math.PI) * 2);
      ctx.fillStyle = pal.bankShadow;
      ctx.fillRect(dx + px, dy + T - 1 - curve, 1, 1 + curve);
    }
  }
  // If water is above (North is water):
  if ((shoreMask & (1 << 1)) !== 0) {
    for (let px = 0; px < T; px++) {
      const curve = Math.round(Math.sin((px / (T - 1)) * Math.PI) * 2);
      ctx.fillStyle = pal.bankShadow;
      ctx.fillRect(dx + px, dy, 1, 1 + curve);
    }
  }
  // If water is to the right (East is water):
  if ((shoreMask & (1 << 4)) !== 0) {
    for (let py = 0; py < T; py++) {
      const curve = Math.round(Math.sin((py / (T - 1)) * Math.PI) * 2);
      ctx.fillStyle = pal.bankShadow;
      ctx.fillRect(dx + T - 1 - curve, dy + py, 1 + curve, 1);
    }
  }
  // If water is to the left (West is water):
  if ((shoreMask & (1 << 3)) !== 0) {
    for (let py = 0; py < T; py++) {
      const curve = Math.round(Math.sin((py / (T - 1)) * Math.PI) * 2);
      ctx.fillStyle = pal.bankShadow;
      ctx.fillRect(dx, dy + py, 1 + curve, 1);
    }
  }
}

export const PmdTilemapCanvas: React.FC<PmdTilemapCanvasProps> = ({ bigMap, onTilesetColors }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [readyVersion, setReadyVersion] = useState(0);

  const stateRef = useRef<{
    atlasImg: HTMLImageElement | null;
    tileset: PmdTilesetMeta | null;
    autoCells: AutotiledCell[];
    animatedCoords: Array<{ x: number; y: number; cell: AutotiledCell; isBridge: boolean }>;
  }>({
    atlasImg: null,
    tileset: null,
    autoCells: [],
    animatedCoords: [],
  });

  // Load manifest, native Tiles/ atlas, and pre-compute 47-tile autotile grid
  useEffect(() => {
    let cancelled = false;

    async function init() {
      const manifest = await loadPmdManifest();
      const ts = manifest.tilesets[bigMap.tilesetId] || Object.values(manifest.tilesets)[0];
      if (!ts || cancelled) return;

      onTilesetColors?.(ts.colors);

      const atlasImg = await loadImageCached(ts.atlasUrl);
      if (cancelled) return;

      const autoCells = computeAutotileGrid(
        bigMap.grid,
        bigMap.cols,
        bigMap.rows,
        manifest.lookup256,
        bigMap.seed
      );

      const animatedCoords: Array<{ x: number; y: number; cell: AutotiledCell; isBridge: boolean }> = [];
      for (let y = 0; y < bigMap.rows; y++) {
        for (let x = 0; x < bigMap.cols; x++) {
          const t = bigMap.grid[y * bigMap.cols + x];
          if (t === TILE_WATER || t === TILE_BRIDGE) {
            animatedCoords.push({
              x,
              y,
              cell: autoCells[y * bigMap.cols + x],
              isBridge: t === TILE_BRIDGE,
            });
          }
        }
      }

      stateRef.current = {
        atlasImg,
        tileset: ts,
        autoCells,
        animatedCoords,
      };

      // Draw full initial static pass using ONLY this map's native Tiles/ atlas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          const T = MAP_TILE_SIZE;

          for (let y = 0; y < bigMap.rows; y++) {
            for (let x = 0; x < bigMap.cols; x++) {
              const idx = y * bigMap.cols + x;
              const t = bigMap.grid[idx];
              const cell = autoCells[idx];
              const dx = x * T;
              const dy = y * T;

              if (t === TILE_WALL) {
                const row = pickWallRow(cell, ts);
                ctx.drawImage(atlasImg, cell.wallIdx * T, row * T, T, T, dx, dy, T, T);
              } else {
                // Ground layer always drawn underneath (PMD Ground + Water rule)
                const grow = pickGroundRow(cell, ts);
                ctx.drawImage(atlasImg, cell.groundIdx * T, grow * T, T, T, dx, dy, T, T);

                if (t === TILE_WATER || t === TILE_BRIDGE) {
                  // Draw initial water frame 0 so water borders never blink before animation loop
                  ctx.drawImage(atlasImg, cell.waterIdx * T, 6 * T, T, T, dx, dy, T, T);
                  if (cell.shoreMask && t !== TILE_BRIDGE) {
                    drawShorelineBorder(ctx, dx, dy, cell.shoreMask, 0, x, y, T, ts);
                  }
                  if (t === TILE_BRIDGE) {
                    const bRow =
                      cell.roadIdx === 4 && ts.groundAlt1Indices?.includes(4) && cell.altRoll < 200 ? 4 : 3;
                    ctx.drawImage(atlasImg, cell.roadIdx * T, bRow * T, T, T, dx, dy, T, T);
                  }
                } else if (t === TILE_ROAD || t === TILE_COURTYARD) {
                  // Boss Route & Sanctuary floor uses this map's own native Tiles/ Ground & Alt patterns autotiled by roadIdx
                  let rRow = 3;
                  const alt1 = ts.groundAlt1Indices?.includes(cell.roadIdx);
                  const alt2 = ts.groundAlt2Indices?.includes(cell.roadIdx);
                  if (t === TILE_COURTYARD) {
                    if (cell.altRoll < 260 && alt1) rRow = 4;
                    else if (cell.altRoll >= 260 && cell.altRoll < 420 && alt2) rRow = 5;
                  } else if (cell.altRoll < 140 && alt1) {
                    rRow = 4;
                  }
                  ctx.drawImage(atlasImg, cell.roadIdx * T, rRow * T, T, T, dx, dy, T, T);
                } else if (cell.shoreMask) {
                  // Subtle earthen/grass fringe on land tiles bordering water
                  drawLandShoreFringe(ctx, dx, dy, cell.shoreMask, T, ts);
                }
              }
            }
          }
        }
      }

      setReadyVersion(v => v + 1);
    }

    init().catch(err => console.error('PmdTilemapCanvas init failed:', err));
    return () => {
      cancelled = true;
    };
  }, [bigMap]);

  // Dual-speed palette cycling loop for animated Water / Lava / Sparkles + Native Ground Causeways
  useEffect(() => {
    const s = stateRef.current;
    if (!s.atlasImg || !s.tileset) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const ts = s.tileset;
    const T = MAP_TILE_SIZE;
    const startTime = performance.now();
    let lastWaterFrame = -1;
    let lastSparkleFrame = -1;
    let rafId = 0;

    const drawAnimatedCells = (wf: number, sf: number) => {
      const waterRow = 6 + wf;
      const sparkleRow = 6 + ts.waterFrames + sf;
      const hasSparkle = ts.sparkleFrames > 0;

      for (let i = 0; i < s.animatedCoords.length; i++) {
        const { x, y, cell, isBridge } = s.animatedCoords[i];
        const dx = x * T;
        const dy = y * T;

        // 1. Repaint Ground underneath so transparent water edges blend cleanly
        const grow = pickGroundRow(cell, ts);
        ctx.drawImage(s.atlasImg!, cell.groundIdx * T, grow * T, T, T, dx, dy, T, T);

        // 2. Draw animated Water / Lava frame
        ctx.drawImage(s.atlasImg!, cell.waterIdx * T, waterRow * T, T, T, dx, dy, T, T);

        // 3. Overlay animated Water Sparkle frame if applicable
        if (hasSparkle && ts.sparkleIndices.includes(cell.waterIdx)) {
          ctx.drawImage(s.atlasImg!, cell.waterIdx * T, sparkleRow * T, T, T, dx, dy, T, T);
        }

        // 4. Authentic 16-bit JRPG animated shoreline bank border & lapping wave foam
        if (cell.shoreMask && !isBridge) {
          drawShorelineBorder(ctx, dx, dy, cell.shoreMask, wf, x, y, T, ts);
        }

        // 5. Overlay map's own Tiles/ Ground causeway tile if Bridge over animated water
        if (isBridge) {
          const bRow =
            cell.roadIdx === 4 && ts.groundAlt1Indices?.includes(4) && cell.altRoll < 200 ? 4 : 3;
          ctx.drawImage(s.atlasImg!, cell.roadIdx * T, bRow * T, T, T, dx, dy, T, T);
        }
      }
    };

    const loop = (now: number) => {
      // Exact 60 FPS GBA frame clock (16.6667 ms per frame) with brisk water pacing (~100ms per frame)
      const gbaFrames = Math.floor((now - startTime) / (1000 / 60));
      const speed = Math.max(1, Math.min(6, Math.round((ts.waterSpeedFrames || 10) * 0.6)));
      const numFrames = Math.max(1, ts.waterFrames || 12);
      const wf = Math.floor(gbaFrames / speed) % numFrames;
      const sparkleSpeed = Math.max(1, Math.min(5, Math.round((ts.sparkleSpeedFrames || 8) * 0.6)));
      const sf = ts.sparkleFrames > 0 ? Math.floor(gbaFrames / sparkleSpeed) % ts.sparkleFrames : 0;

      if (wf !== lastWaterFrame || sf !== lastSparkleFrame) {
        lastWaterFrame = wf;
        lastSparkleFrame = sf;
        drawAnimatedCells(wf, sf);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [readyVersion, bigMap]);

  return (
    <canvas
      ref={canvasRef}
      width={bigMap.cols * bigMap.tileSize}
      height={bigMap.rows * bigMap.tileSize}
      className="absolute inset-0 pointer-events-none"
      style={{
        width: `${bigMap.cols * bigMap.tileSize}px`,
        height: `${bigMap.rows * bigMap.tileSize}px`,
        imageRendering: 'pixelated',
      }}
    />
  );
};

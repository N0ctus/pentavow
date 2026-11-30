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
  T: number
) {
  if (!shoreMask) return;

  const hasN = (shoreMask & (1 << 1)) !== 0; // Land is North
  const hasS = (shoreMask & (1 << 6)) !== 0; // Land is South
  const hasW = (shoreMask & (1 << 3)) !== 0; // Land is West
  const hasE = (shoreMask & (1 << 4)) !== 0; // Land is East
  const hasNW = (shoreMask & (1 << 0)) !== 0;
  const hasNE = (shoreMask & (1 << 2)) !== 0;
  const hasSW = (shoreMask & (1 << 5)) !== 0;
  const hasSE = (shoreMask & (1 << 7)) !== 0;

  const wave = Math.sin(wf * 0.52 + x * 0.42 + y * 0.38) * 0.5 + 0.5;
  const pulseH = wave > 0.5 ? 1 : 0;

  // 1. NORTH SHORELINE (Land directly above water - prominent cliff / earthen bank)
  if (hasN) {
    // Earthen embankment shadow / cliff edge
    ctx.fillStyle = 'rgba(42, 28, 14, 0.85)';
    ctx.fillRect(dx, dy, T, 2);
    // Bank soil lip with organic dither
    ctx.fillStyle = 'rgba(74, 52, 26, 0.70)';
    ctx.fillRect(dx, dy + 2, T, 1);
    // Animated wave foam crest
    ctx.fillStyle = `rgba(224, 248, 255, ${0.75 + wave * 0.22})`;
    ctx.fillRect(dx, dy + 3, T, 1 + pulseH);
    // Deep aqua shoreline shadow beneath foam
    ctx.fillStyle = 'rgba(12, 65, 85, 0.48)';
    ctx.fillRect(dx, dy + 4 + pulseH, T, 1);
  }

  // 2. SOUTH SHORELINE (Land directly below water)
  if (hasS) {
    // Deep aqua shoreline shadow
    ctx.fillStyle = 'rgba(12, 65, 85, 0.45)';
    ctx.fillRect(dx, dy + T - 5 - pulseH, T, 1);
    // Wave foam crest
    ctx.fillStyle = `rgba(224, 248, 255, ${0.70 + wave * 0.22})`;
    ctx.fillRect(dx, dy + T - 4 - pulseH, T, 1 + pulseH);
    // Lower sand / bank lip
    ctx.fillStyle = 'rgba(74, 52, 26, 0.55)';
    ctx.fillRect(dx, dy + T - 2, T, 2);
  }

  // 3. WEST SHORELINE (Land directly to the left)
  if (hasW) {
    // Earthen embankment shadow
    ctx.fillStyle = 'rgba(42, 28, 14, 0.80)';
    ctx.fillRect(dx, dy, 2, T);
    // Bank soil lip
    ctx.fillStyle = 'rgba(74, 52, 26, 0.65)';
    ctx.fillRect(dx + 2, dy, 1, T);
    // Wave foam crest
    ctx.fillStyle = `rgba(224, 248, 255, ${0.72 + wave * 0.22})`;
    ctx.fillRect(dx + 3, dy, 1 + pulseH, T);
    // Aqua depth shadow
    ctx.fillStyle = 'rgba(12, 65, 85, 0.42)';
    ctx.fillRect(dx + 4 + pulseH, dy, 1, T);
  }

  // 4. EAST SHORELINE (Land directly to the right)
  if (hasE) {
    // Aqua depth shadow
    ctx.fillStyle = 'rgba(12, 65, 85, 0.42)';
    ctx.fillRect(dx + T - 5 - pulseH, dy, 1, T);
    // Wave foam crest
    ctx.fillStyle = `rgba(224, 248, 255, ${0.72 + wave * 0.22})`;
    ctx.fillRect(dx + T - 4 - pulseH, dy, 1 + pulseH, T);
    // Bank soil lip
    ctx.fillStyle = 'rgba(74, 52, 26, 0.65)';
    ctx.fillRect(dx + T - 2, dy, 1, T);
    // Earthen embankment shadow
    ctx.fillStyle = 'rgba(42, 28, 14, 0.80)';
    ctx.fillRect(dx + T - 1, dy, 1, T);
  }

  // 5. DIAGONAL CORNERS (when neither adjacent cardinal was land, or at corner junctures)
  if (!hasN && !hasW && hasNW) {
    ctx.fillStyle = `rgba(224, 248, 255, ${0.68 + wave * 0.25})`;
    ctx.fillRect(dx, dy, 3, 3);
  }
  if (!hasN && !hasE && hasNE) {
    ctx.fillStyle = `rgba(224, 248, 255, ${0.68 + wave * 0.25})`;
    ctx.fillRect(dx + T - 3, dy, 3, 3);
  }
  if (!hasS && !hasW && hasSW) {
    ctx.fillStyle = `rgba(224, 248, 255, ${0.68 + wave * 0.25})`;
    ctx.fillRect(dx, dy + T - 3, 3, 3);
  }
  if (!hasS && !hasE && hasSE) {
    ctx.fillStyle = `rgba(224, 248, 255, ${0.68 + wave * 0.25})`;
    ctx.fillRect(dx + T - 3, dy + T - 3, 3, 3);
  }
}

function drawLandShoreFringe(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  shoreMask: number,
  T: number
) {
  if (!shoreMask) return;
  // If water is below (South is water): draw subtle dithered grass/soil fringe at the bottom edge
  if ((shoreMask & (1 << 6)) !== 0) {
    ctx.fillStyle = 'rgba(54, 38, 18, 0.55)';
    ctx.fillRect(dx, dy + T - 1, T, 1);
  }
  // If water is above (North is water):
  if ((shoreMask & (1 << 1)) !== 0) {
    ctx.fillStyle = 'rgba(54, 38, 18, 0.45)';
    ctx.fillRect(dx, dy, T, 1);
  }
  // If water is to the right (East is water):
  if ((shoreMask & (1 << 4)) !== 0) {
    ctx.fillStyle = 'rgba(54, 38, 18, 0.50)';
    ctx.fillRect(dx + T - 1, dy, 1, T);
  }
  // If water is to the left (West is water):
  if ((shoreMask & (1 << 3)) !== 0) {
    ctx.fillStyle = 'rgba(54, 38, 18, 0.50)';
    ctx.fillRect(dx, dy, 1, T);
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
                    drawShorelineBorder(ctx, dx, dy, cell.shoreMask, 0, x, y, T);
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
                  drawLandShoreFringe(ctx, dx, dy, cell.shoreMask, T);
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
          drawShorelineBorder(ctx, dx, dy, cell.shoreMask, wf, x, y, T);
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

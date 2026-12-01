import {
  CONTINENT_HIGHWAYS,
  CONTINENT_MAP_NODES,
  CONTINENT_PROVINCES,
  ContinentProvinceId,
} from '../data/realmGates';

export const PIXEL_MAP_W = 250;
export const PIXEL_MAP_H = 180;

// Deterministic integer hash for crisp pixel dithering & micro-features
function hash2d(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function parseRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

const BIOME_PALETTES: Record<
  ContinentProvinceId,
  { base: [number, number, number]; alt: [number, number, number]; hi: [number, number, number]; edge: [number, number, number] }
> = {
  HEARTLAND: {
    base: parseRgb('#1b6837'),
    alt: parseRgb('#257e43'),
    hi: parseRgb('#39a15a'),
    edge: parseRgb('#8b7747'),
  },
  WILDWOOD: {
    base: parseRgb('#114a2f'),
    alt: parseRgb('#165e3b'),
    hi: parseRgb('#228252'),
    edge: parseRgb('#4a5738'),
  },
  HIGHLANDS: {
    base: parseRgb('#3a256d'),
    alt: parseRgb('#4c318a'),
    hi: parseRgb('#6b48b5'),
    edge: parseRgb('#6e6288'),
  },
  CALDERA: {
    base: parseRgb('#4a1c11'),
    alt: parseRgb('#652414'),
    hi: parseRgb('#8e3218'),
    edge: parseRgb('#3a2622'),
  },
  ABYSS: {
    base: parseRgb('#0e4d73'),
    alt: parseRgb('#136492'),
    hi: parseRgb('#2487ba'),
    edge: parseRgb('#67b4c9'),
  },
  MIRAGE: {
    base: parseRgb('#9b5a19'),
    alt: parseRgb('#b76c1d'),
    hi: parseRgb('#db8c2a'),
    edge: parseRgb('#e3b868'),
  },
  SACRED: {
    base: parseRgb('#584a29'),
    alt: parseRgb('#715d30'),
    hi: parseRgb('#9e8138'),
    edge: parseRgb('#b7a372'),
  },
  FARPLANE: {
    base: parseRgb('#311157'),
    alt: parseRgb('#47197c'),
    hi: parseRgb('#6f28ba'),
    edge: parseRgb('#a855f7'),
  },
};

/**
 * Renders the unified Pentavow Continent onto a 250x180 16-bit pixel art canvas.
 * Scaled cleanly via CSS `image-rendering: pixelated` at 4x (1000x720).
 */
export function drawPixelContinentMap(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = PIXEL_MAP_W;
  canvas.height = PIXEL_MAP_H;
  ctx.imageSmoothingEnabled = false;

  const img = ctx.createImageData(PIXEL_MAP_W, PIXEL_MAP_H);
  const data = img.data;

  const setPx = (x: number, y: number, rgb: [number, number, number], a = 255) => {
    if (x < 0 || y < 0 || x >= PIXEL_MAP_W || y >= PIXEL_MAP_H) return;
    const idx = (y * PIXEL_MAP_W + x) * 4;
    data[idx] = rgb[0];
    data[idx + 1] = rgb[1];
    data[idx + 2] = rgb[2];
    data[idx + 3] = a;
  };

  // Precompute province ellipses in pixel space
  const provShapes = CONTINENT_PROVINCES.map(p => ({
    id: p.id,
    cx: (p.cx / 100) * PIXEL_MAP_W,
    cy: (p.cy / 100) * PIXEL_MAP_H,
    rx: (p.rx / 100) * PIXEL_MAP_W,
    ry: (p.ry / 100) * PIXEL_MAP_H,
  }));

  // 1. Ocean, Coastal Shelf, Organic Landmass & Dithered Biome Tiles
  const landMask = new Uint8Array(PIXEL_MAP_W * PIXEL_MAP_H);
  const provAt = new Array<ContinentProvinceId | null>(PIXEL_MAP_W * PIXEL_MAP_H).fill(null);

  for (let y = 0; y < PIXEL_MAP_H; y++) {
    for (let x = 0; x < PIXEL_MAP_W; x++) {
      const idx = y * PIXEL_MAP_W + x;
      const checker = (x + y) & 1;
      const n = hash2d(x, y);
      const coarse = hash2d(Math.floor(x / 3), Math.floor(y / 3));

      // Check closest province influence (with organic jagged pixel coastline noise)
      let bestProv: ContinentProvinceId | null = null;
      let bestScore = Infinity;
      let minLandDist = Infinity;

      for (const p of provShapes) {
        if (p.id === 'FARPLANE') continue; // Farplane floats as an astral island on top
        const dx = (x - p.cx) / p.rx;
        const dy = (y - p.cy) / p.ry;
        const jitter = (coarse - 0.5) * 0.19 + (n - 0.5) * 0.07;
        const d = Math.hypot(dx, dy) + jitter;
        if (d < minLandDist) minLandDist = d;
        if (d < 1.04 && d < bestScore) {
          bestScore = d;
          bestProv = p.id;
        }
      }

      // Central continental bridge connecting provinces into one cohesive continent
      const contDx = (x - PIXEL_MAP_W * 0.51) / (PIXEL_MAP_W * 0.41);
      const contDy = (y - PIXEL_MAP_H * 0.50) / (PIXEL_MAP_H * 0.41);
      const contDist = Math.hypot(contDx, contDy) + (coarse - 0.5) * 0.16;

      if (bestProv) {
        landMask[idx] = bestProv === 'ABYSS' ? 2 : 1; // 2 = inland sea/basin, 1 = solid land
        provAt[idx] = bestProv;
      } else if (contDist < 0.88) {
        landMask[idx] = 1;
        provAt[idx] = 'HEARTLAND';
      }

      // Render base pixel (Ocean vs Biome Land)
      const activeProv = provAt[idx];
      if (!activeProv) {
        // 16-bit dithered ocean depth
        const shelf = Math.min(minLandDist, contDist);
        if (shelf < 1.18) {
          setPx(x, y, checker ? [19, 68, 102] : [14, 52, 82]);
        } else if (shelf < 1.42) {
          setPx(x, y, checker ? [11, 37, 65] : [9, 29, 53]);
        } else {
          setPx(x, y, n > 0.88 && checker ? [10, 32, 58] : [6, 19, 37]);
        }
        // Pixel wave crests on open ocean
        if (n > 0.992 && x > 4 && x < PIXEL_MAP_W - 4) {
          setPx(x, y, [78, 165, 214]);
          setPx(x + 1, y, [130, 206, 240]);
        }
      } else {
        const pal = BIOME_PALETTES[activeProv];
        const useHi = coarse > 0.68 && (checker === 1 || n > 0.4);
        const useAlt = !useHi && (checker === 1 ? n > 0.45 : coarse > 0.48);
        setPx(x, y, useHi ? pal.hi : useAlt ? pal.alt : pal.base);
      }
    }
  }

  // 2. Crisp 1px-2px Pixel Shorelines & Coastal Foam around Continent Borders
  for (let y = 1; y < PIXEL_MAP_H - 1; y++) {
    for (let x = 1; x < PIXEL_MAP_W - 1; x++) {
      const idx = y * PIXEL_MAP_W + x;
      const p = provAt[idx];
      if (!p) continue;
      const touchesSea =
        !provAt[idx - 1] || !provAt[idx + 1] || !provAt[idx - PIXEL_MAP_W] || !provAt[idx + PIXEL_MAP_W];
      if (touchesSea) {
        setPx(x, y, BIOME_PALETTES[p].edge);
        // Whitecap pixel foam just outside bottom/right shore
        if (!provAt[idx + PIXEL_MAP_W] && (x + y) % 3 !== 0) {
          setPx(x, y + 1, [145, 222, 248]);
        }
      }
    }
  }

  // 3. Draw Floating Astral Farplane Zenith Island cleanly above center
  const farplane = provShapes.find(p => p.id === 'FARPLANE');
  if (farplane) {
    const pal = BIOME_PALETTES.FARPLANE;
    for (let y = Math.floor(farplane.cy - farplane.ry - 4); y <= Math.ceil(farplane.cy + farplane.ry + 5); y++) {
      for (let x = Math.floor(farplane.cx - farplane.rx - 4); x <= Math.ceil(farplane.cx + farplane.rx + 4); x++) {
        const dx = (x - farplane.cx) / farplane.rx;
        const dy = (y - farplane.cy) / farplane.ry;
        const d = Math.hypot(dx, dy) + (hash2d(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * 0.14;
        if (d < 0.96) {
          setPx(x, y, d > 0.86 ? pal.edge : (x + y) & 1 ? pal.alt : pal.base);
        } else if (d < 1.12 && dy > 0.2) {
          // Floating underside void cliff shadow
          setPx(x, y, [22, 10, 44]);
        }
      }
    }
  }

  // 4. Paint Connected 16-bit Pixel Roads along Highway Connections
  const nodeMap = new Map(CONTINENT_MAP_NODES.map(n => [n.id, n]));
  CONTINENT_HIGHWAYS.forEach(hw => {
    const a = nodeMap.get(hw.from);
    const b = nodeMap.get(hw.to);
    if (!a || !b) return;
    const x0 = Math.round((a.xPct / 100) * PIXEL_MAP_W);
    const y0 = Math.round((a.yPct / 100) * PIXEL_MAP_H);
    const x1 = Math.round((b.xPct / 100) * PIXEL_MAP_W);
    const y1 = Math.round((b.yPct / 100) * PIXEL_MAP_H);
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    const roadColor: [number, number, number] =
      hw.kind === 'CORE' ? [222, 185, 112] : [164, 146, 110];
    for (let s = 0; s <= steps; s += hw.kind === 'CORE' ? 1 : 2) {
      const px = Math.round(x0 + ((x1 - x0) * s) / Math.max(1, steps));
      const py = Math.round(y0 + ((y1 - y0) * s) / Math.max(1, steps));
      setPx(px, py, roadColor);
    }
  });

  // 5. Stamp Handcrafted 16-bit Pixel Landmarks (Mountains, Volcanoes, Trees, Dunes, Pyramids, Torii, Stars)
  const drawPixelTree = (cx: number, cy: number, leafDark: [number, number, number], leafLight: [number, number, number]) => {
    setPx(cx, cy + 1, [96, 58, 30]);
    for (let dx = -1; dx <= 1; dx++) setPx(cx + dx, cy, leafDark);
    for (let dx = -1; dx <= 1; dx++) setPx(cx + dx, cy - 1, dx <= 0 ? leafLight : leafDark);
    setPx(cx, cy - 2, leafLight);
  };

  const drawPixelPeak = (cx: number, cy: number, body: [number, number, number], shade: [number, number, number], cap: [number, number, number]) => {
    setPx(cx, cy - 3, cap);
    setPx(cx - 1, cy - 2, cap);
    setPx(cx, cy - 2, cap);
    setPx(cx + 1, cy - 2, shade);
    for (let dx = -2; dx <= 2; dx++) setPx(cx + dx, cy - 1, dx <= 0 ? body : shade);
    for (let dx = -3; dx <= 3; dx++) setPx(cx + dx, cy, dx <= 0 ? body : shade);
  };

  const drawPixelPyramid = (cx: number, cy: number) => {
    setPx(cx, cy - 2, [253, 224, 71]);
    setPx(cx - 1, cy - 1, [245, 158, 11]);
    setPx(cx, cy - 1, [251, 191, 36]);
    setPx(cx + 1, cy - 1, [146, 64, 14]);
    setPx(cx - 2, cy, [245, 158, 11]);
    setPx(cx - 1, cy, [251, 191, 36]);
    setPx(cx, cy, [217, 119, 6]);
    setPx(cx + 1, cy, [146, 64, 14]);
    setPx(cx + 2, cy, [120, 53, 15]);
  };

  const drawPixelTorii = (cx: number, cy: number) => {
    for (let dx = -2; dx <= 2; dx++) setPx(cx + dx, cy - 2, [239, 68, 68]);
    for (let dx = -1; dx <= 1; dx++) setPx(cx + dx, cy - 1, [220, 38, 38]);
    setPx(cx - 1, cy, [185, 28, 28]);
    setPx(cx + 1, cy, [185, 28, 28]);
    setPx(cx - 1, cy + 1, [185, 28, 28]);
    setPx(cx + 1, cy + 1, [185, 28, 28]);
  };

  // Heartland oak groves & river
  [
    [104, 88], [142, 84], [98, 108], [148, 110], [116, 118], [134, 76],
  ].forEach(([tx, ty]) => drawPixelTree(tx, ty, [22, 101, 52], [74, 222, 128]));

  // Wildwood pine clusters
  [
    [40, 32], [58, 24], [74, 34], [46, 48], [66, 52], [36, 42],
  ].forEach(([tx, ty]) => drawPixelTree(tx, ty, [13, 74, 48], [52, 211, 153]));

  // Highlands snow-capped pixel peaks
  [
    [98, 22], [114, 18], [132, 18], [148, 24], [124, 32],
  ].forEach(([mx, my]) => drawPixelPeak(mx, my, [126, 87, 194], [76, 29, 149], [241, 245, 249]));

  // Caldera volcanoes & lava stream
  [
    [186, 54], [212, 48], [192, 92], [220, 96],
  ].forEach(([vx, vy]) => drawPixelPeak(vx, vy, [153, 27, 27], [69, 10, 10], [251, 146, 60]));
  for (let ly = 72; ly < 102; ly++) {
    const lx = 198 + Math.round(Math.sin(ly * 0.25) * 3);
    setPx(lx, ly, ly % 2 === 0 ? [249, 115, 22] : [253, 224, 71]);
  }

  // Mirage desert dunes & pyramids
  [
    [34, 86], [56, 94], [38, 118],
  ].forEach(([px, py]) => drawPixelPyramid(px, py));

  // Abyssal water ripples
  [
    [98, 144], [138, 144], [112, 160], [132, 158],
  ].forEach(([rx, ry]) => {
    setPx(rx - 1, ry, [125, 211, 252]);
    setPx(rx, ry, [224, 242, 254]);
    setPx(rx + 1, ry, [125, 211, 252]);
  });

  // Sacred Isles pixel torii shrines
  [
    [186, 136], [214, 136], [200, 154],
  ].forEach(([sx, sy]) => drawPixelTorii(sx, sy));

  // Farplane twinkling pixel stars
  [
    [110, 56], [138, 56], [116, 66], [134, 66], [125, 51],
  ].forEach(([fx, fy]) => {
    setPx(fx, fy, [250, 232, 255]);
    setPx(fx - 1, fy, [217, 70, 239]);
    setPx(fx + 1, fy, [217, 70, 239]);
  });

  ctx.putImageData(img, 0, 0);
}

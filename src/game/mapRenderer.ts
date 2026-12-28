import type { GeneratedWorld } from './mapGen';
import type { GameState, TerrainType } from './types';

function hash2d(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2d(x0, y0, seed);
  const b = hash2d(x0 + 1, y0, seed);
  const c = hash2d(x0, y0 + 1, seed);
  const d = hash2d(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm3(x: number, y: number, seed: number): number {
  return (
    valueNoise(x, y, seed) * 0.56 +
    valueNoise(x * 2.13, y * 2.13, seed + 37) * 0.29 +
    valueNoise(x * 4.41, y * 4.41, seed + 91) * 0.15
  );
}

const TERRAIN_ELEV: Record<TerrainType, number> = {
  high_seas: 0.0,
  ocean: 0.08,
  coast: 0.26,
  marsh: 0.54,
  plains: 0.58,
  meadow: 0.57,
  forest: 0.64,
  hills: 0.79,
  mountains: 0.96,
};

const LAND_RGB: Record<TerrainType, [number, number, number]> = {
  high_seas: [18, 43, 62],
  ocean: [26, 62, 82],
  coast: [44, 102, 114],
  plains: [134, 128, 76],
  meadow: [110, 126, 68],
  forest: [62, 82, 48],
  hills: [122, 104, 70],
  mountains: [108, 102, 94],
  marsh: [68, 82, 62],
};

function isLand(t: TerrainType): boolean {
  return t !== 'high_seas' && t !== 'ocean' && t !== 'coast';
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawCompassRose(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, alpha: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#d4b472';
  ctx.fillStyle = '#d4b472';
  ctx.lineWidth = 1.0;

  // Delicate portolan rhumb lines radiating to edge
  ctx.save();
  ctx.globalAlpha = alpha * 0.28;
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.9, Math.sin(a) * radius * 0.9);
    ctx.lineTo(Math.cos(a) * 1800, Math.sin(a) * 1800);
    ctx.stroke();
  }
  ctx.restore();

  // Concentric brass rings
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // 8-point mariner star
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? radius * 0.96 : radius * 0.62;
    const hw = i % 2 === 0 ? radius * 0.14 : radius * 0.09;
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(hw, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(-hw, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#f2dca4';
  ctx.fill();
  ctx.restore();
}

/**
 * Generates a continuous, hillshaded, organic-coastline medieval painted atlas
 * inspired by Inkarnate Pro / Crusader Kings III.
 */
export function bakeWorldAtlas(
  tiles: GameState['tiles'],
  width: number,
  height: number,
  seed: number,
  pxPerTile = 36
): HTMLCanvasElement {
  const cw = width * pxPerTile;
  const ch = height * pxPerTile;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(cw, ch);
  const data = img.data;

  // Precompute float grids for blazing-fast bilinear sampling
  const landGrid = new Float32Array(width * height);
  const elevGrid = new Float32Array(width * height);
  const colR = new Float32Array(width * height);
  const colG = new Float32Array(width * height);
  const colB = new Float32Array(width * height);
  const riverGrid = new Float32Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const t = tiles[y][x];
      const land = isLand(t.terrain);
      landGrid[idx] = land ? 1.0 : 0.0;
      elevGrid[idx] = TERRAIN_ELEV[t.terrain];
      const rgb = LAND_RGB[t.terrain];
      colR[idx] = rgb[0];
      colG[idx] = rgb[1];
      colB[idx] = rgb[2];
      riverGrid[idx] = t.river ? 1.0 : 0.0;
    }
  }

  // Smooth box-sample land grid twice into coastal distance field for deep bathymetry
  const bathy = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let wsum = 0;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const dist = Math.hypot(dx, dy);
          if (dist > 3.2) continue;
          const wt = Math.max(0, 1 - dist / 3.4);
          sum += landGrid[ny * width + nx] * wt;
          wsum += wt;
        }
      }
      bathy[y * width + x] = wsum > 0 ? sum / wsum : 0;
    }
  }

  const sampleBilinear = (grid: Float32Array, gx: number, gy: number): number => {
    const cx = gx < 0 ? 0 : gx > width - 1.001 ? width - 1.001 : gx;
    const cy = gy < 0 ? 0 : gy > height - 1.001 ? height - 1.001 : gy;
    const x0 = cx | 0;
    const y0 = cy | 0;
    const fx = cx - x0;
    const fy = cy - y0;
    const i00 = y0 * width + x0;
    const i10 = i00 + 1;
    const i01 = i00 + width;
    const i11 = i01 + 1;
    const top = grid[i00] + (grid[i10] - grid[i00]) * fx;
    const bot = grid[i01] + (grid[i11] - grid[i01]) * fx;
    return top + (bot - top) * fy;
  };

  // Precompute pixel-resolution height field for crisp NW directional hillshading
  const invPpt = 1 / pxPerTile;
  const landVal = new Float32Array(cw * ch);
  const elevVal = new Float32Array(cw * ch);

  for (let py = 0; py < ch; py++) {
    const gy = (py + 0.5) * invPpt - 0.5;
    for (let px = 0; px < cw; px++) {
      const gx = (px + 0.5) * invPpt - 0.5;
      const nWarp = (fbm3(gx * 0.85, gy * 0.85, seed + 17) - 0.5) * 0.48;
      const nDetail = fbm3(gx * 2.25, gy * 2.25, seed + 73) - 0.5;
      const lm = sampleBilinear(landGrid, gx, gy);
      const l = lm + nWarp * 0.48 + nDetail * 0.14;
      const i = py * cw + px;
      landVal[i] = l;
      const baseE = sampleBilinear(elevGrid, gx, gy);
      elevVal[i] = baseE + (nDetail * 0.16) + (nWarp * 0.08);
    }
  }

  // Paint continuous biomes, coastal cliffs/beaches, bathymetry, NW hillshade & parchment grain
  for (let py = 0; py < ch; py++) {
    const gy = (py + 0.5) * invPpt - 0.5;
    const yUp = py > 0 ? py - 1 : 0;
    const yDn = py < ch - 1 ? py + 1 : ch - 1;
    for (let px = 0; px < cw; px++) {
      const gx = (px + 0.5) * invPpt - 0.5;
      const idx = py * cw + px;
      const p = idx * 4;
      const lv = landVal[idx];
      const grain = (hash2d(px, py, seed + 303) - 0.5) * 8.0;

      if (lv > 0.49) {
        // LAND with directional NW hillshading + subtle painterly mottling
        const xLt = px > 0 ? px - 1 : 0;
        const xRt = px < cw - 1 ? px + 1 : cw - 1;
        const dx = (elevVal[py * cw + xRt] - elevVal[py * cw + xLt]) * pxPerTile * 0.82;
        const dy = (elevVal[yDn * cw + px] - elevVal[yUp * cw + px]) * pxPerTile * 0.82;
        // Directional NW golden sun
        const shade = (-dx * 0.68 - dy * 0.68 + 0.52) / Math.sqrt(dx * dx + dy * dy + 0.52 * 0.52);
        const light = 0.72 + Math.max(0, Math.min(1.15, shade)) * 0.54;

        let r = sampleBilinear(colR, gx, gy);
        let g = sampleBilinear(colG, gx, gy);
        let b = sampleBilinear(colB, gx, gy);

        // Micro-painterly biome tone variation
        const mottle = (fbm3(gx * 1.45, gy * 1.45, seed + 211) - 0.5) * 24;
        r += mottle * 0.9;
        g += mottle * 0.95;
        b += mottle * 0.65;

        // Warm sandy cove / dark slate cliff edge hugging the organic shoreline
        if (lv < 0.545) {
          const shoreT = (lv - 0.49) / 0.055;
          const elevHere = elevVal[idx];
          if (elevHere > 0.72) {
            // Rocky coastal headland cliff
            r = lerp(62, r, shoreT);
            g = lerp(58, g, shoreT);
            b = lerp(52, b, shoreT);
          } else {
            // Sun-bleached sandy shore
            r = lerp(188, r, shoreT);
            g = lerp(164, g, shoreT);
            b = lerp(114, b, shoreT);
          }
        }

        // Crisp dark-ink cartographic shoreline rim
        const inkEdge = lv < 0.504 ? 0.58 : 1.0;

        // Warm sunlight tint on NW slopes, cool slate tint on SE shadows
        const sunBoost = shade > 0.68 ? (shade - 0.68) * 32 : 0;
        const coolShadow = shade < 0.5 ? (0.5 - shade) * 26 : 0;

        // Snow/pale granite highlight on high mountain ridges
        const ev = elevVal[idx];
        if (ev > 0.87) {
          const st = Math.min(1, (ev - 0.87) / 0.14);
          r = lerp(r, 206, st * 0.65);
          g = lerp(g, 202, st * 0.65);
          b = lerp(b, 194, st * 0.65);
        }

        // Very soft subtle blue tint near river tiles so rivers blend organically
        const rv = sampleBilinear(riverGrid, gx, gy);
        if (rv > 0.45) {
          const rt = Math.min(1, (rv - 0.45) / 0.35);
          r = lerp(r, 74, rt * 0.25);
          g = lerp(g, 92, rt * 0.2);
          b = lerp(b, 62, rt * 0.18);
        }

        data[p] = clampByte((r * light + sunBoost - coolShadow * 0.6 + grain) * inkEdge);
        data[p + 1] = clampByte((g * light + sunBoost * 0.72 - coolShadow * 0.3 + grain) * inkEdge);
        data[p + 2] = clampByte((b * light + sunBoost * 0.25 + coolShadow * 0.4 + grain * 0.8) * inkEdge);
        data[p + 3] = 255;
      } else {
        // BATHYMETRIC OCEAN (Deep Prussian Navy -> Teal -> Turquoise Shallows -> Coastal Foam)
        const dShore = Math.max(0, Math.min(1, (0.49 - lv) / 0.46));
        const bField = sampleBilinear(bathy, gx, gy);
        const waveTex = (fbm3(gx * 2.1, gy * 3.4, seed + 509) - 0.5) * 14;
        const depth = Math.max(0, Math.min(1, 1 - bField * 1.45 + dShore * 0.38));

        // 3-stop painterly marine bathymetry
        let r: number;
        let g: number;
        let b: number;
        if (depth < 0.45) {
          const t = depth / 0.45;
          r = lerp(66, 36, t);
          g = lerp(124, 86, t);
          b = lerp(128, 102, t);
        } else {
          const t = (depth - 0.45) / 0.55;
          r = lerp(36, 13, t);
          g = lerp(86, 30, t);
          b = lerp(102, 46, t);
        }

        // Subtle antique cartographic bathymetry contour ripple rings near coasts
        if (lv > 0.34) {
          const ring = Math.sin((0.49 - lv) * 95);
          if (ring > 0.78) {
            r += 16;
            g += 20;
            b += 20;
          }
        }

        // Delicate pale coastal foam hugging the shoreline
        if (lv > 0.474) {
          const ft = (lv - 0.474) / 0.016;
          r = lerp(r, 206, ft * 0.62);
          g = lerp(g, 214, ft * 0.62);
          b = lerp(b, 198, ft * 0.55);
        }

        data[p] = clampByte(r + waveTex * 0.55 + grain * 0.55);
        data[p + 1] = clampByte(g + waveTex * 0.75 + grain * 0.6);
        data[p + 2] = clampByte(b + waveTex * 0.85 + grain * 0.7);
        data[p + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);

  // Subtle Portolan compass rose(s) & nautical rhumb lines in eastern open waters
  drawCompassRose(ctx, cw - pxPerTile * 2.8, ch * 0.25, pxPerTile * 1.45, 0.34);
  if (height >= 20) {
    drawCompassRose(ctx, cw - pxPerTile * 3.1, ch * 0.76, pxPerTile * 1.05, 0.25);
  }

  // Subtle golden dashed maritime edge separating the Old World route
  ctx.save();
  ctx.strokeStyle = 'rgba(222, 184, 96, 0.48)';
  ctx.lineWidth = Math.max(1.5, pxPerTile * 0.055);
  ctx.setLineDash([pxPerTile * 0.28, pxPerTile * 0.22]);
  ctx.beginPath();
  ctx.moveTo((width - 2) * pxPerTile, 0);
  ctx.lineTo((width - 2) * pxPerTile, ch);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

/**
 * Generates an organic aged-vellum parchment fog-of-war canvas with feathered
 * ragged ink-cloud borders around explored regions (zero square blocks!).
 */
export function bakeFogLayer(
  tiles: GameState['tiles'],
  width: number,
  height: number,
  seed: number,
  pxPerTile = 16
): HTMLCanvasElement {
  const cw = width * pxPerTile;
  const ch = height * pxPerTile;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(cw, ch);
  const data = img.data;

  const expGrid = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      expGrid[y * width + x] = tiles[y][x].explored ? 1.0 : 0.0;
    }
  }

  const sampleExp = (gx: number, gy: number): number => {
    const cx = gx < 0 ? 0 : gx > width - 1.001 ? width - 1.001 : gx;
    const cy = gy < 0 ? 0 : gy > height - 1.001 ? height - 1.001 : gy;
    const x0 = cx | 0;
    const y0 = cy | 0;
    const fx = cx - x0;
    const fy = cy - y0;
    const i00 = y0 * width + x0;
    const top = expGrid[i00] + (expGrid[i00 + 1] - expGrid[i00]) * fx;
    const bot = expGrid[i00 + width] + (expGrid[i00 + width + 1] - expGrid[i00 + width]) * fx;
    return top + (bot - top) * fy;
  };

  const invPpt = 1 / pxPerTile;
  for (let py = 0; py < ch; py++) {
    const gy = (py + 0.5) * invPpt - 0.5;
    for (let px = 0; px < cw; px++) {
      const gx = (px + 0.5) * invPpt - 0.5;
      const e = sampleExp(gx, gy);
      const n = (fbm3(gx * 1.15, gy * 1.15, seed + 887) - 0.5) * 0.42;
      const fogAmt = 1.0 - (e + n * (e > 0.01 && e < 0.99 ? 1.0 : 0.35));
      const p = (py * cw + px) * 4;

      if (fogAmt <= 0.04) {
        data[p + 3] = 0;
        continue;
      }

      const alpha = Math.min(1, Math.max(0, (fogAmt - 0.04) / 0.56));
      // Warm antique vellum parchment tint with subtle foxing clouds
      const tex = (fbm3(gx * 0.55, gy * 0.55, seed + 991) - 0.5) * 32;
      const grain = (hash2d(px, py, seed + 613) - 0.5) * 10;
      const isEdge = alpha > 0.08 && alpha < 0.92;
      // Dark sepia ink-wash edge where parchment meets revealed world
      const edgeBurn = isEdge ? Math.sin(alpha * Math.PI) * 36 : 0;

      // Subtle antique latitude/longitude hairline inside deep fog
      const gridLine = (Math.abs((gx * 0.5) % 1) < 0.014 || Math.abs((gy * 0.5) % 1) < 0.014) && alpha > 0.9 ? -14 : 0;

      data[p] = clampByte(206 + tex + grain - edgeBurn + gridLine);
      data[p + 1] = clampByte(181 + tex * 0.88 + grain * 0.9 - edgeBurn * 1.05 + gridLine);
      data[p + 2] = clampByte(136 + tex * 0.65 + grain * 0.75 - edgeBurn * 1.15 + gridLine);
      data[p + 3] = clampByte(alpha * 246);
    }
  }

  ctx.putImageData(img, 0, 0);

  // Subtle decorative faint rose in uncharted fog region
  drawCompassRose(ctx, cw * 0.28, ch * 0.42, pxPerTile * 3.0, 0.16);

  return canvas;
}

/** Renders a crisp hillshaded antique-parchment cartographic preview for KingdomSelect. */
export function renderWorldMiniPreview(canvas: HTMLCanvasElement, world: GeneratedWorld): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const atlas = bakeWorldAtlas(world.tiles, world.width, world.height, world.tiles.length * 31 + world.width * 17, 10);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(atlas, 0, 0, canvas.width, canvas.height);

  const tw = canvas.width / world.width;
  const th = canvas.height / world.height;

  // Draw crisp rivers
  ctx.save();
  ctx.strokeStyle = 'rgba(104, 186, 206, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      if (!world.tiles[y][x].river) continue;
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nt = world.tiles[y + dy]?.[x + dx];
        if (!nt || (!nt.river && isLand(nt.terrain))) continue;
        ctx.beginPath();
        ctx.moveTo((x + 0.5) * tw, (y + 0.5) * th);
        ctx.lineTo((x + 0.5 + dx * 0.5) * tw, (y + 0.5 + dy * 0.5) * th);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // Golden ship start medallion
  const sx = (world.spawnShipPos.x + 0.5) * tw;
  const sy = (world.spawnShipPos.y + 0.5) * th;
  ctx.fillStyle = '#ffe58f';
  ctx.strokeStyle = '#24170c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft sepia parchment frame vignette
  ctx.strokeStyle = 'rgba(42, 26, 12, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
}

import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Map as MapIcon, Minus, Plus } from 'lucide-react';
import { BONUS_META, KINGDOMS, UNIT_DEFS } from '../game/constants';
import { getPassengers, getReachableTiles, isLandTerrain } from '../game/engine';
import { bakeFogLayer, bakeWorldAtlas } from '../game/mapRenderer';
import {
  getCastleImage,
  getDungeonImage,
  getMountainImage,
  getResourceImage,
  getTreeImage,
  getUnitImage,
  getVillageImage,
  preloadCoreMapSprites,
  subscribeSpriteLoads,
} from '../game/sprites';
import type { Bastion, GameState, Tile } from '../game/types';

interface MapCanvasProps {
  state: GameState;
  disembarkMode: boolean;
  onSelectTile: (x: number, y: number) => void;
  focusRequest: { x: number; y: number; seq: number } | null;
}

const TILE_BASE = 74;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getBastionTier(b: Bastion): 1 | 2 | 3 {
  if (b.buildings.includes('ramparts') || b.colonists.length >= 5 || b.buildings.length >= 4) return 3;
  if (b.buildings.includes('palisade') || b.colonists.length >= 3 || b.buildings.length >= 2) return 2;
  return 1;
}

function computeTerrainSig(state: GameState): string {
  let h = state.seed ^ (state.width * 7919) ^ (state.height * 104729);
  for (let y = 0; y < state.height; y++) {
    const row = state.tiles[y];
    for (let x = 0; x < state.width; x++) {
      const t = row[x];
      if (t.farmed) h = (h * 31 + x * 17 + y * 53 + 1) | 0;
      if (t.road) h = (h * 31 + x * 23 + y * 41 + 2) | 0;
      if (t.terrain === 'plains') h = (h + x * 3 + y) | 0;
    }
  }
  return `${state.seed}_${h}`;
}

function computeExploredSig(state: GameState): string {
  let count = 0;
  let h = state.seed | 0;
  for (let y = 0; y < state.height; y++) {
    const row = state.tiles[y];
    for (let x = 0; x < state.width; x++) {
      if (row[x].explored) {
        count++;
        h = (Math.imul(h, 31) + x * 13 + y * 97) | 0;
      }
    }
  }
  return `${state.seed}_${count}_${h}`;
}

function drawPennant(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  color: string,
  accent: string,
  phase: number
): void {
  const wave = Math.sin(phase) * (len * 0.14);
  ctx.save();
  ctx.strokeStyle = '#332415';
  ctx.lineWidth = Math.max(1.2, len * 0.08);
  ctx.beginPath();
  ctx.moveTo(x, y + len * 0.65);
  ctx.lineTo(x, y - len * 0.15);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x, y - len * 0.12);
  ctx.quadraticCurveTo(x + len * 0.45, y - len * 0.25 + wave, x + len, y - len * 0.02 + wave * 1.2);
  ctx.lineTo(x + len * 0.72, y + len * 0.12 + wave * 0.9);
  ctx.lineTo(x + len * 0.96, y + len * 0.26 + wave * 1.1);
  ctx.quadraticCurveTo(x + len * 0.45, y + len * 0.2 + wave * 0.5, x, y + len * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  state,
  disembarkMode,
  onSelectTile,
  focusRequest,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const atlasRef = useRef<{ sig: string; canvas: HTMLCanvasElement } | null>(null);
  const fogRef = useRef<{ sig: string; canvas: HTMLCanvasElement } | null>(null);
  const camRef = useRef({ x: 0, y: 0, zoom: 1.0, initialized: false });
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    camStartX: 0,
    camStartY: 0,
    pinchDist: 0,
    pinchZoom: 1,
  });
  const stateRef = useRef(state);
  const disembarkRef = useRef(disembarkMode);
  const spriteTickRef = useRef(0);
  stateRef.current = state;
  disembarkRef.current = disembarkMode;
  const [miniOpen, setMiniOpen] = useState(typeof window !== 'undefined' ? window.innerWidth >= 640 : true);

  const centerOnTile = (tx: number, ty: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const z = camRef.current.zoom;
    camRef.current.x = rect.width / 2 - (tx + 0.5) * TILE_BASE * z;
    camRef.current.y = rect.height / 2 - (ty + 0.5) * TILE_BASE * z;
  };

  useEffect(() => {
    preloadCoreMapSprites();
    return subscribeSpriteLoads(() => {
      spriteTickRef.current += 1;
    });
  }, []);

  useEffect(() => {
    if (!camRef.current.initialized) {
      const target =
        state.units.find((u) => u.id === state.selectedUnitId && u.location === 'map') ??
        state.bastions.find((b) => b.owner === state.config.kingdomId) ??
        { x: state.width - 5, y: Math.floor(state.height / 2) };
      camRef.current.zoom = window.innerWidth < 640 ? 0.86 : 1.02;
      centerOnTile(target.x, target.y);
      camRef.current.initialized = true;
    }
  }, [state.width, state.height]);

  useEffect(() => {
    const onResize = () => {
      const s = stateRef.current;
      const target =
        s.units.find((u) => u.id === s.selectedUnitId && u.location === 'map') ??
        s.bastions.find((b) => b.owner === s.config.kingdomId) ??
        { x: s.width - 5, y: Math.floor(s.height / 2) };
      centerOnTile(target.x, target.y);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (focusRequest) centerOnTile(focusRequest.x, focusRequest.y);
  }, [focusRequest]);

  // Main 60fps Canvas 2D Painted World Renderer
  useEffect(() => {
    let raf = 0;

    const renderMinimap = (s: GameState, rect: DOMRect, atlas: HTMLCanvasElement, fog: HTMLCanvasElement) => {
      const mc = miniRef.current;
      if (!mc) return;
      const mctx = mc.getContext('2d');
      if (!mctx) return;
      const mw = mc.width;
      const mh = mc.height;

      mctx.clearRect(0, 0, mw, mh);
      mctx.drawImage(atlas, 0, 0, mw, mh);
      mctx.drawImage(fog, 0, 0, mw, mh);

      const tw = mw / s.width;
      const th = mh / s.height;
      for (const b of s.bastions) {
        if (!s.tiles[b.y]?.[b.x]?.explored) continue;
        mctx.fillStyle = b.owner === s.config.kingdomId ? '#ffe280' : '#d44c4c';
        mctx.strokeStyle = '#1b1108';
        mctx.lineWidth = 1;
        mctx.fillRect(b.x * tw - 1.5, b.y * th - 1.5, tw + 3, th + 3);
        mctx.strokeRect(b.x * tw - 1.5, b.y * th - 1.5, tw + 3, th + 3);
      }
      for (const u of s.units) {
        if (u.location !== 'map' || u.aboardShipId || u.owner !== s.config.kingdomId) continue;
        mctx.fillStyle = '#6fe388';
        mctx.beginPath();
        mctx.arc((u.x + 0.5) * tw, (u.y + 0.5) * th, 2.4, 0, Math.PI * 2);
        mctx.fill();
      }
      const tileSize = TILE_BASE * camRef.current.zoom;
      const vx = (-camRef.current.x / tileSize) * tw;
      const vy = (-camRef.current.y / tileSize) * th;
      const vw = (rect.width / tileSize) * tw;
      const vh = (rect.height / tileSize) * th;
      mctx.strokeStyle = '#fff1be';
      mctx.lineWidth = 1.4;
      mctx.strokeRect(vx, vy, vw, vh);
    };

    const render = (ts: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;
      const cam = camRef.current;
      const tileSize = TILE_BASE * cam.zoom;
      const playerK = KINGDOMS[s.config.kingdomId];
      const wavePhase = ts * 0.0014;

      // Lazy-bake cached continuous hillshaded atlas
      const terrainSig = computeTerrainSig(s);
      if (!atlasRef.current || atlasRef.current.sig !== terrainSig) {
        // Use 36px/tile for Standard/smaller, 30px/tile for Epic so baking stays blazing fast
        const ppt = s.width >= 44 ? 30 : 36;
        atlasRef.current = {
          sig: terrainSig,
          canvas: bakeWorldAtlas(s.tiles, s.width, s.height, s.seed, ppt),
        };
      }
      const atlas = atlasRef.current.canvas;

      // Lazy-bake organic parchment fog layer
      const exploredSig = computeExploredSig(s);
      if (!fogRef.current || fogRef.current.sig !== exploredSig) {
        fogRef.current = {
          sig: exploredSig,
          canvas: bakeFogLayer(s.tiles, s.width, s.height, s.seed, 16),
        };
      }
      const fog = fogRef.current.canvas;

      const isTileLand = (x: number, y: number) => {
        const t = s.tiles[y]?.[x];
        return t ? isLandTerrain(t.terrain) : false;
      };
      const isTileRiverOrWater = (x: number, y: number) => {
        const t = s.tiles[y]?.[x];
        return t ? Boolean(t.river) || !isLandTerrain(t.terrain) : false;
      };

      ctx.save();
      ctx.scale(dpr, dpr);

      // Aged deep sea border around the world sheet
      ctx.fillStyle = '#0d1e2b';
      ctx.fillRect(0, 0, rect.width, rect.height);

      // PASS 1: Continuous Hillshaded Painted World Atlas
      const worldW = s.width * tileSize;
      const worldH = s.height * tileSize;
      ctx.drawImage(atlas, cam.x, cam.y, worldW, worldH);

      // Subtle parchment world border frame
      ctx.strokeStyle = 'rgba(212, 166, 74, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cam.x - 1, cam.y - 1, worldW + 2, worldH + 2);

      // Reachable tiles calculation
      const selUnit = s.units.find((u) => u.id === s.selectedUnitId && u.location === 'map');
      const reachable = new Set<string>();
      if (selUnit && selUnit.owner === s.config.kingdomId) {
        if (disembarkRef.current) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = selUnit.x + dx;
              const ny = selUnit.y + dy;
              if (nx >= 0 && ny >= 0 && nx < s.width && ny < s.height && isTileLand(nx, ny)) {
                reachable.add(`${nx},${ny}`);
              }
            }
          }
        } else {
          for (const r of getReachableTiles(s, selUnit.id)) {
            reachable.add(`${r.x},${r.y}`);
          }
        }
      }

      const startCol = Math.max(0, Math.floor(-cam.x / tileSize) - 1);
      const endCol = Math.min(s.width - 1, Math.ceil((rect.width - cam.x) / tileSize) + 1);
      const startRow = Math.max(0, Math.floor(-cam.y / tileSize) - 1);
      const endRow = Math.min(s.height - 1, Math.ceil((rect.height - cam.y) / tileSize) + 1);

      // PASS 2: Animated sea shimmers, curved organic rivers, farmed fields, cobblestone roads & faint tactical hints
      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const tile: Tile = s.tiles[y][x];
          if (!tile.explored) continue;
          const px = cam.x + x * tileSize;
          const py = cam.y + y * tileSize;

          if (!isLandTerrain(tile.terrain)) {
            // Subtle sunlit wave shimmer crests
            ctx.strokeStyle = 'rgba(218, 240, 246, 0.14)';
            ctx.lineWidth = Math.max(0.8, tileSize * 0.018);
            ctx.lineCap = 'round';
            const off = Math.sin(wavePhase + x * 0.9 + y * 0.7) * 4.5;
            ctx.beginPath();
            ctx.moveTo(px + tileSize * 0.16 + off, py + tileSize * 0.36);
            ctx.quadraticCurveTo(px + tileSize * 0.34 + off, py + tileSize * 0.31, px + tileSize * 0.52 + off, py + tileSize * 0.36);
            ctx.moveTo(px + tileSize * 0.44 - off * 0.7, py + tileSize * 0.72);
            ctx.quadraticCurveTo(px + tileSize * 0.62 - off * 0.7, py + tileSize * 0.67, px + tileSize * 0.8 - off * 0.7, py + tileSize * 0.72);
            ctx.stroke();
          }

          // Smooth curved rivers with shadowed banks
          if (tile.river) {
            const cx = px + tileSize / 2;
            const cy = py + tileSize / 2;
            const rw = Math.max(3.5, tileSize * 0.125);
            ctx.lineCap = 'round';
            const link = (nx: number, ny: number) => {
              if (!isTileRiverOrWater(nx, ny)) return;
              const mx = (cx + (cam.x + (nx + 0.5) * tileSize)) / 2;
              const my = (cy + (cam.y + (ny + 0.5) * tileSize)) / 2;
              const bendX = (cx + mx) / 2 + Math.sin((x + y) * 1.9) * rw * 0.55;
              const bendY = (cy + my) / 2 + Math.cos((x - y) * 1.7) * rw * 0.55;
              ctx.strokeStyle = 'rgba(28, 36, 26, 0.48)';
              ctx.lineWidth = rw + 3.5;
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(bendX, bendY, mx, my); ctx.stroke();
              ctx.strokeStyle = '#337d92';
              ctx.lineWidth = rw;
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(bendX, bendY, mx, my); ctx.stroke();
              ctx.strokeStyle = 'rgba(186, 228, 240, 0.42)';
              ctx.lineWidth = Math.max(1, rw * 0.25);
              ctx.beginPath(); ctx.moveTo(cx - 1, cy - 1); ctx.quadraticCurveTo(bendX - 1, bendY - 1, mx - 1, my - 1); ctx.stroke();
            };
            link(x - 1, y); link(x + 1, y); link(x, y - 1); link(x, y + 1);
          }

          // Golden farmed wheat rows
          if (tile.farmed) {
            ctx.save();
            ctx.strokeStyle = 'rgba(222, 184, 88, 0.65)';
            ctx.lineWidth = Math.max(1.5, tileSize * 0.03);
            for (let f = 0.24; f <= 0.78; f += 0.16) {
              ctx.beginPath();
              ctx.moveTo(px + tileSize * 0.16, py + tileSize * f);
              ctx.lineTo(px + tileSize * 0.84, py + tileSize * f);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Cobblestone medieval roads + stone arch bridge over rivers
          if (tile.road) {
            const cx = px + tileSize / 2;
            const cy = py + tileSize / 2;
            ctx.lineCap = 'round';
            const linkRoad = (nx: number, ny: number) => {
              const nt = s.tiles[ny]?.[nx];
              if (!nt || (!nt.road && !nt.bastionId)) return;
              const mx = (cx + (cam.x + (nx + 0.5) * tileSize)) / 2;
              const my = (cy + (cam.y + (ny + 0.5) * tileSize)) / 2;
              ctx.strokeStyle = '#4a3824';
              ctx.lineWidth = Math.max(4, tileSize * 0.105);
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
              ctx.strokeStyle = '#b99d70';
              ctx.lineWidth = Math.max(2.4, tileSize * 0.068);
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
            };
            linkRoad(x - 1, y); linkRoad(x + 1, y); linkRoad(x, y - 1); linkRoad(x, y + 1);
            if (tile.river) {
              ctx.fillStyle = '#9e927c';
              ctx.strokeStyle = '#3b2e20';
              ctx.lineWidth = 1.4;
              ctx.fillRect(cx - tileSize * 0.14, cy - tileSize * 0.09, tileSize * 0.28, tileSize * 0.18);
              ctx.strokeRect(cx - tileSize * 0.14, cy - tileSize * 0.09, tileSize * 0.28, tileSize * 0.18);
            }
          }

          // Ultra-subtle tile grid hint only when zoomed in very close (keeps painting look!)
          if (cam.zoom >= 1.5) {
            ctx.strokeStyle = isLandTerrain(tile.terrain) ? 'rgba(30, 20, 8, 0.035)' : 'rgba(218, 238, 248, 0.035)';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(px, py, tileSize, tileSize);
          }
        }
      }

      // Soft feathered drifting cloud shadows (placed beneath parchment fog!)
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const rx = 148 + i * 20;
        const ry = 66 + (i % 3) * 18;
        const cx = ((ts * 0.011 * (1 + i * 0.16) + i * 320) % (rect.width + 480)) - 240;
        const cy = (i * 195 + 60) % Math.max(200, rect.height);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.18);
        ctx.scale(1, ry / rx);
        const cg = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
        cg.addColorStop(0, 'rgba(9, 17, 24, 0.11)');
        cg.addColorStop(0.55, 'rgba(9, 17, 24, 0.05)');
        cg.addColorStop(1, 'rgba(9, 17, 24, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // PASS 3: Y-Sorted 2.5D Props, Forests, Alpine Peaks, Dungeons, Native Strongholds & Evolutionary Stone Castles
      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const tile: Tile = s.tiles[y][x];
          if (!tile.explored) continue;
          const px = cam.x + x * tileSize;
          const py = cam.y + y * tileSize;
          const rng = seededRand(x * 733 + y * 197 + s.seed);
          const clearCenter = Boolean(tile.bastionId || tile.nativeVillageId || tile.dungeonId);

          // 3D Temperate Forests (Bleed's realistic oaks & pines, zero circles!)
          if (tile.terrain === 'forest' && !clearCenter) {
            const count = cam.zoom >= 0.6 ? 4 : 2;
            const trees: Array<{ tx: number; ty: number; sz: number; varIdx: number; flip: boolean }> = [];
            for (let i = 0; i < count; i++) {
              trees.push({
                tx: px + tileSize * (0.14 + rng() * 0.72),
                ty: py + tileSize * (0.28 + rng() * 0.66),
                sz: tileSize * (0.64 + rng() * 0.26),
                varIdx: Math.floor(rng() * 4),
                flip: rng() < 0.5,
              });
            }
            trees.sort((a, b) => a.ty - b.ty);
            for (const tr of trees) {
              const tImg = getTreeImage(tr.varIdx);
              if (!tImg) continue;
              ctx.save();
              ctx.translate(tr.tx, tr.ty);
              if (tr.flip) ctx.scale(-1, 1);
              ctx.drawImage(tImg, -tr.sz * 0.5, -tr.sz * 0.9, tr.sz, tr.sz);
              ctx.restore();
            }
          } else if (tile.terrain === 'meadow' && !clearCenter && rng() < 0.35) {
            const tImg = getTreeImage(Math.floor(rng() * 2));
            if (tImg) {
              const sz = tileSize * 0.52;
              ctx.drawImage(tImg, px + tileSize * 0.14, py + tileSize * 0.12, sz, sz);
            }
          } else if (tile.terrain === 'mountains' && !clearCenter) {
            const hasMine = tile.bonus === 'iron_vein' || tile.bonus === 'mithril';
            const backPeak = getMountainImage(rng() < 0.5 ? 'peak2' : 'peak1');
            const mainPeak = getMountainImage(hasMine ? 'mine' : rng() < 0.55 ? 'peak1' : 'peak2');
            if (backPeak) {
              const bs = tileSize * 1.12;
              ctx.drawImage(backPeak, px + tileSize * 0.08 - bs * 0.15, py + tileSize * 0.84 - bs * 0.86, bs, bs * 0.88);
            }
            if (mainPeak) {
              const ms = tileSize * 1.24;
              ctx.drawImage(mainPeak, px + tileSize * 0.5 - ms * 0.5, py + tileSize * 0.98 - ms * 0.86, ms, ms * 0.88);
            }
          }

          // Bonus resource seal medallion (our framed painted RPG icon!)
          if (tile.bonus && !clearCenter && cam.zoom >= 0.62) {
            const bm = BONUS_META[tile.bonus];
            const img = getResourceImage(bm.good);
            const r = Math.max(9, tileSize * 0.16);
            const bx = px + tileSize - r - 3;
            const by = py + tileSize - r - 3;
            if (img) {
              ctx.save();
              ctx.shadowColor = 'rgba(0,0,0,0.6)';
              ctx.shadowBlur = 4;
              ctx.drawImage(img, bx - r, by - r, r * 2, r * 2);
              ctx.restore();
            }
          }

          // Ancient Dungeon Ruins
          if (tile.dungeonId) {
            const dImg = getDungeonImage(Boolean(tile.dungeonExplored));
            if (dImg) {
              const ds = tileSize * 1.28;
              ctx.drawImage(dImg, px + tileSize / 2 - ds / 2, py + tileSize * 0.96 - ds * 0.9, ds, ds);
            }
            if (!tile.dungeonExplored) {
              // Animated floating golden arcane embers over active ruins
              for (let m = 0; m < 3; m++) {
                const ph = wavePhase * 2.1 + m * 2.09 + x;
                const mx = px + tileSize * (0.42 + m * 0.1) + Math.sin(ph) * 4;
                const my = py + tileSize * 0.34 - ((ph * 9) % 18);
                ctx.fillStyle = `rgba(255, 224, 128, ${0.4 + 0.45 * Math.sin(ph)})`;
                ctx.beginPath();
                ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          // Native Strongholds
          if (tile.nativeVillageId) {
            const v = s.villages.find((vl) => vl.id === tile.nativeVillageId);
            if (v) {
              const vImg = getVillageImage(v.tribe);
              if (vImg) {
                const vs = tileSize * 1.32;
                ctx.drawImage(vImg, px + tileSize / 2 - vs / 2, py + tileSize * 0.96 - vs * 0.88, vs, vs);
              }
              if (cam.zoom >= 0.72) {
                ctx.font = `600 ${Math.max(9, Math.round(tileSize * 0.145))}px Cinzel, Georgia, serif`;
                const tw = ctx.measureText(v.name).width + 12;
                const vx = px + tileSize / 2 - tw / 2;
                const vy = py + tileSize - 2;
                const vh = Math.max(13, tileSize * 0.19);
                ctx.fillStyle = 'rgba(22, 15, 9, 0.84)';
                ctx.strokeStyle = 'rgba(196, 158, 88, 0.6)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.roundRect(vx, vy, tw, vh, 4);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#efe0c0';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(v.name, px + tileSize / 2, vy + vh * 0.54);
              }
            }
          }

          // Evolutionary 3D Stone Castles
          if (tile.bastionId) {
            const b = s.bastions.find((bs) => bs.id === tile.bastionId);
            if (b) {
              const ownerColor =
                b.owner === s.config.kingdomId ? playerK.color :
                b.owner === 'royal' ? '#7d1e24' :
                s.rivals.find((r) => r.id === b.owner)?.color ?? '#555';
              const accent = b.owner === s.config.kingdomId ? playerK.accent : '#f2cf78';
              const tier = getBastionTier(b);
              const castleImg = getCastleImage(tier);
              const mult = tier === 3 ? 1.82 : tier === 2 ? 1.7 : 1.56;
              if (castleImg) {
                const cw = tileSize * mult;
                const ch = tileSize * mult;
                ctx.drawImage(castleImg, px + tileSize / 2 - cw / 2, py + tileSize * 0.98 - ch * 0.84, cw, ch);
              }

              // Fluttering kingdom-colored heraldic pennant atop the high keep
              drawPennant(
                ctx,
                px + tileSize * (tier === 3 ? 0.56 : tier === 2 ? 0.6 : 0.54),
                py + tileSize * (tier === 3 ? -0.34 : tier === 2 ? -0.32 : -0.18),
                Math.max(14, tileSize * 0.25),
                ownerColor,
                accent,
                wavePhase * 3.2 + x
              );

              // Subtle animated hearth smoke
              const smokeY = (ts * 0.015) % 22;
              ctx.fillStyle = `rgba(235, 228, 214, ${Math.max(0, 0.30 - smokeY * 0.013)})`;
              ctx.beginPath();
              ctx.arc(px + tileSize * 0.34, py - tileSize * 0.06 - smokeY, 3 + smokeY * 0.16, 0, Math.PI * 2);
              ctx.fill();

              // Obsidian-oak & burnished-gold nameplate ribbon
              if (cam.zoom >= 0.56) {
                ctx.font = `700 ${Math.max(10, Math.round(tileSize * 0.165))}px Cinzel, Georgia, serif`;
                const tw = ctx.measureText(b.name).width + 28;
                const bx = px + tileSize / 2 - tw / 2;
                const by = py + tileSize - 3;
                const bh = Math.max(17, tileSize * 0.25);

                ctx.fillStyle = 'rgba(24, 15, 8, 0.92)';
                ctx.strokeStyle = accent;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.roundRect(bx, by, tw, bh, 5);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = ownerColor;
                ctx.beginPath();
                ctx.arc(bx + bh * 0.5, by + bh * 0.5, bh * 0.44, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fff9e6';
                ctx.font = `bold ${Math.max(9, Math.round(bh * 0.58))}px Inter, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(b.colonists.length), bx + bh * 0.5, by + bh * 0.53);

                ctx.font = `700 ${Math.max(10, Math.round(tileSize * 0.16))}px Cinzel, Georgia, serif`;
                ctx.textAlign = 'left';
                ctx.fillStyle = '#f8e6be';
                ctx.fillText(b.name, bx + bh + 4, by + bh * 0.53);
              }
            }
          }
        }
      }

      // PASS 4: Organic Aged-Vellum Parchment Fog-of-War & Visibility Shading
      ctx.drawImage(fog, cam.x, cam.y, worldW, worldH);

      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const tile: Tile = s.tiles[y][x];
          if (!tile.explored) continue;
          const px = cam.x + x * tileSize;
          const py = cam.y + y * tileSize;
          if (!tile.visible) {
            ctx.fillStyle = 'rgba(32, 22, 12, 0.28)';
            ctx.fillRect(px, py, tileSize + 0.5, tileSize + 0.5);
          }
          if (reachable.has(`${x},${y}`)) {
            ctx.strokeStyle = disembarkRef.current ? '#74e88e' : '#f7d87c';
            ctx.fillStyle = disembarkRef.current
              ? 'rgba(116, 232, 142, 0.22)'
              : 'rgba(247, 216, 124, 0.19)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.roundRect(px + 3, py + 3, tileSize - 6, tileSize - 6, 8);
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // PASS 5: 3D Tall Ships & Sculpted Burnished-Gold D&D Unit Tokens
      for (const u of s.units) {
        if (u.location !== 'map' || u.aboardShipId) continue;
        const tile = s.tiles[u.y]?.[u.x];
        if (!tile || !tile.explored) continue;
        if (!tile.visible && u.owner !== s.config.kingdomId) continue;
        const px = cam.x + (u.x + 0.5) * tileSize;
        const py = cam.y + (u.y + 0.5) * tileSize;
        const color =
          u.owner === s.config.kingdomId ? playerK.color :
          u.owner === 'royal' ? '#7d1e24' :
          s.rivals.find((r) => r.id === u.owner)?.color ?? '#555';
        const accent = u.owner === s.config.kingdomId ? playerK.accent : '#f2cf78';
        const isShip = UNIT_DEFS[u.type].isShip;
        const bob = isShip ? Math.sin(wavePhase * 1.8 + u.x) * 2.5 : 0;

        // Pulsing golden tactical pedestal aura when selected
        if (u.id === s.selectedUnitId) {
          const pulse = 0.22 + Math.sin(wavePhase * 3.1) * 0.08;
          ctx.strokeStyle = '#ffe58f';
          ctx.fillStyle = `rgba(255, 224, 128, ${pulse})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(px, py + tileSize * (isShip ? 0.16 : 0.04), tileSize * 0.45, tileSize * (isShip ? 0.24 : 0.42), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const sprite = getUnitImage(u.type);
        if (isShip) {
          // Soft water wake ellipse beneath ship hull
          ctx.save();
          ctx.strokeStyle = 'rgba(220, 245, 250, 0.38)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(px, py + tileSize * 0.2 + bob * 0.4, tileSize * 0.36, tileSize * 0.11, 0, 0.15, Math.PI - 0.15);
          ctx.stroke();
          ctx.restore();
          if (sprite) {
            const ss = tileSize * 1.24;
            ctx.drawImage(sprite, px - ss / 2, py - ss * 0.62 + bob, ss, ss);
          }
          drawPennant(ctx, px + tileSize * 0.05, py - tileSize * 0.46 + bob, Math.max(10, tileSize * 0.18), color, accent, wavePhase * 3.6 + u.x);
        } else {
          // Subtle kingdom-colored halo ring beneath sculpted bronze D&D token
          const tr = tileSize * 0.42;
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(2.5, tileSize * 0.05);
          ctx.beginPath();
          ctx.arc(px, py - tileSize * 0.04, tr, 0, Math.PI * 2);
          ctx.stroke();
          if (sprite) {
            const ts2 = tileSize * 0.88;
            ctx.drawImage(sprite, px - ts2 / 2, py - ts2 / 2 - tileSize * 0.04, ts2, ts2);
          }
          ctx.restore();
        }

        // Passenger count seal on ships
        const pax = getPassengers(s, u.id).length;
        if (pax > 0) {
          ctx.fillStyle = accent;
          ctx.strokeStyle = '#24170c';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px - tileSize * 0.3, py - tileSize * 0.28 + bob, tileSize * 0.135, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#201207';
          ctx.font = `bold ${Math.round(tileSize * 0.15)}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(pax), px - tileSize * 0.3, py - tileSize * 0.27 + bob);
        }

        // Movement-ready emerald gem pip
        if (u.owner === s.config.kingdomId && u.moves > 0) {
          ctx.fillStyle = u.fortified ? '#cbd5e1' : '#5ef284';
          ctx.strokeStyle = '#13301b';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px + tileSize * 0.3, py - tileSize * 0.28 + bob, tileSize * 0.088, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Compact HP bar if damaged
        if (u.hp < u.maxHp) {
          const w = tileSize * 0.6;
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(px - w / 2, py + tileSize * 0.36, w, 4.5);
          ctx.fillStyle = u.hp / u.maxHp > 0.45 ? '#6ad46e' : '#e0584d';
          ctx.fillRect(px - w / 2, py + tileSize * 0.36, w * (u.hp / u.maxHp), 4.5);
        }
      }

      // Eastern Old World golden route inscription
      const edgeX = cam.x + (s.width - 1.0) * tileSize;
      if (edgeX > 0 && edgeX < rect.width + 60) {
        ctx.save();
        ctx.translate(edgeX, Math.max(120, rect.height / 2));
        ctx.rotate(-Math.PI / 2);
        ctx.font = '700 13px Cinzel, Georgia, serif';
        ctx.fillStyle = 'rgba(232, 198, 118, 0.84)';
        ctx.textAlign = 'center';
        ctx.fillText('← ROUTE DE L’ANCIEN CONTINENT →', 0, 0);
        ctx.restore();
      }

      // Warm chiaroscuro frame vignette
      const grad = ctx.createRadialGradient(
        rect.width / 2,
        rect.height / 2,
        Math.min(rect.width, rect.height) * 0.34,
        rect.width / 2,
        rect.height / 2,
        Math.max(rect.width, rect.height) * 0.74
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(12, 8, 4, 0.44)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      ctx.restore();
      if (miniOpen) renderMinimap(s, rect, atlas, fog);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [miniOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      ...dragRef.current,
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camStartX: camRef.current.x,
      camStartY: camRef.current.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 8) dragRef.current.moved = true;
    camRef.current.x = dragRef.current.camStartX + dx;
    camRef.current.y = dragRef.current.camStartY + dy;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const moved = dragRef.current.moved;
    dragRef.current.active = false;
    if (!moved && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const tileSize = TILE_BASE * camRef.current.zoom;
      const tx = Math.floor((e.clientX - rect.left - camRef.current.x) / tileSize);
      const ty = Math.floor((e.clientY - rect.top - camRef.current.y) / tileSize);
      if (tx >= 0 && ty >= 0 && tx < stateRef.current.width && ty < stateRef.current.height) {
        onSelectTile(tx, ty);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const prevZoom = camRef.current.zoom;
    const nextZoom = Math.max(0.45, Math.min(2.0, prevZoom * factor));
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      camRef.current.x = mx - (mx - camRef.current.x) * (nextZoom / prevZoom);
      camRef.current.y = my - (my - camRef.current.y) * (nextZoom / prevZoom);
    }
    camRef.current.zoom = nextZoom;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      dragRef.current.pinchDist = d;
      dragRef.current.pinchZoom = camRef.current.zoom;
      dragRef.current.moved = true;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2 && dragRef.current.pinchDist > 0) {
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      camRef.current.zoom = Math.max(0.45, Math.min(2.0, dragRef.current.pinchZoom * (d / dragRef.current.pinchDist)));
    }
  };

  const adjustZoom = (mult: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const prev = camRef.current.zoom;
    const next = Math.max(0.45, Math.min(2.0, prev * mult));
    if (rect) {
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      camRef.current.x = cx - (cx - camRef.current.x) * (next / prev);
      camRef.current.y = cy - (cy - camRef.current.y) * (next / prev);
    }
    camRef.current.zoom = next;
  };

  const handleRecenter = () => {
    const target =
      state.units.find((u) => u.id === state.selectedUnitId && u.location === 'map') ??
      state.bastions.find((b) => b.owner === state.config.kingdomId) ??
      state.units.find((u) => u.owner === state.config.kingdomId && u.location === 'map');
    if (target) centerOnTile(target.x, target.y);
  };

  const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const mc = miniRef.current;
    if (!mc) return;
    const r = mc.getBoundingClientRect();
    const tx = ((e.clientX - r.left) / r.width) * state.width;
    const ty = ((e.clientY - r.top) / r.height) * state.height;
    centerOnTile(tx, ty);
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => { dragRef.current.active = false; }}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          touchAction: 'none',
          cursor: 'grab',
        }}
      />

      <div className="minimap-wrap">
        {miniOpen && (
          <canvas
            ref={miniRef}
            width={176}
            height={124}
            onClick={handleMinimapClick}
            className="minimap-canvas"
            title="Cliquez pour naviguer sur la carte"
          />
        )}
        <button
          className="map-ctrl-btn"
          onClick={() => setMiniOpen((v) => !v)}
          aria-label={miniOpen ? 'Masquer la mini-carte' : 'Afficher la mini-carte'}
          title="Mini-carte"
        >
          <MapIcon size={17} />
        </button>
      </div>

      <div className="map-controls">
        <button className="map-ctrl-btn" onClick={() => adjustZoom(1.22)} aria-label="Zoomer">
          <Plus size={18} />
        </button>
        <button className="map-ctrl-btn" onClick={() => adjustZoom(0.82)} aria-label="Dézoomer">
          <Minus size={18} />
        </button>
        <button className="map-ctrl-btn" onClick={handleRecenter} aria-label="Recentrer sur l'unité">
          <Crosshair size={18} />
        </button>
      </div>
    </>
  );
};

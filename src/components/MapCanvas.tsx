import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Map as MapIcon, Minus, Plus } from 'lucide-react';
import { BONUS_META, KINGDOMS, UNIT_DEFS } from '../game/constants';
import { getPassengers, getReachableTiles, isLandTerrain } from '../game/engine';
import { getCastleImage, getDungeonImage, getResourceImage, getUnitImage, getVillageImage } from '../game/sprites';
import type { Bastion, GameState, TerrainType, Tile } from '../game/types';

interface MapCanvasProps {
  state: GameState;
  disembarkMode: boolean;
  onSelectTile: (x: number, y: number) => void;
  focusRequest: { x: number; y: number; seq: number } | null;
}

const TILE_BASE = 68;

const BIOME_COLORS: Record<TerrainType, [string, string, string]> = {
  high_seas: ['#102b3d', '#143449', '#1b435c'],
  ocean: ['#19445e', '#1f506e', '#265f80'],
  coast: ['#2a7087', '#338199', '#419ab0'],
  plains: ['#8fa856', '#9bb360', '#7e9649'],
  meadow: ['#74a658', '#83b565', '#64914a'],
  forest: ['#416b3b', '#365b31', '#4d7a45'],
  hills: ['#9e8759', '#b09866', '#8a7449'],
  mountains: ['#736c63', '#857d73', '#5c564e'],
  marsh: ['#4b6b56', '#567862', '#3d5947'],
};

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildTerrainTextures(): Map<string, HTMLCanvasElement> {
  const map = new Map<string, HTMLCanvasElement>();
  const terrains = Object.keys(BIOME_COLORS) as TerrainType[];
  const S = 96;

  for (const t of terrains) {
    const [base, light, dark] = BIOME_COLORS[t];
    for (let v = 0; v < 3; v++) {
      const c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      const g = c.getContext('2d')!;
      const rng = seededRand(t.charCodeAt(0) * 997 + t.charCodeAt(2) * 31 + v * 71);

      g.fillStyle = base;
      g.fillRect(0, 0, S, S);

      // Soft painterly gouache dabs
      for (let i = 0; i < 36; i++) {
        const cx = rng() * S;
        const cy = rng() * S;
        const rx = 10 + rng() * 20;
        const ry = 7 + rng() * 14;
        g.fillStyle = i % 2 === 0 ? light : dark;
        g.globalAlpha = 0.14 + rng() * 0.14;
        g.beginPath();
        g.ellipse(cx, cy, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }

      // Fine surface texture details
      g.globalAlpha = 0.3;
      if (t === 'plains' || t === 'meadow') {
        for (let i = 0; i < 24; i++) {
          const x = rng() * S;
          const y = rng() * S;
          g.strokeStyle = i % 3 === 0 ? '#cad87c' : '#5e7a35';
          g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + (rng() - 0.5) * 4, y - 4 - rng() * 4);
          g.stroke();
          if (t === 'meadow' && i % 4 === 0) {
            g.fillStyle = i % 8 === 0 ? '#fff2b0' : '#f7d1dc';
            g.globalAlpha = 0.65;
            g.beginPath();
            g.arc(x, y - 3, 1.8, 0, Math.PI * 2);
            g.fill();
            g.globalAlpha = 0.3;
          }
        }
      } else if (t === 'marsh') {
        for (let i = 0; i < 10; i++) {
          g.fillStyle = '#2c5c52';
          g.globalAlpha = 0.35;
          g.beginPath();
          g.ellipse(rng() * S, rng() * S, 9 + rng() * 10, 4 + rng() * 4, 0, 0, Math.PI * 2);
          g.fill();
        }
      } else if (t === 'hills' || t === 'mountains') {
        for (let i = 0; i < 18; i++) {
          g.fillStyle = i % 2 === 0 ? '#dfd2b5' : '#4a4137';
          g.globalAlpha = 0.16;
          g.fillRect(rng() * S, rng() * S, 3 + rng() * 5, 2 + rng() * 3);
        }
      }

      // Subtle paper grain
      g.globalAlpha = 0.06;
      for (let i = 0; i < 45; i++) {
        g.fillStyle = i % 2 === 0 ? '#fff5df' : '#1b1108';
        g.fillRect(rng() * S, rng() * S, 2, 2);
      }

      map.set(`${t}_${v}`, c);
    }
  }

  // Antique cartographer parchment fog tile
  const fog = document.createElement('canvas');
  fog.width = 128;
  fog.height = 128;
  const fg = fog.getContext('2d')!;
  const fr = seededRand(8123);
  fg.fillStyle = '#d9c396';
  fg.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 45; i++) {
    fg.fillStyle = i % 2 === 0 ? '#ead7b0' : '#bfa372';
    fg.globalAlpha = 0.22;
    fg.beginPath();
    fg.ellipse(fr() * 128, fr() * 128, 14 + fr() * 24, 10 + fr() * 20, fr() * 3, 0, Math.PI * 2);
    fg.fill();
  }
  fg.globalAlpha = 0.12;
  fg.strokeStyle = '#6e4d28';
  fg.lineWidth = 0.8;
  fg.beginPath();
  fg.moveTo(0, 64); fg.lineTo(128, 64);
  fg.moveTo(64, 0); fg.lineTo(64, 128);
  fg.moveTo(0, 0); fg.lineTo(128, 128);
  fg.stroke();
  map.set('parchment_fog', fog);

  return map;
}

function getBastionTier(b: Bastion): 1 | 2 | 3 {
  if (b.buildings.includes('ramparts') || b.colonists.length >= 5 || b.buildings.length >= 4) return 3;
  if (b.buildings.includes('palisade') || b.colonists.length >= 3 || b.buildings.length >= 2) return 2;
  return 1;
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  state,
  disembarkMode,
  onSelectTile,
  focusRequest,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const texturesRef = useRef<Map<string, HTMLCanvasElement> | null>(null);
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
    if (!texturesRef.current) {
      texturesRef.current = buildTerrainTextures();
    }
  }, []);

  useEffect(() => {
    if (!camRef.current.initialized) {
      const target =
        state.units.find((u) => u.id === state.selectedUnitId && u.location === 'map') ??
        state.bastions.find((b) => b.owner === state.config.kingdomId) ??
        { x: state.width - 5, y: Math.floor(state.height / 2) };
      camRef.current.zoom = window.innerWidth < 640 ? 0.85 : 1.0;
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

  // Main 60fps Canvas 2D painterly renderer
  useEffect(() => {
    let raf = 0;

    const renderMinimap = (s: GameState, rect: DOMRect) => {
      const mc = miniRef.current;
      if (!mc) return;
      const mctx = mc.getContext('2d');
      if (!mctx) return;
      const mw = mc.width;
      const mh = mc.height;
      mctx.fillStyle = '#d4bd8f';
      mctx.fillRect(0, 0, mw, mh);

      const tw = mw / s.width;
      const th = mh / s.height;
      for (let y = 0; y < s.height; y++) {
        for (let x = 0; x < s.width; x++) {
          const t = s.tiles[y][x];
          if (!t.explored) continue;
          mctx.fillStyle = BIOME_COLORS[t.terrain][0];
          mctx.fillRect(x * tw, y * th, tw + 0.6, th + 0.6);
        }
      }
      for (const b of s.bastions) {
        if (!s.tiles[b.y]?.[b.x]?.explored) continue;
        mctx.fillStyle = b.owner === s.config.kingdomId ? '#ffe280' : '#d44c4c';
        mctx.fillRect(b.x * tw - 1.5, b.y * th - 1.5, tw + 3, th + 3);
      }
      for (const u of s.units) {
        if (u.location !== 'map' || u.aboardShipId || u.owner !== s.config.kingdomId) continue;
        mctx.fillStyle = '#6fe388';
        mctx.beginPath();
        mctx.arc((u.x + 0.5) * tw, (u.y + 0.5) * th, 2.2, 0, Math.PI * 2);
        mctx.fill();
      }
      // Viewport frame
      const tileSize = TILE_BASE * camRef.current.zoom;
      const vx = (-camRef.current.x / tileSize) * tw;
      const vy = (-camRef.current.y / tileSize) * th;
      const vw = (rect.width / tileSize) * tw;
      const vh = (rect.height / tileSize) * th;
      mctx.strokeStyle = '#fff3c4';
      mctx.lineWidth = 1.4;
      mctx.strokeRect(vx, vy, vw, vh);
    };

    const render = (ts: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;
      const textures = texturesRef.current;
      const cam = camRef.current;
      const tileSize = TILE_BASE * cam.zoom;
      const playerK = KINGDOMS[s.config.kingdomId];
      const wavePhase = ts * 0.0014;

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

      // Aged deep sea border
      ctx.fillStyle = '#0f2534';
      ctx.fillRect(0, 0, rect.width, rect.height);

      // Reachable tile highlights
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

      const fogTex = textures?.get('parchment_fog');

      // PASS 1: Painted Terrain Bases + Coastlines & Sandy Beaches
      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const tile: Tile = s.tiles[y][x];
          const px = cam.x + x * tileSize;
          const py = cam.y + y * tileSize;

          if (!tile.explored) {
            if (fogTex) {
              ctx.drawImage(fogTex, px, py, tileSize + 0.8, tileSize + 0.8);
            } else {
              ctx.fillStyle = '#d4bd8f';
              ctx.fillRect(px, py, tileSize + 0.8, tileSize + 0.8);
            }
            if ((x * 7 + y * 13) % 23 === 0 && cam.zoom >= 0.65) {
              ctx.strokeStyle = 'rgba(110, 74, 34, 0.28)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(px + tileSize * 0.5, py + tileSize * 0.16);
              ctx.lineTo(px + tileSize * 0.5, py + tileSize * 0.84);
              ctx.moveTo(px + tileSize * 0.16, py + tileSize * 0.5);
              ctx.lineTo(px + tileSize * 0.84, py + tileSize * 0.5);
              ctx.moveTo(px + tileSize * 0.3, py + tileSize * 0.3);
              ctx.lineTo(px + tileSize * 0.7, py + tileSize * 0.7);
              ctx.stroke();
            }
            continue;
          }

          const variant = (x * 13 + y * 7) % 3;
          const tex = textures?.get(`${tile.terrain}_${variant}`);
          if (tex) {
            ctx.drawImage(tex, px, py, tileSize + 0.7, tileSize + 0.7);
          } else {
            ctx.fillStyle = BIOME_COLORS[tile.terrain][0];
            ctx.fillRect(px, py, tileSize + 0.7, tileSize + 0.7);
          }

          // Sandy coastlines + animated lapping sea foam where land meets water
          if (isLandTerrain(tile.terrain)) {
            const coastN = y > 0 && !isTileLand(x, y - 1);
            const coastS = y < s.height - 1 && !isTileLand(x, y + 1);
            const coastW = x > 0 && !isTileLand(x - 1, y);
            const coastE = x < s.width - 1 && !isTileLand(x + 1, y);
            const sandW = Math.max(5, tileSize * 0.13);
            const foam = Math.sin(wavePhase * 1.4 + x * 0.9 + y * 0.6) * 2.2;

            // Soft shallow-water turquoise halo outside land edges
            ctx.fillStyle = 'rgba(72, 180, 200, 0.28)';
            if (coastN) ctx.fillRect(px - 2, py - sandW * 0.9, tileSize + 4, sandW);
            if (coastS) ctx.fillRect(px - 2, py + tileSize - 1, tileSize + 4, sandW * 0.9);
            if (coastW) ctx.fillRect(px - sandW * 0.9, py - 2, sandW, tileSize + 4);
            if (coastE) ctx.fillRect(px + tileSize - 1, py - 2, sandW * 0.9, tileSize + 4);

            // Warm sandy beach rounded corners
            ctx.fillStyle = '#dec489';
            if (coastN) {
              ctx.beginPath();
              ctx.roundRect(px - 1, py - 1, tileSize + 2, sandW, coastW || coastE ? 8 : 3);
              ctx.fill();
            }
            if (coastS) {
              ctx.beginPath();
              ctx.roundRect(px - 1, py + tileSize - sandW + 1, tileSize + 2, sandW, coastW || coastE ? 8 : 3);
              ctx.fill();
            }
            if (coastW) {
              ctx.beginPath();
              ctx.roundRect(px - 1, py - 1, sandW, tileSize + 2, coastN || coastS ? 8 : 3);
              ctx.fill();
            }
            if (coastE) {
              ctx.beginPath();
              ctx.roundRect(px + tileSize - sandW + 1, py - 1, sandW, tileSize + 2, coastN || coastS ? 8 : 3);
              ctx.fill();
            }

            // Animated sea foam crests
            ctx.strokeStyle = 'rgba(238, 251, 255, 0.62)';
            ctx.lineWidth = Math.max(1.5, tileSize * 0.032);
            ctx.lineCap = 'round';
            if (coastN) {
              ctx.beginPath(); ctx.moveTo(px + 2, py - 3 + foam * 0.35); ctx.quadraticCurveTo(px + tileSize / 2, py - 6 + foam * 0.5, px + tileSize - 2, py - 3 + foam * 0.35); ctx.stroke();
            }
            if (coastS) {
              ctx.beginPath(); ctx.moveTo(px + 2, py + tileSize + 3 - foam * 0.35); ctx.quadraticCurveTo(px + tileSize / 2, py + tileSize + 6 - foam * 0.5, px + tileSize - 2, py + tileSize + 3 - foam * 0.35); ctx.stroke();
            }
            if (coastW) {
              ctx.beginPath(); ctx.moveTo(px - 3 + foam * 0.35, py + 2); ctx.quadraticCurveTo(px - 6 + foam * 0.5, py + tileSize / 2, px - 3 + foam * 0.35, py + tileSize - 2); ctx.stroke();
            }
            if (coastE) {
              ctx.beginPath(); ctx.moveTo(px + tileSize + 3 - foam * 0.35, py + 2); ctx.quadraticCurveTo(px + tileSize + 6 - foam * 0.5, py + tileSize / 2, px + tileSize + 3 - foam * 0.35, py + tileSize - 2); ctx.stroke();
            }
          } else {
            // Animated wave crests
            ctx.strokeStyle = 'rgba(210, 238, 252, 0.2)';
            ctx.lineWidth = Math.max(1, tileSize * 0.022);
            const off = Math.sin(wavePhase + x * 0.8 + y * 0.6) * 4;
            ctx.beginPath();
            ctx.moveTo(px + tileSize * 0.16 + off, py + tileSize * 0.4);
            ctx.quadraticCurveTo(px + tileSize * 0.34 + off, py + tileSize * 0.33, px + tileSize * 0.52 + off, py + tileSize * 0.4);
            ctx.moveTo(px + tileSize * 0.44 - off * 0.8, py + tileSize * 0.72);
            ctx.quadraticCurveTo(px + tileSize * 0.64 - off * 0.8, py + tileSize * 0.66, px + tileSize * 0.82 - off * 0.8, py + tileSize * 0.72);
            ctx.stroke();

            if (tile.terrain === 'high_seas' && x === s.width - 2) {
              ctx.strokeStyle = 'rgba(242, 207, 120, 0.5)';
              ctx.lineWidth = 2;
              ctx.setLineDash([6, 6]);
              ctx.beginPath();
              ctx.moveTo(px + 2, py);
              ctx.lineTo(px + 2, py + tileSize);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }

          // Subtle hex-like carved grid line
          ctx.strokeStyle = isLandTerrain(tile.terrain) ? 'rgba(28, 20, 8, 0.1)' : 'rgba(220, 240, 255, 0.06)';
          ctx.lineWidth = 0.9;
          ctx.strokeRect(px, py, tileSize, tileSize);

          // Continuous curved rivers
          if (tile.river) {
            const cx = px + tileSize / 2;
            const cy = py + tileSize / 2;
            const w = Math.max(4, tileSize * 0.13);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const drawLink = (nx: number, ny: number) => {
              if (!isTileRiverOrWater(nx, ny)) return;
              const mx = (cx + (cam.x + (nx + 0.5) * tileSize)) / 2;
              const my = (cy + (cam.y + (ny + 0.5) * tileSize)) / 2;
              ctx.strokeStyle = '#246c8a';
              ctx.lineWidth = w + 3;
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
              ctx.strokeStyle = '#49a8cc';
              ctx.lineWidth = w;
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
              ctx.strokeStyle = 'rgba(218, 245, 255, 0.5)';
              ctx.lineWidth = Math.max(1.2, w * 0.25);
              ctx.beginPath(); ctx.moveTo(cx - 1, cy - 1); ctx.lineTo(mx - 1, my - 1); ctx.stroke();
            };
            drawLink(x - 1, y); drawLink(x + 1, y); drawLink(x, y - 1); drawLink(x, y + 1);
            ctx.fillStyle = '#49a8cc';
            ctx.beginPath(); ctx.arc(cx, cy, w * 0.55, 0, Math.PI * 2); ctx.fill();
          }

          // Farmed golden fields
          if (tile.farmed) {
            ctx.strokeStyle = 'rgba(237, 206, 104, 0.85)';
            ctx.lineWidth = Math.max(1.5, tileSize * 0.032);
            for (let f = 0.22; f <= 0.78; f += 0.18) {
              ctx.beginPath();
              ctx.moveTo(px + tileSize * 0.14, py + tileSize * f);
              ctx.lineTo(px + tileSize * 0.86, py + tileSize * f);
              ctx.stroke();
            }
          }

          // Continuous paved roads + stone bridges over rivers
          if (tile.road) {
            const cx = px + tileSize / 2;
            const cy = py + tileSize / 2;
            ctx.strokeStyle = '#6b5335';
            ctx.lineWidth = Math.max(4, tileSize * 0.11);
            ctx.lineCap = 'round';
            const linkRoad = (nx: number, ny: number) => {
              const nt = s.tiles[ny]?.[nx];
              if (!nt || (!nt.road && !nt.bastionId)) return;
              const mx = (cx + (cam.x + (nx + 0.5) * tileSize)) / 2;
              const my = (cy + (cam.y + (ny + 0.5) * tileSize)) / 2;
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
              ctx.strokeStyle = '#d9be8b';
              ctx.lineWidth = Math.max(2.5, tileSize * 0.075);
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
              ctx.strokeStyle = '#6b5335';
              ctx.lineWidth = Math.max(4, tileSize * 0.11);
            };
            linkRoad(x - 1, y); linkRoad(x + 1, y); linkRoad(x, y - 1); linkRoad(x, y + 1);
            if (tile.river) {
              ctx.fillStyle = '#c4b698';
              ctx.strokeStyle = '#5c4b37';
              ctx.lineWidth = 1.4;
              ctx.fillRect(cx - tileSize * 0.14, cy - tileSize * 0.1, tileSize * 0.28, tileSize * 0.2);
              ctx.strokeRect(cx - tileSize * 0.14, cy - tileSize * 0.1, tileSize * 0.28, tileSize * 0.2);
            }
          }
        }
      }

      // PASS 2: Fine 2.5D Reliefs (Forest canopies, Alpine Peaks, Hills) + Resource Medallions
      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const tile: Tile = s.tiles[y][x];
          if (!tile.explored) continue;
          const px = cam.x + x * tileSize;
          const py = cam.y + y * tileSize;
          const rng = seededRand(x * 733 + y * 197 + s.seed);

          // Skip dense props right under castles/villages
          const clearCenter = Boolean(tile.bastionId || tile.nativeVillageId || tile.dungeonId);

          if (tile.terrain === 'forest' && !clearCenter) {
            const count = 7;
            for (let i = 0; i < count; i++) {
              const tx = px + tileSize * (0.14 + rng() * 0.72);
              const ty = py + tileSize * (0.18 + rng() * 0.66);
              const rad = tileSize * (0.11 + rng() * 0.055);
              // Drop shadow
              ctx.fillStyle = 'rgba(14, 28, 12, 0.34)';
              ctx.beginPath();
              ctx.ellipse(tx + rad * 0.38, ty + rad * 0.6, rad * 0.9, rad * 0.45, 0, 0, Math.PI * 2);
              ctx.fill();
              // Trunk
              ctx.fillStyle = '#472c15';
              ctx.fillRect(tx - rad * 0.14, ty + rad * 0.15, rad * 0.28, rad * 0.5);
              // Layered foliage crown
              ctx.fillStyle = '#1f4222';
              ctx.beginPath(); ctx.arc(tx, ty, rad, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = i % 2 === 0 ? '#3a7538' : '#4a8540';
              ctx.beginPath(); ctx.arc(tx - rad * 0.16, ty - rad * 0.18, rad * 0.74, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#7bb054';
              ctx.globalAlpha = 0.55;
              ctx.beginPath(); ctx.arc(tx - rad * 0.28, ty - rad * 0.3, rad * 0.36, 0, Math.PI * 2); ctx.fill();
              ctx.globalAlpha = 1;
            }
          } else if (tile.terrain === 'hills' && !clearCenter) {
            const drawHill = (hx: number, hy: number, r: number) => {
              ctx.fillStyle = '#7a663e';
              ctx.beginPath();
              ctx.ellipse(hx, hy, r, r * 0.56, 0, Math.PI, 0);
              ctx.fill();
              ctx.fillStyle = '#b59d69';
              ctx.beginPath();
              ctx.ellipse(hx - r * 0.15, hy - 1, r * 0.7, r * 0.44, 0, Math.PI, Math.PI * 1.82);
              ctx.fill();
            };
            drawHill(px + tileSize * 0.38, py + tileSize * 0.62, tileSize * 0.28);
            drawHill(px + tileSize * 0.66, py + tileSize * 0.72, tileSize * 0.24);
          } else if (tile.terrain === 'mountains' && !clearCenter) {
            const drawPeak = (mx: number, baseY: number, w: number, h: number) => {
              // Shadow face
              ctx.fillStyle = '#4f4a45';
              ctx.beginPath();
              ctx.moveTo(mx, baseY - h);
              ctx.lineTo(mx + w * 0.52, baseY);
              ctx.lineTo(mx, baseY);
              ctx.closePath();
              ctx.fill();
              // Sunlit face
              ctx.fillStyle = '#8f877d';
              ctx.beginPath();
              ctx.moveTo(mx, baseY - h);
              ctx.lineTo(mx - w * 0.52, baseY);
              ctx.lineTo(mx, baseY);
              ctx.closePath();
              ctx.fill();
              // Snow cap
              ctx.fillStyle = '#f5f1e6';
              ctx.beginPath();
              ctx.moveTo(mx, baseY - h);
              ctx.lineTo(mx - w * 0.2, baseY - h * 0.56);
              ctx.lineTo(mx - w * 0.05, baseY - h * 0.64);
              ctx.lineTo(mx + w * 0.08, baseY - h * 0.52);
              ctx.lineTo(mx + w * 0.22, baseY - h * 0.6);
              ctx.closePath();
              ctx.fill();
            };
            drawPeak(px + tileSize * 0.34, py + tileSize * 0.76, tileSize * 0.56, tileSize * 0.56);
            drawPeak(px + tileSize * 0.64, py + tileSize * 0.84, tileSize * 0.62, tileSize * 0.66);
          }

          // Bonus Resource Seal Medallion (illustrated SVG, zero emojis)
          if (tile.bonus && !clearCenter && cam.zoom >= 0.6) {
            const bm = BONUS_META[tile.bonus];
            const img = getResourceImage(bm.good);
            const r = tileSize * 0.135;
            const bx = px + tileSize - r - 3;
            const by = py + tileSize - r - 3;
            ctx.fillStyle = 'rgba(246, 232, 198, 0.92)';
            ctx.strokeStyle = '#8c6220';
            ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            if (img) ctx.drawImage(img, bx - r * 0.72, by - r * 0.72, r * 1.44, r * 1.44);
          }

          // Feathered parchment fog edge where explored meets unexplored
          const fW = tileSize * 0.24;
          if (y > 0 && !s.tiles[y - 1][x].explored) {
            const fg = ctx.createLinearGradient(px, py, px, py + fW);
            fg.addColorStop(0, 'rgba(217, 195, 150, 0.88)');
            fg.addColorStop(1, 'rgba(217, 195, 150, 0)');
            ctx.fillStyle = fg;
            ctx.fillRect(px, py, tileSize + 0.5, fW);
          }
          if (y < s.height - 1 && !s.tiles[y + 1][x].explored) {
            const fg = ctx.createLinearGradient(px, py + tileSize, px, py + tileSize - fW);
            fg.addColorStop(0, 'rgba(217, 195, 150, 0.88)');
            fg.addColorStop(1, 'rgba(217, 195, 150, 0)');
            ctx.fillStyle = fg;
            ctx.fillRect(px, py + tileSize - fW, tileSize + 0.5, fW);
          }
          if (x > 0 && !s.tiles[y][x - 1].explored) {
            const fg = ctx.createLinearGradient(px, py, px + fW, py);
            fg.addColorStop(0, 'rgba(217, 195, 150, 0.88)');
            fg.addColorStop(1, 'rgba(217, 195, 150, 0)');
            ctx.fillStyle = fg;
            ctx.fillRect(px, py, fW, tileSize + 0.5);
          }
          if (x < s.width - 1 && !s.tiles[y][x + 1].explored) {
            const fg = ctx.createLinearGradient(px + tileSize, py, px + tileSize - fW, py);
            fg.addColorStop(0, 'rgba(217, 195, 150, 0.88)');
            fg.addColorStop(1, 'rgba(217, 195, 150, 0)');
            ctx.fillStyle = fg;
            ctx.fillRect(px + tileSize - fW, py, fW, tileSize + 0.5);
          }

          // Warm parchment dim on explored-but-not-visible tiles
          if (!tile.visible) {
            ctx.fillStyle = 'rgba(46, 32, 16, 0.28)';
            ctx.fillRect(px, py, tileSize + 0.5, tileSize + 0.5);
          }

          // Reachable movement highlight
          if (reachable.has(`${x},${y}`)) {
            ctx.strokeStyle = disembarkRef.current ? '#6fe388' : '#ffe27a';
            ctx.fillStyle = disembarkRef.current
              ? 'rgba(111, 227, 136, 0.26)'
              : 'rgba(255, 226, 122, 0.24)';
            ctx.lineWidth = 2.4;
            ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
            ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
          }
        }
      }

      // PASS 3: Soft Drifting Cloud Shadows over the world
      ctx.save();
      ctx.globalAlpha = 0.09;
      ctx.fillStyle = '#0e1720';
      for (let i = 0; i < 6; i++) {
        const cx = ((ts * 0.012 * (1 + i * 0.15) + i * 310) % (rect.width + 420)) - 210;
        const cy = (i * 190 + 60) % Math.max(200, rect.height);
        ctx.beginPath();
        ctx.ellipse(cx, cy, 130 + i * 16, 52 + (i % 3) * 14, -0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // PASS 4: Ancient Dungeons, Native Villages & Evolutionary Castles
      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const tile: Tile = s.tiles[y][x];
          if (!tile.explored) continue;
          const px = cam.x + x * tileSize;
          const py = cam.y + y * tileSize;

          if (tile.dungeonId) {
            const img = getDungeonImage(Boolean(tile.dungeonExplored));
            if (img) {
              ctx.drawImage(img, px - tileSize * 0.05, py - tileSize * 0.12, tileSize * 1.1, tileSize * 1.1);
            }
          }

          if (tile.nativeVillageId) {
            const v = s.villages.find((vl) => vl.id === tile.nativeVillageId);
            if (v) {
              const img = getVillageImage(v.tribe);
              if (img) {
                ctx.drawImage(img, px - tileSize * 0.06, py - tileSize * 0.14, tileSize * 1.12, tileSize * 1.12);
              }
              if (cam.zoom >= 0.7) {
                ctx.font = `600 ${Math.max(9, Math.round(tileSize * 0.15))}px Cinzel, serif`;
                const tw = ctx.measureText(v.name).width + 10;
                ctx.fillStyle = 'rgba(30, 20, 11, 0.78)';
                ctx.fillRect(px + tileSize / 2 - tw / 2, py + tileSize - 2, tw, Math.max(12, tileSize * 0.2));
                ctx.fillStyle = '#f2dec0';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(v.name, px + tileSize / 2, py + tileSize + Math.max(4, tileSize * 0.08));
              }
            }
          }

          if (tile.bastionId) {
            const b = s.bastions.find((bs) => bs.id === tile.bastionId);
            if (b) {
              const ownerColor =
                b.owner === s.config.kingdomId ? playerK.color :
                b.owner === 'royal' ? '#7d1e24' :
                s.rivals.find((r) => r.id === b.owner)?.color ?? '#555';
              const accent = b.owner === s.config.kingdomId ? playerK.accent : '#f2cf78';
              const tier = getBastionTier(b);
              const castleImg = getCastleImage(tier, ownerColor, accent);
              if (castleImg) {
                const cw = tileSize * 1.48;
                const ch = tileSize * 1.32;
                ctx.drawImage(castleImg, px + tileSize / 2 - cw / 2, py + tileSize * 0.92 - ch, cw, ch);
              }

              // Subtle animated chimney smoke for lively castles
              const smokeY = ((ts * 0.014) % 18);
              ctx.fillStyle = `rgba(244, 240, 232, ${Math.max(0, 0.35 - smokeY * 0.018)})`;
              ctx.beginPath();
              ctx.arc(px + tileSize * 0.62, py - tileSize * 0.1 - smokeY, 3 + smokeY * 0.15, 0, Math.PI * 2);
              ctx.fill();

              // Gold-trimmed parchment banner ribbon
              if (cam.zoom >= 0.58) {
                ctx.font = `700 ${Math.max(10, Math.round(tileSize * 0.17))}px Cinzel, serif`;
                const tw = ctx.measureText(b.name).width + 26;
                const bx = px + tileSize / 2 - tw / 2;
                const by = py + tileSize - 4;
                const bh = Math.max(16, tileSize * 0.25);

                ctx.fillStyle = '#24170c';
                ctx.strokeStyle = accent;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.roundRect(bx, by, tw, bh, 5);
                ctx.fill();
                ctx.stroke();

                // Population crest circle on left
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

                // Bastion name
                ctx.font = `700 ${Math.max(10, Math.round(tileSize * 0.165))}px Cinzel, serif`;
                ctx.textAlign = 'left';
                ctx.fillStyle = '#f8e6be';
                ctx.fillText(b.name, bx + bh + 3, by + bh * 0.53);
              }
            }
          }
        }
      }

      // PASS 5: Illustrated Characters & Ships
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

        // Selected unit glowing pedestal ring
        if (u.id === s.selectedUnitId) {
          ctx.strokeStyle = '#ffe58f';
          ctx.fillStyle = `rgba(255, 224, 128, ${0.18 + Math.sin(wavePhase * 3) * 0.08})`;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.ellipse(px, py + tileSize * 0.12, tileSize * 0.44, tileSize * 0.25, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const sprite = getUnitImage(u.type, color, accent);
        const bob = UNIT_DEFS[u.type].isShip ? Math.sin(wavePhase * 1.8 + u.x) * 2.5 : 0;
        if (sprite) {
          const us = tileSize * 1.06;
          ctx.drawImage(sprite, px - us / 2, py - us * 0.58 + bob, us, us);
        }

        // Passenger badge on ships
        const pax = getPassengers(s, u.id).length;
        if (pax > 0) {
          ctx.fillStyle = accent;
          ctx.strokeStyle = '#24170c';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px - tileSize * 0.28, py - tileSize * 0.3 + bob, tileSize * 0.13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#201207';
          ctx.font = `bold ${Math.round(tileSize * 0.15)}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(pax), px - tileSize * 0.28, py - tileSize * 0.29 + bob);
        }

        // Movement ready emerald gem
        if (u.owner === s.config.kingdomId && u.moves > 0) {
          ctx.fillStyle = u.fortified ? '#cbd5e1' : '#5ef284';
          ctx.strokeStyle = '#13301b';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px + tileSize * 0.28, py - tileSize * 0.3 + bob, tileSize * 0.085, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // HP bar if damaged
        if (u.hp < u.maxHp) {
          const w = tileSize * 0.58;
          ctx.fillStyle = 'rgba(0,0,0,0.7)';
          ctx.fillRect(px - w / 2, py + tileSize * 0.32, w, 4.5);
          ctx.fillStyle = u.hp / u.maxHp > 0.45 ? '#6ad46e' : '#e0584d';
          ctx.fillRect(px - w / 2, py + tileSize * 0.32, w * (u.hp / u.maxHp), 4.5);
        }
      }

      // Eastern Old World golden nautical line
      const edgeX = cam.x + (s.width - 1.0) * tileSize;
      if (edgeX > 0 && edgeX < rect.width + 60) {
        ctx.save();
        ctx.translate(edgeX, Math.max(120, rect.height / 2));
        ctx.rotate(-Math.PI / 2);
        ctx.font = '700 13px Cinzel, serif';
        ctx.fillStyle = 'rgba(242, 207, 120, 0.85)';
        ctx.textAlign = 'center';
        ctx.fillText('← ROUTE DE L’ANCIEN CONTINENT →', 0, 0);
        ctx.restore();
      }

      // Subtle dark map frame vignette
      const grad = ctx.createRadialGradient(rect.width / 2, rect.height / 2, Math.min(rect.width, rect.height) * 0.35, rect.width / 2, rect.height / 2, Math.max(rect.width, rect.height) * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(12, 8, 4, 0.36)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      ctx.restore();
      if (miniOpen) renderMinimap(s, rect);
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

      {/* Interactive Cartographic Minimap */}
      <div className="minimap-wrap">
        {miniOpen && (
          <canvas
            ref={miniRef}
            width={168}
            height={118}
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

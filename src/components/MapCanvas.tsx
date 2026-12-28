import React, { useEffect, useRef } from 'react';
import { Crosshair, Minus, Plus } from 'lucide-react';
import { BONUS_META, KINGDOMS, TRIBE_META, UNIT_DEFS } from '../game/constants';
import { getPassengers, getReachableTiles } from '../game/engine';
import type { GameState, TerrainType, Tile, Unit } from '../game/types';

interface MapCanvasProps {
  state: GameState;
  disembarkMode: boolean;
  onSelectTile: (x: number, y: number) => void;
  focusRequest: { x: number; y: number; seq: number } | null;
}

const TILE_BASE = 54;

const TERRAIN_PALETTE: Record<TerrainType, [string, string]> = {
  high_seas: ['#17364d', '#12293b'],
  ocean: ['#1f4b66', '#183c52'],
  coast: ['#2e6f85', '#245d72'],
  plains: ['#8fa654', '#7e9448'],
  meadow: ['#6e9c55', '#5d8a47'],
  forest: ['#3d6e3f', '#2f5732'],
  hills: ['#947f57', '#7b6844'],
  mountains: ['#7d776f', '#605a54'],
  marsh: ['#4b6b58', '#3c5748'],
};

function drawUnitIcon(ctx: CanvasRenderingContext2D, unit: Unit, cx: number, cy: number, size: number, color: string, accent: string, passengers: number) {
  const isShip = UNIT_DEFS[unit.type].isShip;
  ctx.save();
  ctx.translate(cx, cy);

  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.34, size * 0.34, size * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isShip) {
    // Hull
    ctx.fillStyle = '#5c391c';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-size * 0.34, size * 0.08);
    ctx.lineTo(size * 0.34, size * 0.08);
    ctx.lineTo(size * 0.22, size * 0.28);
    ctx.lineTo(-size * 0.22, size * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mast & sails
    ctx.strokeStyle = '#3d2410';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.08);
    ctx.lineTo(0, -size * 0.34);
    ctx.stroke();

    ctx.fillStyle = unit.owner === 'royal' ? '#f5d4d4' : '#f7ead0';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.31);
    ctx.quadraticCurveTo(size * 0.28, -size * 0.14, 0, size * 0.02);
    ctx.quadraticCurveTo(-size * 0.14, -size * 0.14, 0, -size * 0.31);
    ctx.fill();

    // Pennant
    ctx.fillStyle = unit.owner === 'royal' ? '#a62a31' : color;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.34);
    ctx.lineTo(size * 0.22, -size * 0.39);
    ctx.lineTo(0, -size * 0.44);
    ctx.closePath();
    ctx.fill();

    if (passengers > 0) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-size * 0.26, -size * 0.24, size * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#201207';
      ctx.font = `bold ${Math.round(size * 0.19)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(passengers), -size * 0.26, -size * 0.23);
    }
  } else {
    // Shield medallion token
    ctx.fillStyle = unit.owner === 'royal' ? '#7d1e24' : color;
    ctx.strokeStyle = unit.fortified ? '#ffffff' : accent;
    ctx.lineWidth = unit.fortified ? 2.5 : 2;
    ctx.beginPath();
    ctx.arc(0, -size * 0.02, size * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const glyph =
      unit.type === 'colonist' ? '👤' :
      unit.type === 'pioneer' ? '⚒' :
      unit.type === 'scout' ? '🧭' :
      unit.type === 'guard' ? '🛡' :
      unit.type === 'paladin' ? '⚜' :
      unit.type === 'wagon' ? '🛞' :
      unit.type === 'siege_golem' ? '🗿' : '⚔';
    ctx.font = `${Math.round(size * 0.27)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff9e6';
    ctx.fillText(glyph, 0, -size * 0.01);
  }

  // Movement dot
  if (unit.moves > 0) {
    ctx.fillStyle = '#6fe388';
    ctx.beginPath();
    ctx.arc(size * 0.26, -size * 0.26, size * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18361f';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // HP bar if damaged
  if (unit.hp < unit.maxHp) {
    const w = size * 0.56;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(-w / 2, size * 0.28, w, 4);
    ctx.fillStyle = unit.hp / unit.maxHp > 0.45 ? '#6ad46e' : '#e0584d';
    ctx.fillRect(-w / 2, size * 0.28, w * (unit.hp / unit.maxHp), 4);
  }

  ctx.restore();
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  state,
  disembarkMode,
  onSelectTile,
  focusRequest,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const camRef = useRef({ x: 0, y: 0, zoom: 1.0, initialized: false });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    camStartX: number;
    camStartY: number;
    pinchDist: number;
    pinchZoom: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, camStartX: 0, camStartY: 0, pinchDist: 0, pinchZoom: 1 });
  const stateRef = useRef(state);
  const disembarkRef = useRef(disembarkMode);
  stateRef.current = state;
  disembarkRef.current = disembarkMode;

  const centerOnTile = (tx: number, ty: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const z = camRef.current.zoom;
    camRef.current.x = rect.width / 2 - (tx + 0.5) * TILE_BASE * z;
    camRef.current.y = rect.height / 2 - (ty + 0.5) * TILE_BASE * z;
  };

  useEffect(() => {
    if (!camRef.current.initialized) {
      const target =
        state.units.find((u) => u.id === state.selectedUnitId && u.location === 'map') ??
        state.bastions.find((b) => b.owner === state.config.kingdomId) ??
        { x: state.width - 5, y: Math.floor(state.height / 2) };
      camRef.current.zoom = window.innerWidth < 640 ? 0.92 : 1.08;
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
    if (focusRequest) {
      centerOnTile(focusRequest.x, focusRequest.y);
    }
  }, [focusRequest]);

  useEffect(() => {
    let raf = 0;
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
      const cam = camRef.current;
      const tileSize = TILE_BASE * cam.zoom;
      const playerK = KINGDOMS[s.config.kingdomId];

      ctx.save();
      ctx.scale(dpr, dpr);

      // Aged parchment sea frame backdrop
      ctx.fillStyle = '#18242e';
      ctx.fillRect(0, 0, rect.width, rect.height);

      // Compute reachable highlights
      const selUnit = s.units.find((u) => u.id === s.selectedUnitId && u.location === 'map');
      const reachable = new Set<string>();
      if (selUnit && selUnit.owner === s.config.kingdomId) {
        if (disembarkRef.current) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = selUnit.x + dx;
              const ny = selUnit.y + dy;
              if (nx >= 0 && ny >= 0 && nx < s.width && ny < s.height) {
                const t = s.tiles[ny][nx].terrain;
                if (t !== 'high_seas' && t !== 'ocean' && t !== 'coast') {
                  reachable.add(`${nx},${ny}`);
                }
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

      const wavePhase = ts * 0.0012;

      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const tile: Tile = s.tiles[y][x];
          const px = cam.x + x * tileSize;
          const py = cam.y + y * tileSize;

          if (!tile.explored) {
            // Illuminated antique parchment fog
            ctx.fillStyle = (x + y) % 2 === 0 ? '#d8c298' : '#d0b98c';
            ctx.fillRect(px, py, tileSize + 0.5, tileSize + 0.5);
            ctx.strokeStyle = 'rgba(120, 86, 44, 0.16)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px, py, tileSize, tileSize);
            if ((x * 7 + y * 13) % 29 === 0 && cam.zoom >= 0.7) {
              ctx.strokeStyle = 'rgba(116, 78, 36, 0.25)';
              ctx.beginPath();
              ctx.moveTo(px + tileSize * 0.5, py + tileSize * 0.22);
              ctx.lineTo(px + tileSize * 0.5, py + tileSize * 0.78);
              ctx.moveTo(px + tileSize * 0.22, py + tileSize * 0.5);
              ctx.lineTo(px + tileSize * 0.78, py + tileSize * 0.5);
              ctx.stroke();
            }
            continue;
          }

          const [c1, c2] = TERRAIN_PALETTE[tile.terrain];
          ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
          ctx.fillRect(px, py, tileSize + 0.5, tileSize + 0.5);

          // Water wave shimmer
          if (tile.terrain === 'ocean' || tile.terrain === 'high_seas' || tile.terrain === 'coast') {
            ctx.strokeStyle = 'rgba(205, 232, 245, 0.16)';
            ctx.lineWidth = 1.2;
            const offset = Math.sin(wavePhase + x * 0.7 + y * 0.5) * 3;
            ctx.beginPath();
            ctx.moveTo(px + tileSize * 0.18 + offset, py + tileSize * 0.45);
            ctx.quadraticCurveTo(px + tileSize * 0.35 + offset, py + tileSize * 0.38, px + tileSize * 0.52 + offset, py + tileSize * 0.45);
            ctx.stroke();
            if (tile.terrain === 'high_seas' && x === s.width - 2) {
              ctx.strokeStyle = 'rgba(242, 207, 120, 0.42)';
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(px + 1, py);
              ctx.lineTo(px + 1, py + tileSize);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }

          // Terrain painted details
          if (tile.terrain === 'forest') {
            const trees = [
              [0.3, 0.36],
              [0.65, 0.34],
              [0.47, 0.64],
            ];
            for (const [ox, oy] of trees) {
              ctx.fillStyle = '#244726';
              ctx.beginPath();
              ctx.arc(px + tileSize * ox, py + tileSize * oy, tileSize * 0.17, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#4e8a4a';
              ctx.beginPath();
              ctx.arc(px + tileSize * ox - 2, py + tileSize * oy - 2, tileSize * 0.11, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (tile.terrain === 'hills') {
            ctx.fillStyle = '#a89267';
            ctx.beginPath();
            ctx.arc(px + tileSize * 0.42, py + tileSize * 0.62, tileSize * 0.24, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#8b774f';
            ctx.beginPath();
            ctx.arc(px + tileSize * 0.66, py + tileSize * 0.68, tileSize * 0.19, Math.PI, 0);
            ctx.fill();
          } else if (tile.terrain === 'mountains') {
            ctx.fillStyle = '#5e5852';
            ctx.beginPath();
            ctx.moveTo(px + tileSize * 0.15, py + tileSize * 0.8);
            ctx.lineTo(px + tileSize * 0.5, py + tileSize * 0.18);
            ctx.lineTo(px + tileSize * 0.85, py + tileSize * 0.8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#eee8da';
            ctx.beginPath();
            ctx.moveTo(px + tileSize * 0.39, py + tileSize * 0.37);
            ctx.lineTo(px + tileSize * 0.5, py + tileSize * 0.18);
            ctx.lineTo(px + tileSize * 0.61, py + tileSize * 0.37);
            ctx.closePath();
            ctx.fill();
          } else if (tile.river) {
            ctx.strokeStyle = '#3b8fb3';
            ctx.lineWidth = Math.max(3, tileSize * 0.1);
            ctx.beginPath();
            ctx.moveTo(px, py + tileSize * 0.52);
            ctx.quadraticCurveTo(px + tileSize * 0.5, py + tileSize * 0.36, px + tileSize, py + tileSize * 0.54);
            ctx.stroke();
          }

          if (tile.farmed) {
            ctx.strokeStyle = '#e5c96f';
            ctx.lineWidth = 1.6;
            for (let f = 0.25; f <= 0.75; f += 0.25) {
              ctx.beginPath();
              ctx.moveTo(px + tileSize * 0.2, py + tileSize * f);
              ctx.lineTo(px + tileSize * 0.8, py + tileSize * f);
              ctx.stroke();
            }
          }

          if (tile.road) {
            ctx.strokeStyle = '#d1b07d';
            ctx.lineWidth = Math.max(2.5, tileSize * 0.08);
            ctx.beginPath();
            ctx.moveTo(px + tileSize * 0.1, py + tileSize * 0.5);
            ctx.lineTo(px + tileSize * 0.9, py + tileSize * 0.5);
            ctx.stroke();
          }

          // Subtle grid
          ctx.strokeStyle = 'rgba(20, 14, 6, 0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px, py, tileSize, tileSize);

          // Resource bonus emblem
          if (tile.bonus && !tile.bastionId && !tile.nativeVillageId && cam.zoom >= 0.6) {
            const bm = BONUS_META[tile.bonus];
            ctx.font = `${Math.round(tileSize * 0.26)}px sans-serif`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'bottom';
            ctx.fillText(bm.icon, px + tileSize - 3, py + tileSize - 2);
          }

          // Dim explored-but-not-visible tiles softly
          if (!tile.visible) {
            ctx.fillStyle = 'rgba(28, 19, 10, 0.26)';
            ctx.fillRect(px, py, tileSize, tileSize);
          }

          // Dungeon ruins marker
          if (tile.dungeonId) {
            ctx.save();
            ctx.translate(px + tileSize / 2, py + tileSize / 2);
            if (!tile.dungeonExplored) {
              ctx.fillStyle = `rgba(242, 200, 92, ${0.22 + Math.sin(wavePhase * 2) * 0.1})`;
              ctx.beginPath();
              ctx.arc(0, 0, tileSize * 0.36, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = tile.dungeonExplored ? '#696256' : '#3a2b1c';
            ctx.strokeStyle = tile.dungeonExplored ? '#9c927d' : '#f2cf78';
            ctx.lineWidth = 1.6;
            ctx.fillRect(-tileSize * 0.2, -tileSize * 0.18, tileSize * 0.4, tileSize * 0.36);
            ctx.strokeRect(-tileSize * 0.2, -tileSize * 0.18, tileSize * 0.4, tileSize * 0.36);
            ctx.font = `${Math.round(tileSize * 0.24)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tile.dungeonExplored ? '🪨' : '🏛', 0, 1);
            ctx.restore();
          }

          // Native village marker
          if (tile.nativeVillageId) {
            const v = s.villages.find((vl) => vl.id === tile.nativeVillageId);
            if (v) {
              const tMeta = TRIBE_META[v.tribe];
              ctx.save();
              ctx.translate(px + tileSize / 2, py + tileSize / 2);
              ctx.fillStyle = tMeta.color;
              ctx.strokeStyle = '#f3e1b4';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(0, -tileSize * 0.28);
              ctx.lineTo(tileSize * 0.28, tileSize * 0.2);
              ctx.lineTo(-tileSize * 0.28, tileSize * 0.2);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }
          }

          // Bastion marker
          if (tile.bastionId) {
            const b = s.bastions.find((bs) => bs.id === tile.bastionId);
            if (b) {
              const ownerColor =
                b.owner === s.config.kingdomId ? playerK.color :
                b.owner === 'royal' ? '#7d1e24' :
                s.rivals.find((r) => r.id === b.owner)?.color ?? '#555';
              const accent = b.owner === s.config.kingdomId ? playerK.accent : '#f2cf78';

              ctx.save();
              ctx.translate(px + tileSize / 2, py + tileSize / 2);
              // Keep silhouette
              ctx.fillStyle = '#d7ccb2';
              ctx.strokeStyle = '#2d2013';
              ctx.lineWidth = 1.5;
              ctx.fillRect(-tileSize * 0.28, -tileSize * 0.16, tileSize * 0.56, tileSize * 0.36);
              ctx.strokeRect(-tileSize * 0.28, -tileSize * 0.16, tileSize * 0.56, tileSize * 0.36);
              ctx.fillStyle = ownerColor;
              ctx.fillRect(-tileSize * 0.28, -tileSize * 0.28, tileSize * 0.56, tileSize * 0.13);
              // Population crest
              ctx.fillStyle = ownerColor;
              ctx.strokeStyle = accent;
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(tileSize * 0.26, -tileSize * 0.22, tileSize * 0.17, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#fff9e6';
              ctx.font = `bold ${Math.round(tileSize * 0.2)}px Inter, sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(b.colonists.length), tileSize * 0.26, -tileSize * 0.21);
              ctx.restore();

              if (cam.zoom >= 0.65) {
                ctx.font = `bold ${Math.max(10, Math.round(tileSize * 0.19))}px Cinzel, serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                ctx.fillStyle = 'rgba(18, 12, 6, 0.76)';
                const tw = ctx.measureText(b.name).width + 8;
                ctx.fillRect(px + tileSize / 2 - tw / 2, py + tileSize - 1, tw, Math.max(13, tileSize * 0.24));
                ctx.fillStyle = '#f8e6be';
                ctx.fillText(b.name, px + tileSize / 2, py + tileSize + 1);
              }
            }
          }

          // Reachable movement highlight
          if (reachable.has(`${x},${y}`)) {
            ctx.strokeStyle = disembarkRef.current ? '#6fe388' : '#f5d273';
            ctx.fillStyle = disembarkRef.current
              ? 'rgba(111, 227, 136, 0.25)'
              : 'rgba(245, 210, 115, 0.22)';
            ctx.lineWidth = 2;
            ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
            ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
          }
        }
      }

      // Draw units on top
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

        if (u.id === s.selectedUnitId) {
          ctx.strokeStyle = '#ffe58f';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(px, py, tileSize * (0.4 + Math.sin(wavePhase * 3) * 0.03), 0, Math.PI * 2);
          ctx.stroke();
        }
        drawUnitIcon(ctx, u, px, py, tileSize, color, accent, getPassengers(s, u.id).length);
      }

      // Eastern Old World subtle label
      const edgeX = cam.x + (s.width - 1.0) * tileSize;
      if (edgeX > 0 && edgeX < rect.width + 60) {
        ctx.save();
        ctx.translate(edgeX, Math.max(90, rect.height / 2));
        ctx.rotate(-Math.PI / 2);
        ctx.font = 'bold 13px Cinzel, serif';
        ctx.fillStyle = 'rgba(242, 207, 120, 0.78)';
        ctx.textAlign = 'center';
        ctx.fillText('← ANCIEN CONTINENT →', 0, 0);
        ctx.restore();
      }

      ctx.restore();
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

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
    const nextZoom = Math.max(0.5, Math.min(2.1, prevZoom * factor));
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
      camRef.current.zoom = Math.max(0.5, Math.min(2.1, dragRef.current.pinchZoom * (d / dragRef.current.pinchDist)));
    }
  };

  const adjustZoom = (mult: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const prev = camRef.current.zoom;
    const next = Math.max(0.5, Math.min(2.1, prev * mult));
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

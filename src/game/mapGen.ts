import { BONUS_META, MAP_DIMENSIONS, TRIBE_META } from './constants';
import type { BonusType, MapSizeId, NativeVillage, TerrainType, Tile, TribeKind } from './types';

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 0.137) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hashNoise(x0, y0, seed);
  const b = hashNoise(x0 + 1, y0, seed);
  const c = hashNoise(x0, y0 + 1, seed);
  const d = hashNoise(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export interface GeneratedWorld {
  width: number;
  height: number;
  tiles: Tile[][];
  villages: NativeVillage[];
  spawnShipPos: { x: number; y: number };
  rivalSpawns: Array<{ x: number; y: number }>;
  dungeonCount: number;
}

export function generateWorld(mapSize: MapSizeId, seed: number): GeneratedWorld {
  const { width, height, rivals } = MAP_DIMENSIONS[mapSize];
  const rng = createRng(seed);
  const tiles: Tile[][] = [];

  for (let y = 0; y < height; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < width; x++) {
      // Eastern sea lane for Old World transit
      const seaStart = width - 5;
      const distEast = x / width;
      const n1 = smoothNoise(x, y, 5.5, seed);
      const n2 = smoothNoise(x, y, 2.7, seed + 19);
      const elevRaw = n1 * 0.68 + n2 * 0.32;

      // Taper continent gracefully toward the eastern sea and top/bottom edges
      const eastMask = Math.max(0, 1 - Math.max(0, (distEast - 0.56) * 3.1));
      const northSouthMask = 1 - Math.pow(Math.abs((y / (height - 1)) * 2 - 1), 3.4) * 0.55;
      const elev = elevRaw * eastMask * northSouthMask;

      let terrain: TerrainType;
      if (x >= width - 2) {
        terrain = 'high_seas';
      } else if (x >= seaStart || elev < 0.25) {
        terrain = 'ocean';
      } else if (elev < 0.44) {
        terrain = rng() < 0.35 ? 'meadow' : 'plains';
      } else if (elev < 0.61) {
        terrain = rng() < 0.16 ? 'marsh' : 'forest';
      } else if (elev < 0.74) {
        terrain = 'hills';
      } else {
        terrain = 'mountains';
      }

      row.push({
        x,
        y,
        terrain,
        explored: false,
        visible: false,
      });
    }
    tiles.push(row);
  }

  // Ensure solid western landmass
  for (let y = 2; y < height - 2; y++) {
    for (let x = 1; x < Math.floor(width * 0.48); x++) {
      if (tiles[y][x].terrain === 'ocean') {
        tiles[y][x].terrain = rng() < 0.45 ? 'plains' : 'forest';
      }
    }
  }

  // Mark coastal water tiles adjacent to land
  const isLand = (t: TerrainType) => t !== 'high_seas' && t !== 'ocean' && t !== 'coast';
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (tiles[y][x].terrain === 'ocean') {
        let touchesLand = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < width && ny < height && isLand(tiles[ny][nx].terrain)) {
              touchesLand = true;
            }
          }
        }
        if (touchesLand) tiles[y][x].terrain = 'coast';
      }
    }
  }

  // Carve 2-3 rivers flowing east
  const riverCount = mapSize === 'large' ? 4 : mapSize === 'standard' ? 3 : 2;
  for (let r = 0; r < riverCount; r++) {
    let rx = Math.floor(2 + rng() * (width * 0.25));
    let ry = Math.floor(2 + ((r + 0.5) / riverCount) * (height - 4));
    for (let step = 0; step < width; step++) {
      if (rx >= width || ry <= 0 || ry >= height - 1) break;
      if (!isLand(tiles[ry][rx].terrain)) break;
      tiles[ry][rx].river = true;
      const roll = rng();
      rx += 1;
      if (roll < 0.25 && ry > 1) ry -= 1;
      else if (roll > 0.75 && ry < height - 2) ry += 1;
    }
  }

  // Scatter bonus resources
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tile = tiles[y][x];
      if (tile.terrain === 'coast' && rng() < 0.16) tile.bonus = 'fish';
      else if (tile.terrain === 'plains' && rng() < 0.17) tile.bonus = 'grain';
      else if (tile.terrain === 'meadow' && rng() < 0.2) tile.bonus = 'herbs';
      else if (tile.terrain === 'forest' && rng() < 0.18) tile.bonus = rng() < 0.55 ? 'timber' : 'game';
      else if (tile.terrain === 'hills' && rng() < 0.22) tile.bonus = 'iron_vein';
      else if (tile.terrain === 'mountains' && rng() < 0.25) tile.bonus = 'mithril';
      else if (tile.terrain === 'marsh' && rng() < 0.22) tile.bonus = 'crystal';
    }
  }

  // Pick a great coastal starting spot near the vertical center for the player ship
  const midY = Math.floor(height / 2);
  let spawnShipPos = { x: width - 4, y: midY };
  for (let x = width - 4; x >= 4; x--) {
    if (tiles[midY][x].terrain === 'coast') {
      spawnShipPos = { x, y: midY };
      break;
    }
  }
  // If midpoint missed, scan near midY
  if (tiles[spawnShipPos.y][spawnShipPos.x].terrain !== 'coast') {
    outer: for (let dist = 1; dist < Math.floor(height / 2); dist++) {
      for (const y of [midY - dist, midY + dist]) {
        if (y < 2 || y >= height - 2) continue;
        for (let x = width - 4; x >= 4; x--) {
          if (tiles[y][x].terrain === 'coast') {
            spawnShipPos = { x, y };
            break outer;
          }
        }
      }
    }
  }
  // Guarantee rich land right next to starting coast
  const landNear = [
    { dx: -1, dy: 0 },
    { dx: -1, dy: -1 },
    { dx: -1, dy: 1 },
  ];
  for (const off of landNear) {
    const lx = spawnShipPos.x + off.dx;
    const ly = spawnShipPos.y + off.dy;
    if (lx >= 1 && ly >= 1 && lx < width - 1 && ly < height - 1) {
      if (!isLand(tiles[ly][lx].terrain)) {
        tiles[ly][lx].terrain = off.dy === 0 ? 'plains' : off.dy < 0 ? 'forest' : 'hills';
      }
    }
  }
  const primaryLand = tiles[spawnShipPos.y][Math.max(1, spawnShipPos.x - 1)];
  if (!primaryLand.bonus) primaryLand.bonus = 'grain';
  if (spawnShipPos.y > 1 && tiles[spawnShipPos.y - 1][Math.max(1, spawnShipPos.x - 1)].terrain === 'forest') {
    tiles[spawnShipPos.y - 1][Math.max(1, spawnShipPos.x - 1)].bonus = 'timber';
  }

  // Place Native Villages
  const villageTarget = mapSize === 'large' ? 10 : mapSize === 'standard' ? 8 : 6;
  const tribes: TribeKind[] = ['wood_elves', 'dragonborn', 'deep_dwarves'];
  const villages: NativeVillage[] = [];
  const usedNames = new Set<string>();
  let tries = 0;

  while (villages.length < villageTarget && tries < 600) {
    tries++;
    const vx = Math.floor(2 + rng() * (width - 8));
    const vy = Math.floor(2 + rng() * (height - 4));
    const tile = tiles[vy][vx];
    if (!isLand(tile.terrain) || tile.nativeVillageId || tile.dungeonId) continue;
    const distStart = Math.hypot(vx - spawnShipPos.x, vy - spawnShipPos.y);
    if (distStart < 4) continue;
    if (villages.some((v) => Math.hypot(v.x - vx, v.y - vy) < 4)) continue;

    const tribe = tribes[villages.length % tribes.length];
    const meta = TRIBE_META[tribe];
    const namePool = meta.villageNames.filter((n) => !usedNames.has(n));
    const name = namePool[0] ?? `${meta.label} ${villages.length + 1}`;
    usedNames.add(name);
    const id = `village_${villages.length + 1}`;
    tile.nativeVillageId = id;
    villages.push({
      id,
      name,
      tribe,
      x: vx,
      y: vy,
      relation: 48 + Math.floor(rng() * 14),
      specialtyTaught: meta.specialty,
      desiredGood: meta.good,
      tradedThisTurn: false,
      giftsGiven: 0,
      raided: false,
    });
  }

  // Place Dungeons & Ancient Ruins
  const dungeonTarget = mapSize === 'large' ? 14 : mapSize === 'standard' ? 10 : 8;
  let dungeonCount = 0;
  tries = 0;
  while (dungeonCount < dungeonTarget && tries < 800) {
    tries++;
    const dx = Math.floor(1 + rng() * (width - 7));
    const dy = Math.floor(1 + rng() * (height - 2));
    const tile = tiles[dy][dx];
    if (!isLand(tile.terrain) || tile.nativeVillageId || tile.dungeonId) continue;
    if (Math.hypot(dx - spawnShipPos.x, dy - spawnShipPos.y) < 3) continue;
    let tooClose = false;
    for (let y = Math.max(0, dy - 2); y <= Math.min(height - 1, dy + 2); y++) {
      for (let x = Math.max(0, dx - 2); x <= Math.min(width - 1, dx + 2); x++) {
        if (tiles[y][x].dungeonId) tooClose = true;
      }
    }
    if (tooClose) continue;
    dungeonCount++;
    tile.dungeonId = `dungeon_${dungeonCount}`;
    tile.dungeonExplored = false;
  }

  // Place Rival coastal spawn locations well separated from the player
  const rivalSpawns: Array<{ x: number; y: number }> = [];
  const candidatesY = [3, height - 4];
  for (let i = 0; i < rivals; i++) {
    const targetY = candidatesY[i % candidatesY.length];
    let best: { x: number; y: number } | null = null;
    for (let x = Math.floor(width * 0.72); x >= 3; x--) {
      for (let y = Math.max(2, targetY - 2); y <= Math.min(height - 3, targetY + 2); y++) {
        const t = tiles[y][x];
        if (
          isLand(t.terrain) &&
          t.terrain !== 'mountains' &&
          !t.nativeVillageId &&
          !t.dungeonId &&
          Math.hypot(x - spawnShipPos.x, y - spawnShipPos.y) >= 7 &&
          rivalSpawns.every((rs) => Math.hypot(x - rs.x, y - rs.y) >= 6)
        ) {
          best = { x, y };
          break;
        }
      }
      if (best) break;
    }
    if (best) rivalSpawns.push(best);
  }

  // Sanity reference to BONUS_META so TS keeps import checked
  void (BONUS_META as Record<BonusType, unknown>);

  return { width, height, tiles, villages, spawnShipPos, rivalSpawns, dungeonCount };
}

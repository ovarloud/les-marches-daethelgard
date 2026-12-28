import {
  BASTION_NAMES,
  BONUS_META,
  BUILDINGS,
  DUNGEON_EVENTS,
  KINGDOMS,
  LEGENDARY_HEROES,
  MAP_DIMENSIONS,
  RESOURCE_LIST,
  RESOURCES,
  SEASONS,
  SPECIALTY_HIRE_COST,
  SPECIALTY_TO_JOB,
  TERRAIN_META,
  TILE_OFFSETS,
  TRIBE_META,
  UNIT_DEFS,
} from './constants';
import { createRng, generateWorld } from './mapGen';
import type {
  Bastion,
  BastionColonist,
  BastionRates,
  BuildingId,
  ColonistAssignment,
  GameState,
  GoodId,
  KingdomId,
  MapSizeId,
  MapThemeId,
  SpecialtyId,
  Tile,
  Unit,
  UnitType,
} from './types';

function uid(state: GameState, prefix: string): string {
  state.nextIdCounter += 1;
  return `${prefix}_${state.nextIdCounter}`;
}

export function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function addChronicle(
  state: GameState,
  text: string,
  tone: GameState['chronicle'][number]['tone'] = 'neutral'
): void {
  state.chronicle.unshift({
    turn: state.turn,
    year: state.year,
    season: SEASONS[state.seasonIndex],
    text,
    tone,
  });
  if (state.chronicle.length > 80) state.chronicle.pop();
  state.lastNotice = text;
}

export function hasHero(state: GameState, heroId: string): boolean {
  return state.recruitedHeroIds.includes(heroId);
}

export function isLandTerrain(t: Tile['terrain']): boolean {
  return t !== 'high_seas' && t !== 'ocean' && t !== 'coast';
}

export function emptyStock(): Record<GoodId, number> {
  return {
    food: 0,
    wood: 0,
    ore: 0,
    herbs: 0,
    hides: 0,
    planks: 0,
    weapons: 0,
    potions: 0,
    cloaks: 0,
    relics: 0,
  };
}

export function revealAround(state: GameState, cx: number, cy: number, radius: number): void {
  for (let y = Math.max(0, cy - radius); y <= Math.min(state.height - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(state.width - 1, cx + radius); x++) {
      if (Math.hypot(x - cx, y - cy) <= radius + 0.4) {
        state.tiles[y][x].explored = true;
        state.tiles[y][x].visible = true;
      }
    }
  }
}

export function recomputeVisibility(state: GameState): void {
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      state.tiles[y][x].visible = false;
    }
  }
  const playerId = state.config.kingdomId;
  for (const b of state.bastions) {
    if (b.owner === playerId) revealAround(state, b.x, b.y, 2);
  }
  for (const u of state.units) {
    if (u.owner === playerId && u.location === 'map' && !u.aboardShipId) {
      const r = u.type === 'scout' || u.type === 'caravel' ? 3 : 2;
      revealAround(state, u.x, u.y, r);
    }
  }
}

export function getCargoUsed(u: Unit): number {
  let sum = 0;
  for (const g of RESOURCE_LIST) {
    sum += Math.ceil((u.cargo[g] ?? 0) / 50);
  }
  if (u.goldCargo > 0) sum += 1;
  // Count passengers boarding ships
  return sum;
}

export function getPassengers(state: GameState, shipId: string): Unit[] {
  return state.units.filter((u) => u.aboardShipId === shipId);
}

export function getShipSlotsUsed(state: GameState, ship: Unit): number {
  return getCargoUsed(ship) + getPassengers(state, ship.id).length;
}

function makeUnit(
  state: GameState,
  type: UnitType,
  owner: Unit['owner'],
  x: number,
  y: number,
  specialty: SpecialtyId = 'free',
  customName?: string
): Unit {
  const def = UNIT_DEFS[type];
  let maxMoves = def.maxMoves;
  if (owner === state.config.kingdomId) {
    if (def.isShip && hasHero(state, 'alara_compass')) maxMoves += 1;
    if ((type === 'scout' || type === 'pioneer') && hasHero(state, 'lyra_pathfinder')) maxMoves += 1;
  }
  return {
    id: uid(state, 'unit'),
    type,
    owner,
    name: customName ?? def.label,
    specialty,
    x,
    y,
    hp: def.maxHp,
    maxHp: def.maxHp,
    moves: maxMoves,
    maxMoves,
    attack: def.attack,
    defense: def.defense,
    cargoCapacity: def.cargoCapacity,
    cargo: {},
    goldCargo: 0,
    fortified: false,
    location: 'map',
    voyageTurns: 0,
  };
}

export function createNewGame(
  kingdomId: KingdomId,
  mapSize: MapSizeId,
  tutorialEnabled = true,
  seed?: number,
  mapTheme: MapThemeId = 'aethelgard'
): GameState {
  const finalSeed = seed ?? Math.floor(Math.random() * 1_000_000) + 101;
  const world = generateWorld(mapSize, finalSeed, mapTheme);
  const kdef = KINGDOMS[kingdomId];
  const prices = {} as Record<GoodId, number>;
  for (const g of RESOURCE_LIST) {
    prices[g] = RESOURCES[g].basePrice;
  }

  const otherKingdoms = (['aldor', 'forges', 'griffon', 'emerald'] as KingdomId[]).filter(
    (k) => k !== kingdomId
  );

  const state: GameState = {
    version: 1,
    seed: finalSeed,
    turn: 1,
    year: 1180,
    seasonIndex: 0,
    config: { kingdomId, mapSize, mapTheme, tutorialEnabled },
    width: world.width,
    height: world.height,
    tiles: world.tiles,
    units: [],
    bastions: [],
    villages: world.villages.map((v) => ({
      ...v,
      relation: Math.max(10, Math.min(100, v.relation + kdef.nativeRelationBonus)),
    })),
    rivals: world.rivalSpawns.map((_s, idx) => {
      const rk = otherKingdoms[idx];
      return {
        id: (idx === 0 ? 'rival_1' : 'rival_2') as 'rival_1' | 'rival_2',
        name: KINGDOMS[rk].name,
        kingdomId: rk,
        color: KINGDOMS[rk].color,
        relation: 55,
        war: false,
        bastionIds: [],
        gold: 260,
        strength: 1,
      };
    }),
    oldWorld: {
      marketPrices: prices,
      boycottedGoods: [],
      dockColonists: ['farmer', 'blacksmith', 'free'],
      renownProgress: 0,
      renownNeeded: 40,
      taxRate: 6,
      royalRelation: 72,
    },
    gold: kdef.startingGold,
    totalLiberty: 0,
    selectedHeroId: LEGENDARY_HEROES[0].id,
    recruitedHeroIds: [],
    independenceDeclared: false,
    royalArmadaWavesLeft: MAP_DIMENSIONS[mapSize].waves,
    royalArmadaSpawned: 0,
    royalUnitsRemaining: 0,
    phase: 'playing',
    score: 0,
    selectedUnitId: null,
    activeBastionId: null,
    activeVillageId: null,
    activeDungeon: null,
    activeRoyalDemand: null,
    tutorialStep: tutorialEnabled ? 0 : 7,
    chronicle: [],
    stats: {
      dungeonsExplored: 0,
      battlesWon: 0,
      goldEarned: 0,
      colonistsRecruited: 0,
      goodsSold: 0,
    },
    nextIdCounter: 1,
  };

  // Starting fleet & crew
  const ship = makeUnit(state, kdef.startingShip, kingdomId, world.spawnShipPos.x, world.spawnShipPos.y);
  ship.cargo = { food: 40, wood: 20 };
  const pioneer = makeUnit(state, 'pioneer', kingdomId, ship.x, ship.y, 'lumberjack');
  pioneer.aboardShipId = ship.id;
  const secondCrewType: UnitType =
    kingdomId === 'griffon' ? 'guard' : kingdomId === 'emerald' ? 'scout' : 'colonist';
  const secondCrewSpec: SpecialtyId =
    kingdomId === 'emerald' ? 'herbalist' : kingdomId === 'forges' ? 'miner' : 'farmer';
  const crew2 = makeUnit(state, secondCrewType, kingdomId, ship.x, ship.y, secondCrewSpec);
  crew2.aboardShipId = ship.id;

  state.units.push(ship, pioneer, crew2);
  state.selectedUnitId = ship.id;

  // Give each rival one starter bastion so the continent feels alive
  world.rivalSpawns.forEach((pos, idx) => {
    const rival = state.rivals[idx];
    if (!rival) return;
    const b: Bastion = {
      id: uid(state, 'bastion'),
      name: `${BASTION_NAMES[(idx + 7) % BASTION_NAMES.length]}`,
      owner: rival.id,
      x: pos.x,
      y: pos.y,
      isCoastal: false,
      stock: { ...emptyStock(), food: 40, wood: 30, planks: 20 },
      colonists: [
        { id: uid(state, 'col'), name: 'Pionnier rival', specialty: 'farmer', assignment: { kind: 'idle' }, trainingTurns: 0 },
        { id: uid(state, 'col'), name: 'Garde rival', specialty: 'blacksmith', assignment: { kind: 'idle' }, trainingTurns: 0 },
      ],
      buildings: ['palisade'],
      construction: null,
      libertyPoints: 0,
      libertyPercent: 10,
      foodGrowth: 0,
      fortificationBonus: 40,
    };
    state.tiles[pos.y][pos.x].bastionId = b.id;
    state.bastions.push(b);
    rival.bastionIds.push(b.id);
    const guard = makeUnit(state, 'guard', rival.id, pos.x, pos.y);
    state.units.push(guard);
  });

  recomputeVisibility(state);
  addChronicle(
    state,
    `La ${UNIT_DEFS[ship.type].label} de la ${kdef.name} atteint les rivages embrumés des Marches d'Aethelgard.`,
    'gold'
  );
  return state;
}

export function getTileYield(
  tile: Tile,
  good: GoodId,
  specialty: SpecialtyId = 'free',
  hasDocks = false
): number {
  const meta = TERRAIN_META[tile.terrain];
  let amount = meta.baseYield[good] ?? 0;
  if (amount === 0) return 0;
  if (tile.river && (good === 'food' || good === 'herbs')) amount += 1;
  if (tile.farmed && good === 'food') amount += 2;
  if (tile.bonus) {
    const b = BONUS_META[tile.bonus];
    if (b.good === good) amount += b.add;
  }
  if (hasDocks && tile.terrain === 'coast' && good === 'food') amount += 2;

  const bonusMap: Partial<Record<SpecialtyId, GoodId>> = {
    farmer: 'food',
    lumberjack: 'wood',
    miner: 'ore',
    herbalist: 'herbs',
    trapper: 'hides',
  };
  if (bonusMap[specialty] === good) amount = Math.round(amount * 1.65) + 1;
  return amount;
}

export function getBastionRates(state: GameState, bastion: Bastion): BastionRates {
  const production = emptyStock();
  const hasDocks = bastion.buildings.includes('docks');
  const hasWarehouse = bastion.buildings.includes('warehouse');
  const hasCarpentry = bastion.buildings.includes('carpentry');
  const hasForge = bastion.buildings.includes('forge');
  const hasAlchemy = bastion.buildings.includes('alchemy_tower');
  const hasTannery = bastion.buildings.includes('tannery');
  const hasTavern = bastion.buildings.includes('tavern');
  const hasCouncil = bastion.buildings.includes('council_hall');
  const hasSanctuary = bastion.buildings.includes('sanctuary');

  const thMult = hasHero(state, 'thrain_ledger') ? 1.2 : 1.0;

  // Base bastion center yields a little food & wood
  production.food += 3;
  production.wood += 2;
  let libertyPerTurn = hasTavern ? 4 : 1;
  let renownPerTurn = hasSanctuary ? 5 : 1;

  for (const col of bastion.colonists) {
    const a = col.assignment;
    if (a.kind === 'tile' && a.tileOffsetIndex !== undefined && a.tileGood) {
      const off = TILE_OFFSETS[a.tileOffsetIndex];
      const tx = bastion.x + off.dx;
      const ty = bastion.y + off.dy;
      if (tx >= 0 && ty >= 0 && tx < state.width && ty < state.height) {
        const tile = state.tiles[ty][tx];
        production[a.tileGood] += getTileYield(tile, a.tileGood, col.specialty, hasDocks);
      }
    } else if (a.kind === 'building' && a.job) {
      if (a.job === 'carpenter') {
        const base = col.specialty === 'carpenter' ? 6 : 3;
        const val = Math.round(base * (hasCarpentry ? 2 : 1) * thMult);
        production.wood -= Math.ceil(val * 0.6);
        production.planks += val;
      } else if (a.job === 'blacksmith') {
        const base = col.specialty === 'blacksmith' ? 6 : 3;
        const val = Math.round(base * (hasForge ? 2 : 1) * thMult);
        production.ore -= Math.ceil(val * 0.65);
        production.weapons += val;
      } else if (a.job === 'alchemist') {
        const base = col.specialty === 'alchemist' ? 6 : 3;
        const val = Math.round(base * (hasAlchemy ? 2 : 1) * thMult);
        production.herbs -= Math.ceil(val * 0.65);
        production.potions += val;
      } else if (a.job === 'tanner') {
        const base = col.specialty === 'tanner' ? 6 : 3;
        const val = Math.round(base * (hasTannery ? 2 : 1) * thMult);
        production.hides -= Math.ceil(val * 0.65);
        production.cloaks += val;
      } else if (a.job === 'bard') {
        const base = col.specialty === 'bard' ? 8 : 4;
        libertyPerTurn += base * (hasCouncil ? 2 : hasTavern ? 1.5 : 1);
      } else if (a.job === 'cleric') {
        renownPerTurn += hasSanctuary ? 8 : 4;
      }
    }
  }

  if (hasHero(state, 'soren_sage')) libertyPerTurn = Math.round(libertyPerTurn * 1.3);
  else libertyPerTurn = Math.round(libertyPerTurn);

  renownPerTurn = Math.round(renownPerTurn * KINGDOMS[state.config.kingdomId].renownMultiplier);

  const foodConsumed = bastion.colonists.length * 2;
  const netFood = production.food - foodConsumed;

  let defenseBonus = bastion.buildings.includes('ramparts')
    ? 90
    : bastion.buildings.includes('palisade')
      ? 40
      : 10;
  if (hasHero(state, 'garrick_shield')) defenseBonus += 20;

  return {
    production,
    libertyPerTurn,
    renownPerTurn,
    foodConsumed,
    netFood,
    storageCap: hasWarehouse ? 250 : 100,
    defenseBonus,
  };
}

export function computeOverallLiberty(state: GameState): number {
  const myBastions = state.bastions.filter((b) => b.owner === state.config.kingdomId);
  if (myBastions.length === 0) return 0;
  const totalPop = myBastions.reduce((s, b) => s + Math.max(1, b.colonists.length), 0);
  const weighted = myBastions.reduce(
    (s, b) => s + b.libertyPercent * Math.max(1, b.colonists.length),
    0
  );
  return Math.round(weighted / totalPop);
}

export function getMovementCost(tile: Tile, unit: Unit): number {
  if (UNIT_DEFS[unit.type].isShip) {
    return isLandTerrain(tile.terrain) ? Infinity : 1;
  }
  if (!isLandTerrain(tile.terrain)) return Infinity;
  let cost = TERRAIN_META[tile.terrain].moveCost;
  if (tile.road) cost = Math.max(1, Math.ceil(cost / 2));
  return cost;
}

export function getReachableTiles(state: GameState, unitId: string): Array<{ x: number; y: number; cost: number }> {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.location !== 'map' || unit.aboardShipId || unit.moves <= 0) return [];
  const isShip = UNIT_DEFS[unit.type].isShip;
  const out: Array<{ x: number; y: number; cost: number }> = [];

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = unit.x + dx;
      const ny = unit.y + dy;
      if (nx < 0 || ny < 0 || nx >= state.width || ny >= state.height) continue;
      const tile = state.tiles[ny][nx];
      const cost = getMovementCost(tile, unit);
      // Allow ships to enter coastal bastions
      const isMyCoastalBastion =
        isShip &&
        Boolean(tile.bastionId) &&
        state.bastions.some((b) => b.id === tile.bastionId && b.owner === unit.owner && b.isCoastal);

      // Allow land units to step onto adjacent friendly ship to embark or enemy to attack
      const enemyUnit = state.units.find(
        (u) => u.location === 'map' && !u.aboardShipId && u.x === nx && u.y === ny && u.owner !== unit.owner
      );
      const isEnemyBastion =
        Boolean(tile.bastionId) &&
        state.bastions.some((b) => b.id === tile.bastionId && b.owner !== unit.owner);

      if (isMyCoastalBastion || enemyUnit || isEnemyBastion) {
        out.push({ x: nx, y: ny, cost: 1 });
        continue;
      }

      if (cost !== Infinity && (cost <= unit.moves || unit.moves === unit.maxMoves)) {
        out.push({ x: nx, y: ny, cost: Math.min(cost, unit.moves) });
      }
    }
  }
  return out;
}

export function resolveCombat(
  state: GameState,
  attacker: Unit,
  defender: Unit,
  tile: Tile
): string {
  const atkDef = KINGDOMS[state.config.kingdomId];
  let atkPower = attacker.attack;
  let defPower = defender.defense;

  if (attacker.owner === state.config.kingdomId) {
    atkPower *= 1 + atkDef.combatBonus;
    if (hasHero(state, 'valerius_lion')) atkPower *= 1.25;
  }
  if (defender.owner === state.config.kingdomId) {
    defPower *= 1 + atkDef.combatBonus * 0.5;
    if (hasHero(state, 'garrick_shield')) defPower *= 1.2;
  }

  defPower *= 1 + TERRAIN_META[tile.terrain].defense / 100;
  if (defender.fortified) defPower *= 1.35;
  const bastion = tile.bastionId ? state.bastions.find((b) => b.id === tile.bastionId) : undefined;
  if (bastion) {
    const bonus = bastion.buildings.includes('ramparts') ? 1.9 : bastion.buildings.includes('palisade') ? 1.4 : 1.1;
    defPower *= bonus;
  }

  const ratio = atkPower / Math.max(1, atkPower + defPower);
  const dmgToDef = Math.max(4, Math.round((attacker.attack * 1.4) * (0.65 + ratio)));
  const dmgToAtk = Math.max(2, Math.round((defender.defense * 0.9) * (1.2 - ratio)));

  defender.hp -= dmgToDef;
  attacker.hp -= dmgToAtk;
  attacker.moves = 0;

  let msg: string;
  if (defender.hp <= 0) {
    state.units = state.units.filter((u) => u.id !== defender.id);
    // Remove aboard passengers if ship sunk
    if (UNIT_DEFS[defender.type].isShip) {
      state.units = state.units.filter((u) => u.aboardShipId !== defender.id);
    }
    if (attacker.owner === state.config.kingdomId) {
      state.stats.battlesWon += 1;
      state.gold += 35;
      state.score += 120;
    }
    if (bastion && !state.units.some((u) => u.x === tile.x && u.y === tile.y && u.owner === bastion.owner)) {
      bastion.owner = attacker.owner;
      msg = `${attacker.name} défait ${defender.name} et s'empare de ${bastion.name} !`;
    } else {
      msg = `${attacker.name} triomphe de ${defender.name} (${dmgToDef} dég., ${dmgToAtk} reçus).`;
    }
    if (attacker.hp > 0) {
      attacker.x = tile.x;
      attacker.y = tile.y;
    }
  } else {
    msg = `Escarmouche : ${attacker.name} inflige ${dmgToDef} dég. à ${defender.name} et subit ${dmgToAtk} dég.`;
  }

  if (attacker.hp <= 0) {
    state.units = state.units.filter((u) => u.id !== attacker.id);
    if (state.selectedUnitId === attacker.id) state.selectedUnitId = null;
    msg += ` ${attacker.name} est tombé au combat.`;
  }

  addChronicle(state, msg, 'combat');
  checkEndConditions(state);
  return msg;
}

export function moveUnit(state: GameState, unitId: string, tx: number, ty: number): { ok: boolean; message: string } {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.location !== 'map' || unit.aboardShipId) {
    return { ok: false, message: 'Unité indisponible.' };
  }
  if (Math.abs(tx - unit.x) > 1 || Math.abs(ty - unit.y) > 1 || (tx === unit.x && ty === unit.y)) {
    return { ok: false, message: 'Destination trop éloignée.' };
  }
  if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) {
    return { ok: false, message: 'Hors de la carte.' };
  }
  if (unit.moves <= 0) return { ok: false, message: 'Plus de points de mouvement ce tour.' };

  const tile = state.tiles[ty][tx];
  const isShip = UNIT_DEFS[unit.type].isShip;
  const friendlyBastion = tile.bastionId
    ? state.bastions.find((b) => b.id === tile.bastionId && b.owner === unit.owner)
    : undefined;
  const enemyBastion = tile.bastionId
    ? state.bastions.find((b) => b.id === tile.bastionId && b.owner !== unit.owner)
    : undefined;

  // Check enemy unit
  const enemyUnit = state.units.find(
    (u) => u.location === 'map' && !u.aboardShipId && u.x === tx && u.y === ty && u.owner !== unit.owner
  );
  if (enemyUnit) {
    if (unit.attack <= 2) {
      return { ok: false, message: 'Cette unité n’est pas armée pour le combat.' };
    }
    const msg = resolveCombat(state, unit, enemyUnit, tile);
    recomputeVisibility(state);
    return { ok: true, message: msg };
  }

  if (enemyBastion && !isShip) {
    if (unit.attack <= 2) return { ok: false, message: 'Une troupe armée est requise pour assiéger un bastion.' };
    enemyBastion.owner = unit.owner;
    unit.x = tx;
    unit.y = ty;
    unit.moves = 0;
    const msg = `${unit.name} conquiert ${enemyBastion.name} sans résistance !`;
    addChronicle(state, msg, 'combat');
    recomputeVisibility(state);
    checkEndConditions(state);
    return { ok: true, message: msg };
  }

  if (isShip && isLandTerrain(tile.terrain) && !(friendlyBastion && friendlyBastion.isCoastal)) {
    return { ok: false, message: 'Un navire ne peut naviguer que sur les eaux ou dans un bastion côtier.' };
  }
  if (!isShip && !isLandTerrain(tile.terrain)) {
    return { ok: false, message: 'Débarquez ou utilisez un navire pour traverser la mer.' };
  }

  const cost = isShip && friendlyBastion ? 1 : getMovementCost(tile, unit);
  unit.x = tx;
  unit.y = ty;
  unit.fortified = false;
  unit.moves = Math.max(0, unit.moves - Math.max(1, cost));
  recomputeVisibility(state);

  // Trigger Dungeon / Ruins exploration
  if (!isShip && tile.dungeonId && !tile.dungeonExplored && unit.owner === state.config.kingdomId) {
    const idx = parseInt(tile.dungeonId.split('_')[1] || '1', 10) % DUNGEON_EVENTS.length;
    state.activeDungeon = {
      eventId: DUNGEON_EVENTS[idx].id,
      unitId: unit.id,
      x: tx,
      y: ty,
    };
    return { ok: true, message: 'Vous découvrez des ruines anciennes !' };
  }

  // Trigger Native Village interaction
  if (!isShip && tile.nativeVillageId && unit.owner === state.config.kingdomId) {
    state.activeVillageId = tile.nativeVillageId;
    return { ok: true, message: 'Vous approchez d’un village autochtone.' };
  }

  // Tutorial step 1 -> 2: moved ship
  if (state.tutorialStep === 1 && isShip) state.tutorialStep = 2;

  return { ok: true, message: `${unit.name} avance vers ${TERRAIN_META[tile.terrain].label}.` };
}

export function disembarkUnit(state: GameState, passengerId: string, tx: number, ty: number): { ok: boolean; message: string } {
  const passenger = state.units.find((u) => u.id === passengerId);
  if (!passenger || !passenger.aboardShipId) return { ok: false, message: 'Unité non embarquée.' };
  const ship = state.units.find((u) => u.id === passenger.aboardShipId);
  if (!ship || ship.location !== 'map') return { ok: false, message: 'Le navire doit être sur la carte.' };
  if (Math.abs(tx - ship.x) > 1 || Math.abs(ty - ship.y) > 1) return { ok: false, message: 'Trop loin du navire.' };
  const tile = state.tiles[ty][tx];
  if (!isLandTerrain(tile.terrain)) return { ok: false, message: 'Choisissez une case de terre.' };

  passenger.aboardShipId = undefined;
  passenger.x = tx;
  passenger.y = ty;
  passenger.moves = Math.max(1, passenger.maxMoves - 1);
  state.selectedUnitId = passenger.id;
  recomputeVisibility(state);

  if (state.tutorialStep >= 1 && state.tutorialStep <= 2) state.tutorialStep = 3;

  if (tile.dungeonId && !tile.dungeonExplored) {
    const idx = parseInt(tile.dungeonId.split('_')[1] || '1', 10) % DUNGEON_EVENTS.length;
    state.activeDungeon = { eventId: DUNGEON_EVENTS[idx].id, unitId: passenger.id, x: tx, y: ty };
  }
  return { ok: true, message: `${passenger.name} débarque à terre.` };
}

export function boardShip(state: GameState, unitId: string, shipId: string): { ok: boolean; message: string } {
  const unit = state.units.find((u) => u.id === unitId);
  const ship = state.units.find((u) => u.id === shipId);
  if (!unit || !ship || !UNIT_DEFS[ship.type].isShip || UNIT_DEFS[unit.type].isShip) {
    return { ok: false, message: 'Embarquement impossible.' };
  }
  if (Math.abs(unit.x - ship.x) > 1 || Math.abs(unit.y - ship.y) > 1) {
    return { ok: false, message: 'Rapprochez l’unité du navire.' };
  }
  if (getShipSlotsUsed(state, ship) >= ship.cargoCapacity) {
    return { ok: false, message: 'Plus de place libre à bord de ce navire.' };
  }
  unit.aboardShipId = ship.id;
  unit.x = ship.x;
  unit.y = ship.y;
  unit.moves = 0;
  state.selectedUnitId = ship.id;
  return { ok: true, message: `${unit.name} embarque sur ${ship.name}.` };
}

export function sailToOldWorld(state: GameState, shipId: string): { ok: boolean; message: string } {
  const ship = state.units.find((u) => u.id === shipId);
  if (!ship || !UNIT_DEFS[ship.type].isShip || ship.location !== 'map') {
    return { ok: false, message: 'Sélectionnez un navire sur la carte.' };
  }
  if (state.independenceDeclared) {
    return { ok: false, message: 'Le Haut-Roi a fermé le Grand Port durant la Guerre d’Indépendance !' };
  }
  const tile = state.tiles[ship.y][ship.x];
  if (tile.terrain !== 'high_seas' && ship.x < state.width - 3) {
    return { ok: false, message: 'Naviguez jusqu’à la Haute Mer (bord est) pour regagner l’Ancien Continent.' };
  }
  ship.location = 'to_old_world';
  ship.voyageTurns = 2;
  ship.moves = 0;
  addChronicle(state, `${ship.name} cingle vers le Grand Port de l’Ancien Continent (arrivée dans 2 tours).`, 'neutral');
  return { ok: true, message: 'En route vers l’Ancien Continent (2 tours).' };
}

export function sailToNewWorld(state: GameState, shipId: string): { ok: boolean; message: string } {
  const ship = state.units.find((u) => u.id === shipId);
  if (!ship || ship.location !== 'old_world') {
    return { ok: false, message: 'Ce navire n’est pas à quai.' };
  }
  ship.location = 'to_new_world';
  ship.voyageTurns = 2;
  ship.moves = 0;
  return { ok: true, message: `${ship.name} lève l’ancre vers les Marches (arrivée dans 2 tours).` };
}

function autoAssignSingleColonist(state: GameState, bastion: Bastion, col: BastionColonist): void {
  const hasDocks = bastion.buildings.includes('docks');
  const rates = getBastionRates(state, bastion);

  // Used tile offsets
  const usedTiles = new Set(
    bastion.colonists
      .filter((c) => c.id !== col.id && c.assignment.kind === 'tile' && c.assignment.tileOffsetIndex !== undefined)
      .map((c) => c.assignment.tileOffsetIndex as number)
  );

  // First ensure food balance >= 0
  if (rates.netFood < 0 || col.specialty === 'farmer') {
    let bestIdx = -1;
    let bestFood = -1;
    TILE_OFFSETS.forEach((off, idx) => {
      if (usedTiles.has(idx)) return;
      const tx = bastion.x + off.dx;
      const ty = bastion.y + off.dy;
      if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) return;
      const t = state.tiles[ty][tx];
      if (t.bastionId || t.nativeVillageId) return;
      const y = getTileYield(t, 'food', col.specialty, hasDocks);
      if (y > bestFood) {
        bestFood = y;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0 && bestFood > 0) {
      col.assignment = { kind: 'tile', tileOffsetIndex: bestIdx, tileGood: 'food' };
      return;
    }
  }

  // Specialist workshop priority
  const job = SPECIALTY_TO_JOB[col.specialty];
  if (job) {
    col.assignment = { kind: 'building', job };
    return;
  }

  // Best raw resource tile
  const rawGoods: GoodId[] = ['wood', 'ore', 'herbs', 'hides', 'food'];
  let best: { idx: number; good: GoodId; score: number } = { idx: -1, good: 'food', score: -1 };
  TILE_OFFSETS.forEach((off, idx) => {
    if (usedTiles.has(idx)) return;
    const tx = bastion.x + off.dx;
    const ty = bastion.y + off.dy;
    if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) return;
    const t = state.tiles[ty][tx];
    if (t.bastionId || t.nativeVillageId) return;
    for (const g of rawGoods) {
      const y = getTileYield(t, g, col.specialty, hasDocks);
      if (y > best.score) best = { idx, good: g, score: y };
    }
  });
  if (best.idx >= 0) {
    col.assignment = { kind: 'tile', tileOffsetIndex: best.idx, tileGood: best.good };
  } else {
    col.assignment = { kind: 'building', job: 'bard' };
  }
}

export function autoAssignBastion(state: GameState, bastionId: string): void {
  const b = state.bastions.find((x) => x.id === bastionId);
  if (!b) return;
  for (const c of b.colonists) c.assignment = { kind: 'idle' };
  // Assign food growers first, then specialists, then rest
  const sorted = [...b.colonists].sort((a, z) => {
    if (a.specialty === 'farmer') return -1;
    if (z.specialty === 'farmer') return 1;
    if (SPECIALTY_TO_JOB[a.specialty]) return -1;
    return 1;
  });
  for (const c of sorted) {
    autoAssignSingleColonist(state, b, c);
  }
  if (state.tutorialStep === 4) state.tutorialStep = 5;
}

export function foundBastion(state: GameState, unitId: string, customName?: string): { ok: boolean; message: string; bastionId?: string } {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.location !== 'map' || unit.aboardShipId || UNIT_DEFS[unit.type].isShip || unit.type === 'wagon') {
    return { ok: false, message: 'Seule une unité terrestre humaine peut fonder un bastion.' };
  }
  const tile = state.tiles[unit.y][unit.x];
  if (!isLandTerrain(tile.terrain) || tile.bastionId || tile.nativeVillageId) {
    return { ok: false, message: 'Emplacement invalide pour un bastion.' };
  }
  if (state.bastions.some((b) => Math.hypot(b.x - unit.x, b.y - unit.y) < 3)) {
    return { ok: false, message: 'Un bastion se trouve déjà trop près (3 cases minimum).' };
  }

  let isCoastal = false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = unit.x + dx;
      const ny = unit.y + dy;
      if (nx >= 0 && ny >= 0 && nx < state.width && ny < state.height) {
        if (!isLandTerrain(state.tiles[ny][nx].terrain)) isCoastal = true;
      }
    }
  }

  const used = new Set(state.bastions.map((b) => b.name));
  const name = customName?.trim() || BASTION_NAMES.find((n) => !used.has(n)) || `Bastion ${state.bastions.length + 1}`;
  const b: Bastion = {
    id: uid(state, 'bastion'),
    name,
    owner: unit.owner,
    x: unit.x,
    y: unit.y,
    isCoastal,
    stock: { ...emptyStock(), food: 35, wood: 25, planks: 12 },
    colonists: [
      {
        id: uid(state, 'col'),
        name: unit.name,
        specialty: unit.specialty,
        assignment: { kind: 'idle' },
        trainingTurns: 0,
      },
    ],
    buildings: [],
    construction: {
      targetType: 'building',
      targetId: 'palisade',
      progress: 0,
      costPlanks: BUILDINGS.palisade.costPlanks,
      costWeapons: 0,
    },
    libertyPoints: 0,
    libertyPercent: 5,
    foodGrowth: 0,
    fortificationBonus: 10,
  };

  // Bring pioneer/colonist tools bonus
  if (unit.type === 'pioneer') b.stock.planks += 10;

  tile.bastionId = b.id;
  state.bastions.push(b);
  state.units = state.units.filter((u) => u.id !== unit.id);
  const prevStep = state.tutorialStep;
  autoAssignBastion(state, b.id);
  state.tutorialStep = prevStep >= 1 && prevStep <= 3 ? 4 : prevStep;
  state.selectedUnitId = null;
  state.activeBastionId = b.id;
  recomputeVisibility(state);
  addChronicle(state, `Le bastion de ${name} est fondé ! Les bannières flottent au vent.`, 'gold');
  return { ok: true, message: `Bastion « ${name} » fondé.`, bastionId: b.id };
}

export function assignColonist(
  state: GameState,
  bastionId: string,
  colonistId: string,
  assignment: ColonistAssignment
): { ok: boolean; message: string } {
  const b = state.bastions.find((x) => x.id === bastionId);
  const col = b?.colonists.find((c) => c.id === colonistId);
  if (!b || !col) return { ok: false, message: 'Colon introuvable.' };

  if (assignment.kind === 'tile' && assignment.tileOffsetIndex !== undefined) {
    // Displace any colonist already on that tile to idle
    const occupant = b.colonists.find(
      (c) => c.id !== colonistId && c.assignment.kind === 'tile' && c.assignment.tileOffsetIndex === assignment.tileOffsetIndex
    );
    if (occupant) occupant.assignment = { kind: 'idle' };
  }
  col.assignment = { ...assignment };
  if (state.tutorialStep === 4) state.tutorialStep = 5;
  return { ok: true, message: `${col.name} réaffecté.` };
}

export function setBastionConstruction(
  state: GameState,
  bastionId: string,
  targetType: 'building' | 'unit',
  targetId: BuildingId | UnitType
): { ok: boolean; message: string } {
  const b = state.bastions.find((x) => x.id === bastionId);
  if (!b) return { ok: false, message: 'Bastion introuvable.' };
  if (targetType === 'building') {
    const def = BUILDINGS[targetId as BuildingId];
    if (b.buildings.includes(def.id)) return { ok: false, message: 'Déjà construit.' };
    if (def.requires && !b.buildings.includes(def.requires)) {
      return { ok: false, message: `Requiert : ${BUILDINGS[def.requires].label}.` };
    }
    b.construction = { targetType, targetId, progress: 0, costPlanks: def.costPlanks, costWeapons: 0 };
    return { ok: true, message: `Chantier lancé : ${def.label}.` };
  }
  const udef = UNIT_DEFS[targetId as UnitType];
  if (udef.isShip && !b.buildings.includes('shipyard')) {
    return { ok: false, message: 'Un Chantier Naval est requis.' };
  }
  b.construction = {
    targetType,
    targetId,
    progress: 0,
    costPlanks: udef.costPlanks ?? 25,
    costWeapons: udef.costWeapons ?? 0,
  };
  return { ok: true, message: `Construction lancée : ${udef.label}.` };
}

export function rushConstruction(state: GameState, bastionId: string): { ok: boolean; message: string } {
  const b = state.bastions.find((x) => x.id === bastionId);
  if (!b || !b.construction) return { ok: false, message: 'Aucun chantier en cours.' };
  const remaining = Math.max(1, b.construction.costPlanks - b.construction.progress);
  const goldCost = remaining * 5;
  if (state.gold < goldCost) return { ok: false, message: `Or insuffisant (${goldCost} requis).` };
  state.gold -= goldCost;
  b.construction.progress = b.construction.costPlanks;
  completeConstruction(state, b);
  return { ok: true, message: `Chantier achevé pour ${goldCost} pièces d’or !` };
}

function completeConstruction(state: GameState, b: Bastion): void {
  const c = b.construction;
  if (!c) return;
  if (c.targetType === 'building') {
    const bid = c.targetId as BuildingId;
    if (!b.buildings.includes(bid)) b.buildings.push(bid);
    addChronicle(state, `${b.name} achève la construction de : ${BUILDINGS[bid].label}.`, 'gold');
    state.score += 75;
  } else {
    const ut = c.targetId as UnitType;
    const u = makeUnit(state, ut, b.owner, b.x, b.y);
    state.units.push(u);
    addChronicle(state, `${b.name} met en service : ${UNIT_DEFS[ut].label}.`, 'gold');
  }
  b.construction = null;
}

export function mobilizeColonist(
  state: GameState,
  bastionId: string,
  colonistId: string,
  asType: 'colonist' | 'pioneer' | 'scout' | 'guard' | 'paladin'
): { ok: boolean; message: string } {
  const b = state.bastions.find((x) => x.id === bastionId);
  const idx = b?.colonists.findIndex((c) => c.id === colonistId) ?? -1;
  if (!b || idx < 0) return { ok: false, message: 'Colon introuvable.' };
  if (b.colonists.length <= 1) return { ok: false, message: 'Un bastion doit garder au moins 1 habitant.' };

  if (asType === 'guard' && b.stock.weapons < 25) {
    return { ok: false, message: 'Il faut 25 Armes & Armures dans le bastion.' };
  }
  if (asType === 'paladin' && b.stock.weapons < 50) {
    return { ok: false, message: 'Il faut 50 Armes & Armures dans le bastion.' };
  }
  if (asType === 'guard') b.stock.weapons -= 25;
  if (asType === 'paladin') b.stock.weapons -= 50;

  const [col] = b.colonists.splice(idx, 1);
  const u = makeUnit(state, asType, b.owner, b.x, b.y, col.specialty, col.name);
  state.units.push(u);
  state.selectedUnitId = u.id;
  return { ok: true, message: `${col.name} quitte le bastion en tant que ${UNIT_DEFS[asType].label}.` };
}

export function mergeUnitIntoBastion(state: GameState, unitId: string, bastionId: string): { ok: boolean; message: string } {
  const u = state.units.find((x) => x.id === unitId);
  const b = state.bastions.find((x) => x.id === bastionId);
  if (!u || !b || UNIT_DEFS[u.type].isShip || u.type === 'wagon') {
    return { ok: false, message: 'Impossible d’intégrer cette unité.' };
  }
  if (u.x !== b.x || u.y !== b.y) return { ok: false, message: 'Placez l’unité sur la case du bastion.' };
  if (u.type === 'guard') b.stock.weapons += 25;
  if (u.type === 'paladin') b.stock.weapons += 50;
  const col: BastionColonist = {
    id: uid(state, 'col'),
    name: u.name,
    specialty: u.specialty,
    assignment: { kind: 'idle' },
    trainingTurns: 0,
  };
  b.colonists.push(col);
  state.units = state.units.filter((x) => x.id !== u.id);
  autoAssignSingleColonist(state, b, col);
  state.selectedUnitId = null;
  return { ok: true, message: `${col.name} rejoint ${b.name}.` };
}

export function transferCargo(
  state: GameState,
  bastionId: string,
  unitId: string,
  good: GoodId,
  direction: 'to_unit' | 'to_bastion',
  amount = 50
): { ok: boolean; message: string } {
  const b = state.bastions.find((x) => x.id === bastionId);
  const u = state.units.find((x) => x.id === unitId);
  if (!b || !u || u.x !== b.x || u.y !== b.y) {
    return { ok: false, message: 'Le navire ou chariot doit être à quai dans ce bastion.' };
  }
  if (direction === 'to_unit') {
    const qty = Math.min(amount, b.stock[good]);
    if (qty <= 0) return { ok: false, message: 'Stock insuffisant dans le bastion.' };
    const existing = u.cargo[good] ?? 0;
    const extraSlots = Math.ceil((existing + qty) / 50) - Math.ceil(existing / 50);
    if (getShipSlotsUsed(state, u) + extraSlots > u.cargoCapacity) {
      return { ok: false, message: 'Cales pleines !' };
    }
    b.stock[good] -= qty;
    u.cargo[good] = existing + qty;
    return { ok: true, message: `${qty} ${RESOURCES[good].label} chargés sur ${u.name}.` };
  } else {
    const qty = Math.min(amount, u.cargo[good] ?? 0);
    if (qty <= 0) return { ok: false, message: 'Aucune cargaison de ce type à bord.' };
    const cap = b.buildings.includes('warehouse') ? 250 : 100;
    b.stock[good] = Math.min(cap, b.stock[good] + qty);
    const left = (u.cargo[good] ?? 0) - qty;
    if (left <= 0) delete u.cargo[good];
    else u.cargo[good] = left;
    return { ok: true, message: `${qty} ${RESOURCES[good].label} déchargés dans ${b.name}.` };
  }
}

export function pioneerImproveTile(
  state: GameState,
  unitId: string,
  action: 'clear' | 'farm' | 'road'
): { ok: boolean; message: string } {
  const u = state.units.find((x) => x.id === unitId);
  if (!u || u.type !== 'pioneer' || u.moves <= 0) {
    return { ok: false, message: 'Sélectionnez un Pionnier disposant de mouvement.' };
  }
  const tile = state.tiles[u.y][u.x];
  if (action === 'clear') {
    if (tile.terrain !== 'forest') return { ok: false, message: 'Seule une forêt peut être défrichée.' };
    tile.terrain = 'plains';
    u.moves = 0;
    const nearest = state.bastions
      .filter((b) => b.owner === state.config.kingdomId)
      .sort((a, z) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(z.x - u.x, z.y - u.y))[0];
    if (nearest) nearest.stock.wood += 25;
    return { ok: true, message: 'Forêt défrichée ! (+25 Bois Ancien au bastion le plus proche).' };
  }
  if (action === 'farm') {
    if (tile.terrain !== 'plains' && tile.terrain !== 'meadow') {
      return { ok: false, message: 'Labourage possible sur plaines et prairies uniquement.' };
    }
    tile.farmed = true;
    u.moves = 0;
    return { ok: true, message: 'Terres labourées (+2 Vivres si exploitées).' };
  }
  if (tile.road) return { ok: false, message: 'Une route passe déjà ici.' };
  tile.road = true;
  u.moves = 0;
  return { ok: true, message: 'Route pavée tracée (déplacements plus rapides).' };
}

export function oldWorldTrade(
  state: GameState,
  shipId: string,
  good: GoodId,
  action: 'sell' | 'buy',
  qty = 50
): { ok: boolean; message: string } {
  const ship = state.units.find((u) => u.id === shipId && u.location === 'old_world');
  if (!ship) return { ok: false, message: 'Aucun navire amarré au Grand Port.' };
  if (state.oldWorld.boycottedGoods.includes(good)) {
    return { ok: false, message: `Le Haut-Roi boycotte ${RESOURCES[good].label} !` };
  }
  const price = state.oldWorld.marketPrices[good];
  const kdef = KINGDOMS[state.config.kingdomId];

  if (action === 'sell') {
    const avail = ship.cargo[good] ?? 0;
    const sellQty = Math.min(qty, avail);
    if (sellQty <= 0) return { ok: false, message: 'Rien à vendre dans les cales.' };
    const priceMult = hasHero(state, 'gaspard_scales') ? 1.15 : 1.0;
    const gross = Math.round(sellQty * price * priceMult);
    const tax = Math.round(gross * (state.oldWorld.taxRate / 100));
    const net = Math.max(0, gross - tax);
    state.gold += net;
    state.stats.goldEarned += net;
    state.stats.goodsSold += sellQty;
    const left = avail - sellQty;
    if (left <= 0) delete ship.cargo[good];
    else ship.cargo[good] = left;
    // Dynamic price drop
    if (good !== 'relics' && Math.random() < 0.45 * kdef.priceVolatility) {
      state.oldWorld.marketPrices[good] = Math.max(2, price - 1);
    }
    return { ok: true, message: `Vendu ${sellQty} ${RESOURCES[good].label} pour ${net} or (taxe royale : ${tax}).` };
  } else {
    const cost = Math.round(qty * (price + 2));
    if (state.gold < cost) return { ok: false, message: `Or insuffisant (${cost} requis).` };
    const existing = ship.cargo[good] ?? 0;
    const extraSlots = Math.ceil((existing + qty) / 50) - Math.ceil(existing / 50);
    if (getShipSlotsUsed(state, ship) + extraSlots > ship.cargoCapacity) {
      return { ok: false, message: 'Cales insuffisantes.' };
    }
    state.gold -= cost;
    ship.cargo[good] = existing + qty;
    return { ok: true, message: `Acheté ${qty} ${RESOURCES[good].label} pour ${cost} or.` };
  }
}

export function oldWorldRecruit(
  state: GameState,
  kind: 'dock' | 'specialist' | 'ship',
  value: number | SpecialtyId | UnitType,
  targetShipId?: string
): { ok: boolean; message: string } {
  const ship = targetShipId
    ? state.units.find((u) => u.id === targetShipId && u.location === 'old_world')
    : state.units.find((u) => u.location === 'old_world' && getShipSlotsUsed(state, u) < u.cargoCapacity);

  if (kind === 'ship') {
    const st = value as UnitType;
    const def = UNIT_DEFS[st];
    const cost = def.costGold ?? 500;
    if (state.gold < cost) return { ok: false, message: `Or insuffisant (${cost} requis).` };
    state.gold -= cost;
    const newShip = makeUnit(state, st, state.config.kingdomId, state.width - 2, Math.floor(state.height / 2));
    newShip.location = 'old_world';
    state.units.push(newShip);
    addChronicle(state, `Vous achetez une nouvelle ${def.label} au Grand Port.`, 'gold');
    return { ok: true, message: `${def.label} prête au Grand Port !` };
  }

  if (!ship) return { ok: false, message: 'Amenez un navire avec une place libre au Grand Port.' };
  if (getShipSlotsUsed(state, ship) >= ship.cargoCapacity) {
    return { ok: false, message: 'Cales pleines sur ce navire.' };
  }

  if (kind === 'dock') {
    const idx = value as number;
    const spec = state.oldWorld.dockColonists[idx];
    if (!spec) return { ok: false, message: 'Colon indisponible.' };
    const unitType: UnitType = spec === 'herbalist' ? 'scout' : 'colonist';
    const u = makeUnit(state, unitType, state.config.kingdomId, ship.x, ship.y, spec);
    u.aboardShipId = ship.id;
    u.location = 'old_world';
    state.units.push(u);
    state.oldWorld.dockColonists.splice(idx, 1);
    state.stats.colonistsRecruited += 1;
    return { ok: true, message: `Colon embarqué sur ${ship.name} !` };
  }

  const spec = value as SpecialtyId;
  const cost = SPECIALTY_HIRE_COST[spec] ?? 180;
  if (state.gold < cost) return { ok: false, message: `Or insuffisant (${cost} requis).` };
  state.gold -= cost;
  const unitType: UnitType = spec === 'lumberjack' ? 'pioneer' : spec === 'herbalist' ? 'scout' : 'colonist';
  const u = makeUnit(state, unitType, state.config.kingdomId, ship.x, ship.y, spec);
  u.aboardShipId = ship.id;
  u.location = 'old_world';
  state.units.push(u);
  state.stats.colonistsRecruited += 1;
  return { ok: true, message: `Spécialiste recruté et embarqué sur ${ship.name} !` };
}

export function interactNativeVillage(
  state: GameState,
  villageId: string,
  action: 'gift' | 'trade' | 'learn' | 'raid'
): { ok: boolean; message: string } {
  const v = state.villages.find((x) => x.id === villageId);
  if (!v) return { ok: false, message: 'Village introuvable.' };
  const playerUnit = state.units.find(
    (u) => u.owner === state.config.kingdomId && u.location === 'map' && !u.aboardShipId && u.x === v.x && u.y === v.y
  );

  if (action === 'gift') {
    if (state.gold < 75) return { ok: false, message: 'Il faut 75 pièces d’or pour offrir un présent.' };
    state.gold -= 75;
    v.relation = Math.min(100, v.relation + 22);
    v.giftsGiven += 1;
    return { ok: true, message: `${v.name} apprécie grandement votre présent (+22 relations).` };
  }

  if (action === 'trade') {
    if (v.relation < 35) return { ok: false, message: 'Relations trop froides pour commercer.' };
    if (v.tradedThisTurn) return { ok: false, message: 'Vous avez déjà troqué ici ce tour.' };
    v.tradedThisTurn = true;
    const reward = 80 + Math.floor(v.relation * 1.1);
    state.gold += reward;
    state.stats.goldEarned += reward;
    v.relation = Math.min(100, v.relation + 6);
    return { ok: true, message: `Échanges fructueux avec ${v.name} : +${reward} pièces d’or.` };
  }

  if (action === 'learn') {
    if (!playerUnit) return { ok: false, message: 'Amenez une unité dans le village pour apprendre.' };
    if (v.relation < 55) return { ok: false, message: 'Atteignez 55 de relation pour recevoir leur savoir.' };
    playerUnit.specialty = v.specialtyTaught;
    v.relation = Math.min(100, v.relation + 5);
    addChronicle(state, `${playerUnit.name} apprend l’art du clan ${TRIBE_META[v.tribe].label} à ${v.name}.`, 'arcane');
    return { ok: true, message: `${playerUnit.name} devient spécialiste !` };
  }

  // Raid
  if (!playerUnit || playerUnit.attack < 4) return { ok: false, message: 'Une troupe armée est nécessaire.' };
  v.relation = 0;
  v.raided = true;
  const plunder = 180 + (KINGDOMS[state.config.kingdomId].combatBonus > 0.1 ? 80 : 0);
  state.gold += plunder;
  state.stats.goldEarned += plunder;
  playerUnit.hp = Math.max(4, playerUnit.hp - 8);
  addChronicle(state, `${v.name} est pillé (+${plunder} or). Les peuples voisins s’en méfient.`, 'combat');
  return { ok: true, message: `Butin saisi : ${plunder} pièces d’or.` };
}

export function resolveDungeonChoice(state: GameState, choiceId: string): { ok: boolean; message: string } {
  const modal = state.activeDungeon;
  if (!modal) return { ok: false, message: 'Aucun événement actif.' };
  const ev = DUNGEON_EVENTS.find((e) => e.id === modal.eventId);
  const choice = ev?.choices.find((c) => c.id === choiceId);
  const unit = state.units.find((u) => u.id === modal.unitId);
  const tile = state.tiles[modal.y][modal.x];
  if (!ev || !choice || !unit) return { ok: false, message: 'Choix invalide.' };

  tile.dungeonExplored = true;
  state.stats.dungeonsExplored += 1;
  state.score += 100;
  const mult = hasHero(state, 'lyra_pathfinder') ? 2 : 1;
  let result = '';

  const nearestBastion = state.bastions
    .filter((b) => b.owner === state.config.kingdomId)
    .sort((a, z) => Math.hypot(a.x - modal.x, a.y - modal.y) - Math.hypot(z.x - modal.x, z.y - modal.y))[0];

  if (choice.outcome === 'gold') {
    const amt = (190 + Math.floor(Math.random() * 110)) * mult;
    state.gold += amt;
    state.stats.goldEarned += amt;
    result = `Vous mettez au jour un coffre ancien : +${amt} pièces d’or !`;
  } else if (choice.outcome === 'relic') {
    const amt = 20 * mult;
    if (nearestBastion) {
      nearestBastion.stock.relics += amt;
      result = `Une relique rayonnante rejoint l’entrepôt de ${nearestBastion.name} (+${amt} Reliques).`;
    } else {
      state.gold += 220 * mult;
      result = `Faute de bastion, la relique est estimée à ${220 * mult} pièces d’or.`;
    }
  } else if (choice.outcome === 'liberty') {
    const pts = 20 * mult;
    state.totalLiberty += pts;
    if (nearestBastion) nearestBastion.stock.relics += 10;
    result = `Les récits des anciens enflamment les esprits : +${pts} Flammes de Liberté !`;
  } else if (choice.outcome === 'map') {
    revealAround(state, modal.x, modal.y, 6);
    state.gold += 110 * mult;
    result = `Des portulans précieux révèlent une vaste région (+${110 * mult} or).`;
  } else if (choice.outcome === 'ally') {
    const ally = makeUnit(state, 'scout', state.config.kingdomId, modal.x, modal.y, 'herbalist');
    state.units.push(ally);
    result = 'Un Éclaireur survivant prête serment et rejoint votre expédition !';
  } else if (choice.outcome === 'blessing') {
    unit.hp = unit.maxHp;
    state.totalLiberty += 15;
    result = 'Une lumière dorée guérit votre éclaireur et inspire vos bastions (+15 Flammes de Liberté).';
  } else {
    const safe = KINGDOMS[state.config.kingdomId].combatBonus >= 0.2 || Math.random() < 0.55;
    if (safe) {
      const amt = 260 * mult;
      state.gold += amt;
      state.stats.goldEarned += amt;
      result = `L’embuscade est déjouée avec brio ! +${amt} pièces d’or.`;
    } else {
      unit.hp = Math.max(4, unit.hp - 7);
      state.gold += 95;
      result = 'Des gardiens d’ombre blessent votre éclaireur (−7 PV), mais vous fuyez avec 95 or.';
    }
  }

  modal.resolvedText = result;
  addChronicle(state, `Donjon « ${ev.title} » : ${result}`, 'arcane');
  return { ok: true, message: result };
}

export function resolveRoyalDemand(state: GameState, accept: boolean): { ok: boolean; message: string } {
  const demand = state.activeRoyalDemand;
  if (!demand) return { ok: false, message: 'Aucune audience en cours.' };
  let msg: string;
  if (accept) {
    if (demand.kind === 'tax' && demand.newTaxRate !== undefined) {
      state.oldWorld.taxRate = demand.newTaxRate;
      state.oldWorld.royalRelation = Math.min(100, state.oldWorld.royalRelation + 6);
      msg = `Vous acceptez la hausse : les impôts royaux passent à ${demand.newTaxRate} %.`;
    } else {
      const pay = Math.min(state.gold, demand.goldCost ?? 120);
      state.gold -= pay;
      msg = `Vous versez ${pay} pièces d’or au trésor de la Couronne.`;
    }
    addChronicle(state, msg, 'royal');
  } else {
    if (!state.oldWorld.boycottedGoods.includes(demand.boycottGood)) {
      state.oldWorld.boycottedGoods.push(demand.boycottGood);
    }
    state.totalLiberty += 40;
    state.oldWorld.royalRelation = Math.max(0, state.oldWorld.royalRelation - 18);
    for (const b of state.bastions) {
      if (b.owner === state.config.kingdomId) {
        b.libertyPercent = Math.min(100, b.libertyPercent + 8);
      }
    }
    msg = `Révolte du Port ! La cargaison de ${RESOURCES[demand.boycottGood].label} est jetée à la mer (+40 Flammes de Liberté, +8 % Indépendance).`;
    addChronicle(state, msg, 'royal');
  }
  state.activeRoyalDemand = null;
  return { ok: true, message: msg };
}

export function selectNextHero(state: GameState, heroId: string): { ok: boolean; message: string } {
  if (state.recruitedHeroIds.includes(heroId)) return { ok: false, message: 'Héros déjà rallié.' };
  state.selectedHeroId = heroId;
  return { ok: true, message: 'Prochain Héros Légendaire choisi.' };
}

function applyHeroInstantEffect(state: GameState, heroId: string): void {
  if (heroId === 'corvus_cartographer') {
    for (const v of state.villages) revealAround(state, v.x, v.y, 1);
    for (let y = 0; y < state.height; y++) {
      for (let x = 0; x < state.width; x++) {
        if (state.tiles[y][x].dungeonId) state.tiles[y][x].explored = true;
      }
    }
  } else if (heroId === 'mira_harbor') {
    state.oldWorld.boycottedGoods = [];
  } else if (heroId === 'gaspard_scales') {
    state.oldWorld.taxRate = Math.max(0, state.oldWorld.taxRate - 5);
  } else if (heroId === 'alara_compass') {
    for (const u of state.units) {
      if (u.owner === state.config.kingdomId && UNIT_DEFS[u.type].isShip) {
        u.maxMoves += 1;
        u.moves += 1;
      }
    }
  } else if (heroId === 'lyra_pathfinder') {
    for (const u of state.units) {
      if (u.owner === state.config.kingdomId && (u.type === 'scout' || u.type === 'pioneer')) {
        u.maxMoves += 1;
        u.moves += 1;
      }
    }
  } else if (heroId === 'brunhilde_banner') {
    const first = state.bastions.find((b) => b.owner === state.config.kingdomId);
    if (first) state.units.push(makeUnit(state, 'paladin', state.config.kingdomId, first.x, first.y));
  } else if (heroId === 'mael_archmage') {
    for (const b of state.bastions) {
      if (b.owner === state.config.kingdomId) b.libertyPercent = Math.min(100, b.libertyPercent + 10);
    }
  }
}

export function declareIndependence(state: GameState): { ok: boolean; message: string } {
  if (state.independenceDeclared) return { ok: false, message: 'L’indépendance est déjà proclamée !' };
  const liberty = computeOverallLiberty(state);
  if (liberty < 50) {
    return { ok: false, message: `Sentiment d’indépendance insuffisant (${liberty} % / 50 % requis).` };
  }
  state.independenceDeclared = true;
  state.oldWorld.royalRelation = 0;
  spawnRoyalArmadaWave(state);
  const msg = 'La Charte des Terres Libres est proclamée ! L’Armada Royale approche des côtes !';
  addChronicle(state, msg, 'royal');
  return { ok: true, message: msg };
}

function spawnRoyalArmadaWave(state: GameState): void {
  if (state.royalArmadaWavesLeft <= 0) return;
  state.royalArmadaWavesLeft -= 1;
  state.royalArmadaSpawned += 1;
  const count = MAP_DIMENSIONS[state.config.mapSize].armadaPerWave;

  const targetBastion = state.bastions.find((b) => b.owner === state.config.kingdomId);
  const baseY = targetBastion ? targetBastion.y : Math.floor(state.height / 2);

  // Pick coastal landing tile nearest to targetBastion
  let landSpot = { x: Math.min(state.width - 3, (targetBastion?.x ?? 6) + 2), y: baseY };
  for (let r = 1; r <= 6; r++) {
    let found = false;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = (targetBastion?.x ?? 6) + dx;
        const ny = baseY + dy;
        if (nx >= 1 && ny >= 1 && nx < state.width - 2 && ny < state.height - 1) {
          const t = state.tiles[ny][nx];
          if (isLandTerrain(t.terrain) && !t.bastionId && !t.nativeVillageId) {
            landSpot = { x: nx, y: ny };
            found = true;
            break;
          }
        }
      }
      if (found) break;
    }
    if (found) break;
  }

  for (let i = 0; i < count; i++) {
    const unitType: UnitType = i === 0 && state.royalArmadaSpawned >= 2 ? 'siege_golem' : i === count - 1 ? 'royal_frigate' : 'imperial_knight';
    const spawnX = unitType === 'royal_frigate' ? Math.min(state.width - 2, landSpot.x + 2) : landSpot.x;
    const spawnY = Math.max(1, Math.min(state.height - 2, landSpot.y));
    const finalTile = state.tiles[spawnY][spawnX];
    if (unitType === 'royal_frigate' && isLandTerrain(finalTile.terrain)) {
      const u = makeUnit(state, 'imperial_knight', 'royal', landSpot.x, landSpot.y);
      state.units.push(u);
    } else {
      const u = makeUnit(state, unitType, 'royal', spawnX, spawnY);
      state.units.push(u);
    }
  }
  state.royalUnitsRemaining = state.units.filter((u) => u.owner === 'royal').length;
  addChronicle(state, `Vague ${state.royalArmadaSpawned} de l’Armada Royale débarque sur nos côtes !`, 'combat');
}

function runAiTurns(state: GameState): void {
  const rng = createRng(state.seed + state.turn * 97);

  // Move Royal Armada toward nearest player bastion
  const royalUnits = state.units.filter((u) => u.owner === 'royal');
  const myBastions = state.bastions.filter((b) => b.owner === state.config.kingdomId);
  for (const ru of royalUnits) {
    if (myBastions.length === 0) break;
    const target = myBastions.sort(
      (a, z) => Math.hypot(a.x - ru.x, a.y - ru.y) - Math.hypot(z.x - ru.x, z.y - ru.y)
    )[0];
    if (UNIT_DEFS[ru.type].isShip) {
      // Coastal bombardment if adjacent to player unit
      const adj = state.units.find(
        (u) => u.owner === state.config.kingdomId && u.location === 'map' && Math.hypot(u.x - ru.x, u.y - ru.y) <= 2
      );
      if (adj && rng() < 0.4) {
        adj.hp -= 5;
        if (adj.hp <= 0) state.units = state.units.filter((x) => x.id !== adj.id);
      }
      continue;
    }
    const dx = Math.sign(target.x - ru.x);
    const dy = Math.sign(target.y - ru.y);
    const nx = ru.x + dx;
    const ny = ru.y + dy;
    if (nx >= 0 && ny >= 0 && nx < state.width && ny < state.height) {
      const dest = state.tiles[ny][nx];
      const defender = state.units.find(
        (u) => u.owner === state.config.kingdomId && u.location === 'map' && !u.aboardShipId && u.x === nx && u.y === ny
      );
      if (defender) {
        resolveCombat(state, ru, defender, dest);
      } else if (isLandTerrain(dest.terrain)) {
        ru.x = nx;
        ru.y = ny;
        if (dest.bastionId) {
          const b = state.bastions.find((x) => x.id === dest.bastionId && x.owner === state.config.kingdomId);
          if (b) {
            b.owner = 'royal';
            addChronicle(state, `L’Armada Royale s’empare de ${b.name} !`, 'combat');
          }
        }
      }
    }
  }

  // Gentle rival expansion growth
  for (const r of state.rivals) {
    r.gold += 18;
    if (r.gold > 250 && rng() < 0.15) {
      r.strength += 1;
      r.gold -= 120;
    }
  }
}

export function checkEndConditions(state: GameState): void {
  if (state.phase !== 'playing') return;
  const playerId = state.config.kingdomId;
  const myBastions = state.bastions.filter((b) => b.owner === playerId);
  const myUnits = state.units.filter((u) => u.owner === playerId);
  state.royalUnitsRemaining = state.units.filter((u) => u.owner === 'royal').length;

  if (myBastions.length === 0 && myUnits.length === 0) {
    state.phase = 'defeat';
    state.endReason = 'Votre dernière colonie et vos dernières troupes ont disparu des Marches.';
    return;
  }

  if (state.independenceDeclared && myBastions.length === 0) {
    state.phase = 'defeat';
    state.endReason = 'L’Armada Royale a repris tous vos bastions libres.';
    return;
  }

  if (state.independenceDeclared && state.royalArmadaWavesLeft === 0 && state.royalUnitsRemaining === 0) {
    state.phase = 'victory';
    state.score += 1000 + myBastions.length * 250 + state.gold;
    state.endReason = 'L’Armada Royale est vaincue ! Les Marches d’Aethelgard sont souveraines et libres !';
    addChronicle(state, 'VICTOIRE ! La République des Marches Libres entre dans la légende.', 'victory');
  }
}

export function endTurn(state: GameState): void {
  if (state.phase !== 'playing') return;
  state.turn += 1;
  state.seasonIndex = (state.seasonIndex + 1) % 4;
  if (state.seasonIndex === 0) state.year += 1;

  // Reset native trades
  for (const v of state.villages) v.tradedThisTurn = false;

  // Refresh player & enemy unit moves + healing
  const healingHero = hasHero(state, 'celeste_alchemist');
  for (const u of state.units) {
    u.moves = u.maxMoves;
    if (u.location === 'to_old_world') {
      u.voyageTurns -= 1;
      if (u.voyageTurns <= 0) {
        u.location = 'old_world';
        addChronicle(state, `${u.name} atteint le Grand Port de l’Ancien Continent.`, 'neutral');
      }
    } else if (u.location === 'to_new_world') {
      u.voyageTurns -= 1;
      if (u.voyageTurns <= 0) {
        u.location = 'map';
        u.x = state.width - 3;
        u.y = Math.floor(state.height / 2);
        // Move embarked passengers along
        for (const p of getPassengers(state, u.id)) {
          p.location = 'map';
          p.x = u.x;
          p.y = u.y;
        }
        addChronicle(state, `${u.name} revient en vue des Marches d’Aethelgard.`, 'neutral');
      }
    } else if (u.owner === state.config.kingdomId && u.hp < u.maxHp) {
      if (healingHero) u.hp = Math.min(u.maxHp, u.hp + 5);
      else if (u.fortified || state.tiles[u.y][u.x].bastionId) u.hp = Math.min(u.maxHp, u.hp + 4);
    }
  }

  // Process player bastions
  let totalRenown = 0;
  let totalLibertyGain = 0;
  for (const b of state.bastions) {
    if (b.owner !== state.config.kingdomId) continue;
    const rates = getBastionRates(state, b);

    for (const g of RESOURCE_LIST) {
      b.stock[g] = Math.max(0, Math.min(rates.storageCap, b.stock[g] + rates.production[g]));
    }
    // Food balance & growth
    b.stock.food = Math.max(0, b.stock.food - rates.foodConsumed);
    if (rates.netFood > 0) b.foodGrowth += rates.netFood;
    else if (b.stock.food === 0 && b.colonists.length > 1) {
      b.foodGrowth = Math.max(0, b.foodGrowth - 10);
    }
    if (b.foodGrowth >= 100) {
      b.foodGrowth -= 100;
      const newCol: BastionColonist = {
        id: uid(state, 'col'),
        name: `Habitant de ${b.name}`,
        specialty: 'free',
        assignment: { kind: 'idle' },
        trainingTurns: 0,
      };
      b.colonists.push(newCol);
      autoAssignSingleColonist(state, b, newCol);
      addChronicle(state, `Un nouvel habitant naît et s’établit à ${b.name} !`, 'gold');
    }

    // Academy training
    if (b.buildings.includes('academy')) {
      for (const col of b.colonists) {
        if (col.assignment.job === 'student' && col.specialty === 'free') {
          col.trainingTurns += 1;
          if (col.trainingTurns >= 6) {
            col.specialty = 'blacksmith';
            col.assignment = { kind: 'building', job: 'blacksmith' };
            col.trainingTurns = 0;
            addChronicle(state, `${col.name} achève sa formation de Maître Forgeron à ${b.name}.`, 'gold');
          }
        }
      }
    }

    // Construction progress
    if (b.construction) {
      const produced = Math.max(0, rates.production.planks);
      const fromStock = Math.min(b.stock.planks, 6);
      const step = produced > 0 ? fromStock : Math.min(b.stock.planks, 2);
      if (step > 0) {
        b.stock.planks -= step;
        b.construction.progress += step;
      }
      if (b.construction.progress >= b.construction.costPlanks) {
        completeConstruction(state, b);
      }
    }

    // Liberty progression
    b.libertyPoints += rates.libertyPerTurn;
    b.libertyPercent = Math.min(100, Math.round(b.libertyPoints / Math.max(1, b.colonists.length * 1.4)));
    totalLibertyGain += rates.libertyPerTurn;
    totalRenown += rates.renownPerTurn;
  }

  state.totalLiberty += totalLibertyGain;

  // Legendary Hero recruitment
  if (state.selectedHeroId) {
    const hero = LEGENDARY_HEROES.find((h) => h.id === state.selectedHeroId);
    if (hero && state.totalLiberty >= hero.libertyCost) {
      state.totalLiberty -= hero.libertyCost;
      state.recruitedHeroIds.push(hero.id);
      applyHeroInstantEffect(state, hero.id);
      addChronicle(state, `Le Héros Légendaire ${hero.name} (${hero.title}) rejoint votre Conseil !`, 'arcane');
      const next = LEGENDARY_HEROES.find((h) => !state.recruitedHeroIds.includes(h.id));
      state.selectedHeroId = next?.id ?? null;
      state.score += 200;
    }
  }

  // Dock immigration via Renown
  if (!state.independenceDeclared) {
    state.oldWorld.renownProgress += totalRenown;
    if (state.oldWorld.renownProgress >= state.oldWorld.renownNeeded && state.oldWorld.dockColonists.length < 6) {
      state.oldWorld.renownProgress -= state.oldWorld.renownNeeded;
      const pool: SpecialtyId[] = ['free', 'farmer', 'lumberjack', 'miner', 'herbalist', 'carpenter', 'bard'];
      const picked = pool[state.turn % pool.length];
      state.oldWorld.dockColonists.push(picked);
      addChronicle(state, 'Votre renommée attire un nouvel aventurier sur les quais de l’Ancien Continent !', 'gold');
    }
  }

  // Royal Tax Demand every 14 turns before Independence
  if (
    !state.independenceDeclared &&
    !state.activeRoyalDemand &&
    state.turn > 10 &&
    state.turn % 14 === 0 &&
    state.oldWorld.taxRate < 45
  ) {
    const goodPool: GoodId[] = ['potions', 'cloaks', 'weapons', 'hides'];
    const boycotted = goodPool[(state.turn / 14) % goodPool.length | 0];
    const nextTax = Math.min(45, state.oldWorld.taxRate + 5);
    state.activeRoyalDemand = {
      id: uid(state, 'royal'),
      kind: 'tax',
      title: 'Édit du Haut-Roi',
      message: `La Couronne exige un tribut accru sur le commerce maritime. Les taxes passeront de ${state.oldWorld.taxRate} % à ${nextTax} %.`,
      newTaxRate: nextTax,
      boycottGood: boycotted,
      cargoLost: 30,
    };
  }

  // Spawn next Royal Armada wave every 5 turns during War of Independence
  if (state.independenceDeclared && state.royalArmadaWavesLeft > 0 && state.turn % 5 === 0) {
    spawnRoyalArmadaWave(state);
  }

  runAiTurns(state);
  recomputeVisibility(state);
  if (state.tutorialStep === 5) state.tutorialStep = 6;
  checkEndConditions(state);
}

export function getNextActiveUnit(state: GameState): Unit | null {
  const ready = state.units.filter(
    (u) => u.owner === state.config.kingdomId && u.location === 'map' && !u.aboardShipId && u.moves > 0 && !u.fortified
  );
  if (ready.length === 0) return null;
  const curIdx = ready.findIndex((u) => u.id === state.selectedUnitId);
  return ready[(curIdx + 1) % ready.length];
}

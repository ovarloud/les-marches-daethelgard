import { describe, expect, it } from 'vitest';
import {
  assignColonist,
  checkEndConditions,
  createNewGame,
  declareIndependence,
  disembarkUnit,
  endTurn,
  foundBastion,
  getBastionRates,
  getPassengers,
  oldWorldTrade,
  resolveCombat,
  resolveDungeonChoice,
  resolveRoyalDemand,
} from '../src/game/engine';
import { MAP_DIMENSIONS, MAP_THEME_LIST } from '../src/game/constants';
import { parseImportedSave } from '../src/game/storage';

describe('Les Marches d’Aethelgard — Moteur de jeu', () => {
  it('génère des cartes valides sur les 4 tailles et les 5 thèmes de mondes', () => {
    for (const size of ['skirmish', 'compact', 'standard', 'epic'] as const) {
      const state = createNewGame('aldor', size, true, 42, 'aethelgard');
      const dims = MAP_DIMENSIONS[size];
      expect(state.width).toBe(dims.width);
      expect(state.height).toBe(dims.height);
      expect(state.villages.length).toBeGreaterThanOrEqual(4);
      const highSeasCount = state.tiles.flat().filter((t) => t.terrain === 'high_seas').length;
      const dungeonCount = state.tiles.flat().filter((t) => Boolean(t.dungeonId)).length;
      expect(highSeasCount).toBeGreaterThan(0);
      expect(dungeonCount).toBeGreaterThanOrEqual(5);
      const ship = state.units.find((u) => u.id === state.selectedUnitId);
      expect(ship).toBeDefined();
      expect(getPassengers(state, ship!.id).length).toBe(2);
      expect(state.tutorialStep).toBe(0);
    }

    for (const theme of MAP_THEME_LIST) {
      const state = createNewGame('emerald', 'compact', false, 123, theme);
      expect(state.config.mapTheme).toBe(theme);
      expect(state.tutorialStep).toBe(7);
      const landTiles = state.tiles.flat().filter((t) => t.terrain !== 'high_seas' && t.terrain !== 'ocean' && t.terrain !== 'coast');
      expect(landTiles.length).toBeGreaterThan(30);
    }
  });

  it('normalise proprement une ancienne sauvegarde (large -> epic, mapTheme absent)', () => {
    const legacy = createNewGame('aldor', 'compact', false, 11, 'aethelgard');
    const raw = JSON.stringify({
      ...legacy,
      config: { kingdomId: 'aldor', mapSize: 'large', tutorialEnabled: false },
    });
    const parsed = parseImportedSave(raw);
    expect(parsed?.config.mapSize).toBe('epic');
    expect(parsed?.config.mapTheme).toBe('aethelgard');
  });

  it('applique les bonus asymétriques des 4 royaumes', () => {
    const forges = createNewGame('forges', 'compact', false, 10);
    const ship = forges.units.find((u) => u.id === forges.selectedUnitId);
    expect(ship?.type).toBe('merchant_ship');
    expect(ship?.cargoCapacity).toBe(4);
    expect(forges.gold).toBe(480);

    const emerald = createNewGame('emerald', 'compact', false, 10);
    const aldor = createNewGame('aldor', 'compact', false, 10);
    expect(emerald.villages[0].relation).toBeGreaterThan(aldor.villages[0].relation);
  });

  it('permet de débarquer, fonder un bastion, affecter un colon et produire', () => {
    const state = createNewGame('aldor', 'compact', true, 77);
    const ship = state.units.find((u) => u.id === state.selectedUnitId)!;
    const passenger = getPassengers(state, ship.id)[0];

    // Find adjacent land tile
    let landed = false;
    for (let dy = -1; dy <= 1 && !landed; dy++) {
      for (let dx = -1; dx <= 1 && !landed; dx++) {
        const nx = ship.x + dx;
        const ny = ship.y + dy;
        const t = state.tiles[ny]?.[nx];
        if (t && t.terrain !== 'high_seas' && t.terrain !== 'ocean' && t.terrain !== 'coast') {
          const r = disembarkUnit(state, passenger.id, nx, ny);
          expect(r.ok).toBe(true);
          landed = true;
        }
      }
    }
    expect(landed).toBe(true);

    const foundRes = foundBastion(state, passenger.id, 'Port-Test');
    expect(foundRes.ok).toBe(true);
    const bastion = state.bastions.find((b) => b.name === 'Port-Test')!;
    expect(bastion).toBeDefined();

    // Assign colonist as bard and verify liberty production
    const col = bastion.colonists[0];
    assignColonist(state, bastion.id, col.id, { kind: 'building', job: 'bard' });
    const rates = getBastionRates(state, bastion);
    expect(rates.libertyPerTurn).toBeGreaterThan(0);

    const beforeFood = bastion.foodGrowth;
    const prevTurn = state.turn;
    endTurn(state);
    expect(state.turn).toBe(prevTurn + 1);
    expect(bastion.libertyPoints).toBeGreaterThan(0);
    expect(bastion.foodGrowth).toBeGreaterThanOrEqual(beforeFood);
  });

  it('gère le commerce royal, les impôts et le boycott de la Révolte du Port', () => {
    const state = createNewGame('forges', 'compact', false, 12);
    const ship = state.units.find((u) => u.id === state.selectedUnitId)!;
    ship.location = 'old_world';
    ship.cargo = { potions: 50 };
    const goldBefore = state.gold;

    const trade = oldWorldTrade(state, ship.id, 'potions', 'sell', 50);
    expect(trade.ok).toBe(true);
    expect(state.gold).toBeGreaterThan(goldBefore);
    expect(ship.cargo.potions).toBeUndefined();

    state.activeRoyalDemand = {
      id: 'd1',
      kind: 'tax',
      title: 'Édit',
      message: 'Hausse des taxes',
      newTaxRate: 15,
      boycottGood: 'potions',
      cargoLost: 30,
    };
    const revolt = resolveRoyalDemand(state, false);
    expect(revolt.ok).toBe(true);
    expect(state.oldWorld.boycottedGoods).toContain('potions');
    expect(state.totalLiberty).toBeGreaterThanOrEqual(40);

    ship.cargo = { potions: 50 };
    const blocked = oldWorldTrade(state, ship.id, 'potions', 'sell', 50);
    expect(blocked.ok).toBe(false);
  });

  it('déclenche et résout un événement de donjon', () => {
    const state = createNewGame('griffon', 'compact', false, 55);
    const unit = state.units.find((u) => u.owner === 'griffon' && u.aboardShipId)!;
    unit.aboardShipId = undefined;
    state.activeDungeon = { eventId: 'runic_vault', unitId: unit.id, x: 2, y: 2 };
    const beforeGold = state.gold;
    const res = resolveDungeonChoice(state, 'open_chest');
    expect(res.ok).toBe(true);
    expect(state.gold).toBeGreaterThan(beforeGold);
    expect(state.tiles[2][2].dungeonExplored).toBe(true);
  });

  it('gère les combats, la déclaration d’indépendance et la victoire', () => {
    const state = createNewGame('griffon', 'compact', false, 91);
    const ship = state.units.find((u) => u.id === state.selectedUnitId)!;
    const p = getPassengers(state, ship.id)[0];
    p.aboardShipId = undefined;
    p.x = 5;
    p.y = 5;
    const found = foundBastion(state, p.id, 'Citadelle Libre');
    expect(found.ok).toBe(true);
    const bastion = state.bastions.find((b) => b.name === 'Citadelle Libre')!;

    // Refused below 50% liberty
    const tooEarly = declareIndependence(state);
    expect(tooEarly.ok).toBe(false);

    // Accepted at >= 50% liberty
    bastion.libertyPercent = 65;
    const decl = declareIndependence(state);
    expect(decl.ok).toBe(true);
    expect(state.independenceDeclared).toBe(true);
    expect(state.units.some((u) => u.owner === 'royal')).toBe(true);

    // Simulate combat victory
    const paladin = {
      id: 'hero_p',
      type: 'paladin' as const,
      owner: 'griffon' as const,
      name: 'Paladin',
      specialty: 'free' as const,
      x: 5,
      y: 5,
      hp: 42,
      maxHp: 42,
      moves: 3,
      maxMoves: 3,
      attack: 30,
      defense: 20,
      cargoCapacity: 0,
      cargo: {},
      goldCargo: 0,
      fortified: false,
      location: 'map' as const,
      voyageTurns: 0,
    };
    const royalTarget = state.units.find((u) => u.owner === 'royal')!;
    royalTarget.hp = 5;
    state.units.push(paladin);
    resolveCombat(state, paladin, royalTarget, state.tiles[royalTarget.y][royalTarget.x]);
    expect(state.stats.battlesWon).toBe(1);

    // Clearing all waves & royal troops yields victory
    state.royalArmadaWavesLeft = 0;
    state.units = state.units.filter((u) => u.owner !== 'royal');
    checkEndConditions(state);
    expect(state.phase).toBe('victory');
  });

  it('sérialise et désérialise l’état complet en JSON', () => {
    const state = createNewGame('emerald', 'compact', true, 123);
    const json = JSON.stringify(state);
    const restored = parseImportedSave(json);
    expect(restored).not.toBeNull();
    expect(restored?.seed).toBe(123);
    expect(restored?.config.kingdomId).toBe('emerald');
  });
});

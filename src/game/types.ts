export type KingdomId = 'aldor' | 'forges' | 'griffon' | 'emerald';

export type MapSizeId = 'skirmish' | 'compact' | 'standard' | 'epic';

export type MapThemeId = 'aethelgard' | 'archipelago' | 'fjords' | 'delta' | 'inland_sea';

export interface MapThemeDef {
  id: MapThemeId;
  name: string;
  subtitle: string;
  description: string;
  highlight: string;
  previewSeed: number;
}

export type TerrainType =
  | 'high_seas'
  | 'ocean'
  | 'coast'
  | 'plains'
  | 'meadow'
  | 'forest'
  | 'hills'
  | 'mountains'
  | 'marsh';

export type BonusType =
  | 'fish'
  | 'grain'
  | 'timber'
  | 'iron_vein'
  | 'mithril'
  | 'herbs'
  | 'game'
  | 'crystal';

export type GoodId =
  | 'food'
  | 'wood'
  | 'ore'
  | 'herbs'
  | 'hides'
  | 'planks'
  | 'weapons'
  | 'potions'
  | 'cloaks'
  | 'relics';

export type SpecialtyId =
  | 'free'
  | 'farmer'
  | 'lumberjack'
  | 'miner'
  | 'herbalist'
  | 'trapper'
  | 'carpenter'
  | 'blacksmith'
  | 'alchemist'
  | 'tanner'
  | 'bard';

export type BuildingId =
  | 'palisade'
  | 'ramparts'
  | 'docks'
  | 'carpentry'
  | 'forge'
  | 'alchemy_tower'
  | 'tannery'
  | 'warehouse'
  | 'tavern'
  | 'council_hall'
  | 'sanctuary'
  | 'academy'
  | 'shipyard';

export type UnitType =
  | 'colonist'
  | 'pioneer'
  | 'scout'
  | 'guard'
  | 'paladin'
  | 'wagon'
  | 'caravel'
  | 'merchant_ship'
  | 'galleon'
  | 'royal_frigate'
  | 'imperial_knight'
  | 'siege_golem';

export type FactionOwner = KingdomId | 'royal' | 'native' | 'rival_1' | 'rival_2';

export type TribeKind = 'wood_elves' | 'dragonborn' | 'deep_dwarves';

export type HeroOrder = 'exploration' | 'commerce' | 'war' | 'arcane';

export interface Tile {
  x: number;
  y: number;
  terrain: TerrainType;
  bonus?: BonusType;
  river?: boolean;
  road?: boolean;
  farmed?: boolean;
  explored: boolean;
  visible: boolean;
  dungeonId?: string;
  dungeonExplored?: boolean;
  nativeVillageId?: string;
  bastionId?: string;
}

export interface Unit {
  id: string;
  type: UnitType;
  owner: FactionOwner;
  name: string;
  specialty: SpecialtyId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  moves: number;
  maxMoves: number;
  attack: number;
  defense: number;
  cargoCapacity: number;
  cargo: Partial<Record<GoodId, number>>;
  goldCargo: number;
  fortified: boolean;
  aboardShipId?: string;
  location: 'map' | 'old_world' | 'to_old_world' | 'to_new_world';
  voyageTurns: number;
}

export interface ColonistAssignment {
  kind: 'tile' | 'building' | 'idle';
  /** Relative offset index 0..7 around bastion (excluding center) */
  tileOffsetIndex?: number;
  /** Produced resource on the tile */
  tileGood?: GoodId;
  /** Workshop job */
  job?: 'carpenter' | 'blacksmith' | 'alchemist' | 'tanner' | 'bard' | 'cleric' | 'student';
}

export interface BastionColonist {
  id: string;
  name: string;
  specialty: SpecialtyId;
  assignment: ColonistAssignment;
  trainingTurns: number;
}

export interface Bastion {
  id: string;
  name: string;
  owner: FactionOwner;
  x: number;
  y: number;
  isCoastal: boolean;
  stock: Record<GoodId, number>;
  colonists: BastionColonist[];
  buildings: BuildingId[];
  construction: {
    targetType: 'building' | 'unit';
    targetId: BuildingId | UnitType;
    progress: number;
    costPlanks: number;
    costWeapons: number;
  } | null;
  libertyPoints: number;
  libertyPercent: number;
  foodGrowth: number;
  fortificationBonus: number;
}

export interface NativeVillage {
  id: string;
  name: string;
  tribe: TribeKind;
  x: number;
  y: number;
  relation: number; // 0 hostile .. 100 allied
  specialtyTaught: SpecialtyId;
  desiredGood: GoodId;
  tradedThisTurn: boolean;
  giftsGiven: number;
  raided: boolean;
}

export interface RivalFaction {
  id: 'rival_1' | 'rival_2';
  name: string;
  kingdomId: KingdomId;
  color: string;
  relation: number;
  war: boolean;
  bastionIds: string[];
  gold: number;
  strength: number;
}

export interface LegendaryHeroDef {
  id: string;
  name: string;
  title: string;
  order: HeroOrder;
  quote: string;
  effectText: string;
  portrait: string;
  libertyCost: number;
}

export interface DungeonChoice {
  id: string;
  label: string;
  flavor: string;
  outcome: 'gold' | 'relic' | 'ally' | 'map' | 'ambush' | 'blessing' | 'liberty';
  riskNote: string;
}

export interface DungeonEventDef {
  id: string;
  title: string;
  description: string;
  choices: DungeonChoice[];
}

export interface ActiveDungeonModal {
  eventId: string;
  unitId: string;
  x: number;
  y: number;
  resolvedText?: string;
}

export interface RoyalDemand {
  id: string;
  kind: 'tax' | 'tribute';
  title: string;
  message: string;
  newTaxRate?: number;
  goldCost?: number;
  boycottGood: GoodId;
  cargoLost: number;
}

export interface OldWorldState {
  marketPrices: Record<GoodId, number>;
  boycottedGoods: GoodId[];
  dockColonists: SpecialtyId[];
  renownProgress: number;
  renownNeeded: number;
  taxRate: number; // percentage e.g. 8 .. 45
  royalRelation: number;
}

export interface ChronicleEntry {
  turn: number;
  year: number;
  season: string;
  text: string;
  tone: 'neutral' | 'gold' | 'combat' | 'arcane' | 'royal' | 'victory';
}

export interface GameConfig {
  kingdomId: KingdomId;
  mapSize: MapSizeId;
  mapTheme: MapThemeId;
  tutorialEnabled: boolean;
}

export interface GameState {
  version: number;
  seed: number;
  turn: number;
  year: number;
  seasonIndex: number; // 0..3
  config: GameConfig;
  width: number;
  height: number;
  tiles: Tile[][];
  units: Unit[];
  bastions: Bastion[];
  villages: NativeVillage[];
  rivals: RivalFaction[];
  oldWorld: OldWorldState;
  gold: number;
  totalLiberty: number;
  selectedHeroId: string | null;
  recruitedHeroIds: string[];
  independenceDeclared: boolean;
  royalArmadaWavesLeft: number;
  royalArmadaSpawned: number;
  royalUnitsRemaining: number;
  phase: 'playing' | 'victory' | 'defeat';
  endReason?: string;
  score: number;
  selectedUnitId: string | null;
  activeBastionId: string | null;
  activeVillageId: string | null;
  activeDungeon: ActiveDungeonModal | null;
  activeRoyalDemand: RoyalDemand | null;
  tutorialStep: number; // 0 = intro modal, 1..6 = guided steps, 7 = done
  chronicle: ChronicleEntry[];
  stats: {
    dungeonsExplored: number;
    battlesWon: number;
    goldEarned: number;
    colonistsRecruited: number;
    goodsSold: number;
  };
  nextIdCounter: number;
  lastNotice?: string;
}

export interface KingdomDef {
  id: KingdomId;
  name: string;
  leader: string;
  factionLabel: string;
  portrait: string;
  color: string;
  accent: string;
  summary: string;
  bonuses: string[];
  startingShip: UnitType;
  startingGold: number;
  renownMultiplier: number;
  priceVolatility: number;
  combatBonus: number;
  nativeRelationBonus: number;
}

export interface ResourceDef {
  id: GoodId;
  label: string;
  shortLabel: string;
  basePrice: number;
  category: 'raw' | 'refined' | 'treasure';
  color: string;
  symbol: string;
}

export interface BuildingDef {
  id: BuildingId;
  label: string;
  costPlanks: number;
  costGold: number;
  requires?: BuildingId;
  description: string;
  unlocksJob?: BastionColonist['assignment']['job'];
}

export interface UnitDef {
  type: UnitType;
  label: string;
  maxHp: number;
  maxMoves: number;
  attack: number;
  defense: number;
  cargoCapacity: number;
  isShip: boolean;
  costGold?: number;
  costPlanks?: number;
  costWeapons?: number;
  description: string;
}

export interface BastionRates {
  production: Record<GoodId, number>;
  libertyPerTurn: number;
  renownPerTurn: number;
  foodConsumed: number;
  netFood: number;
  storageCap: number;
  defenseBonus: number;
}

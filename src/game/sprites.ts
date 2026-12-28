import type { GoodId, SpecialtyId, TribeKind, UnitType } from './types';

const SHIP_TYPES = new Set<UnitType>(['caravel', 'merchant_ship', 'galleon', 'royal_frigate']);

const imgCache = new Map<string, HTMLImageElement>();
const loadListeners = new Set<() => void>();

export function subscribeSpriteLoads(cb: () => void): () => void {
  loadListeners.add(cb);
  return () => {
    loadListeners.delete(cb);
  };
}

function notifyLoad(): void {
  for (const cb of loadListeners) cb();
}

function getOrLoadImage(url: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imgCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onload = notifyLoad;
    img.src = url;
    imgCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

// -----------------------------------------------------------------------------
// Unit & Ship Sprites (3D pre-rendered ships + sculpted Baroque oil tokens)
// -----------------------------------------------------------------------------
export function getUnitSpriteUrl(type: UnitType, _primary?: string, _accent?: string): string {
  if (SHIP_TYPES.has(type)) {
    return `./art/map/ship-${type}.png`;
  }
  if (type === 'wagon') {
    return './art/map/unit-wagon.png';
  }
  return `./art/tokens/${type}.png`;
}

export function getUnitPortraitUrl(type: UnitType): string {
  if (SHIP_TYPES.has(type)) {
    return `./art/map/ship-${type}.png`;
  }
  return `./art/portraits/unit-${type}.jpg`;
}

export function getUnitImage(type: UnitType, _primary?: string, _accent?: string): HTMLImageElement | null {
  return getOrLoadImage(getUnitSpriteUrl(type));
}

// -----------------------------------------------------------------------------
// Evolutionary 3D Stone Castles (Tier 1..3)
// -----------------------------------------------------------------------------
export function getCastleSpriteUrl(tier: 1 | 2 | 3, _primary?: string, _accent?: string): string {
  return `./art/map/castle-t${tier}.png`;
}

export function getCastleImage(tier: 1 | 2 | 3, _primary?: string, _accent?: string): HTMLImageElement | null {
  return getOrLoadImage(getCastleSpriteUrl(tier));
}

// -----------------------------------------------------------------------------
// Temperate 3D Forest Trees & Alpine Peaks
// -----------------------------------------------------------------------------
const TREE_URLS = [
  './art/map/tree-oak-1.png',
  './art/map/tree-oak-2.png',
  './art/map/tree-pine-1.png',
  './art/map/tree-pine-2.png',
] as const;

export function getTreeImage(variant: number): HTMLImageElement | null {
  const idx = ((variant % TREE_URLS.length) + TREE_URLS.length) % TREE_URLS.length;
  return getOrLoadImage(TREE_URLS[idx]);
}

export function getMountainImage(variant: 'peak1' | 'peak2' | 'mine'): HTMLImageElement | null {
  const url =
    variant === 'mine'
      ? './art/map/mountain-mine.png'
      : variant === 'peak2'
        ? './art/map/mountain-2.png'
        : './art/map/mountain-1.png';
  return getOrLoadImage(url);
}

// -----------------------------------------------------------------------------
// Native Strongholds & Ancient Dungeon Ruins
// -----------------------------------------------------------------------------
export function getVillageSpriteUrl(tribe: TribeKind): string {
  return `./art/map/village-${tribe}.png`;
}

export function getVillageImage(tribe: TribeKind): HTMLImageElement | null {
  return getOrLoadImage(getVillageSpriteUrl(tribe));
}

export function getDungeonSpriteUrl(explored: boolean): string {
  return explored ? './art/map/dungeon-cleared.png' : './art/map/dungeon-active.png';
}

export function getDungeonImage(explored: boolean): HTMLImageElement | null {
  return getOrLoadImage(getDungeonSpriteUrl(explored));
}

// -----------------------------------------------------------------------------
// 10 Unified Dark-Walnut & Antique-Gold Painted RPG Resource Icons
// -----------------------------------------------------------------------------
export function getResourceIconUrl(good: GoodId): string {
  return `./art/icons/${good}.png`;
}

export function getResourceImage(good: GoodId): HTMLImageElement | null {
  return getOrLoadImage(getResourceIconUrl(good));
}

// -----------------------------------------------------------------------------
// 11 Oil-Painted Colonist Specialty Portraits
// -----------------------------------------------------------------------------
export function getSpecialtyPortraitUrl(spec: SpecialtyId): string {
  return `./art/portraits/spec-${spec}.jpg`;
}

/** Pre-warm essential map sprites so the first frame paints instantaneously. */
export function preloadCoreMapSprites(): void {
  if (typeof Image === 'undefined') return;
  const urls = [
    './art/map/castle-t1.png',
    './art/map/castle-t2.png',
    './art/map/castle-t3.png',
    './art/map/ship-caravel.png',
    './art/map/ship-merchant_ship.png',
    './art/map/ship-galleon.png',
    './art/map/ship-royal_frigate.png',
    './art/map/tree-oak-1.png',
    './art/map/tree-oak-2.png',
    './art/map/tree-pine-1.png',
    './art/map/tree-pine-2.png',
    './art/map/mountain-1.png',
    './art/map/mountain-2.png',
    './art/map/mountain-mine.png',
    './art/map/village-wood_elves.png',
    './art/map/village-dragonborn.png',
    './art/map/village-deep_dwarves.png',
    './art/map/dungeon-active.png',
    './art/map/dungeon-cleared.png',
    './art/tokens/colonist.png',
    './art/tokens/pioneer.png',
    './art/tokens/scout.png',
    './art/tokens/guard.png',
    './art/tokens/paladin.png',
    './art/tokens/imperial_knight.png',
    './art/tokens/siege_golem.png',
    './art/map/unit-wagon.png',
  ];
  for (const u of urls) getOrLoadImage(u);
}

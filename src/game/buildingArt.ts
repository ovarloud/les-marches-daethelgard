import type { BastionColonist, BonusType, BuildingId, TerrainType } from './types';

// -----------------------------------------------------------------------------
// 13 Museum-Grade Chiaroscuro Oil-Painted Buildings
// -----------------------------------------------------------------------------
export function getBuildingArtUrl(id: BuildingId): string {
  return `./art/buildings/${id}.jpg`;
}

// -----------------------------------------------------------------------------
// 7 Candlelit Interior Workshop Oil Paintings
// -----------------------------------------------------------------------------
export function getWorkshopArtUrl(
  job: NonNullable<BastionColonist['assignment']['job']>,
  _upgraded?: boolean
): string {
  return `./art/workshops/${job}.jpg`;
}

// -----------------------------------------------------------------------------
// 9 Romantic / Dutch Golden Age Oil-Painted Terrain Biomes
// -----------------------------------------------------------------------------
export function getBiomeArtUrl(
  terrain: TerrainType,
  _bonus?: BonusType,
  _river?: boolean,
  _farmed?: boolean
): string {
  return `./art/biomes/${terrain}.jpg`;
}

export type BiomeId =
  | 'ocean'
  | 'lake'
  | 'ice'
  | 'tundra'
  | 'taiga'
  | 'temperate_forest'
  | 'grassland'
  | 'mediterranean'
  | 'desert'
  | 'savanna'
  | 'rainforest'
  | 'mountain';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  color: string;
  /** Defensive combat bonus for units standing here. */
  defense: number;
  /** Movement cost multiplier (1 = normal). */
  moveCost: number;
  /** How attractive the land is for people (0..1). */
  habitability: number;
  /** Ambient animals drawn when zoomed in. */
  animals: readonly string[];
  /** Ambient animal density per tile (0..1). */
  animalDensity: number;
}

/** Order defines the numeric id stored in the world's Uint8Array. */
export const BIOME_ORDER: readonly BiomeId[] = [
  'ocean',
  'lake',
  'ice',
  'tundra',
  'taiga',
  'temperate_forest',
  'grassland',
  'mediterranean',
  'desert',
  'savanna',
  'rainforest',
  'mountain',
];

export const BIOMES: Record<BiomeId, BiomeDef> = {
  ocean: { id: 'ocean', name: 'Ocean', color: '#1d3f66', defense: 0, moveCost: 1, habitability: 0, animals: ['🐋', '🐬', '🐟', '🦈', '🐙'], animalDensity: 0.08 },
  lake: { id: 'lake', name: 'Lake', color: '#3a73a8', defense: 0, moveCost: 1, habitability: 0, animals: ['🦆', '🐟', '🦢'], animalDensity: 0.3 },
  ice: { id: 'ice', name: 'Ice Sheet', color: '#e9f1f5', defense: 0.2, moveCost: 2.5, habitability: 0.01, animals: ['🐧', '🦭', '🐻‍❄️'], animalDensity: 0.15 },
  tundra: { id: 'tundra', name: 'Tundra', color: '#a9b3a0', defense: 0.05, moveCost: 1.6, habitability: 0.08, animals: ['🦌', '🐺', '🦊', '🦉'], animalDensity: 0.35 },
  taiga: { id: 'taiga', name: 'Boreal Forest', color: '#4e6b4a', defense: 0.25, moveCost: 1.5, habitability: 0.25, animals: ['🐻', '🦌', '🐺', '🦫'], animalDensity: 0.45 },
  temperate_forest: { id: 'temperate_forest', name: 'Temperate Forest', color: '#5f8a4c', defense: 0.2, moveCost: 1.2, habitability: 0.9, animals: ['🦌', '🦊', '🐗', '🐿️', '🐄', '🐓'], animalDensity: 0.45 },
  grassland: { id: 'grassland', name: 'Grassland / Steppe', color: '#a3b062', defense: 0, moveCost: 1, habitability: 0.7, animals: ['🐎', '🐄', '🐑', '🦬'], animalDensity: 0.5 },
  mediterranean: { id: 'mediterranean', name: 'Mediterranean', color: '#b3a865', defense: 0.1, moveCost: 1.1, habitability: 0.85, animals: ['🐐', '🐑', '🦎', '🐝'], animalDensity: 0.4 },
  desert: { id: 'desert', name: 'Desert', color: '#d8c38c', defense: 0, moveCost: 1.6, habitability: 0.06, animals: ['🐪', '🦂', '🦎'], animalDensity: 0.2 },
  savanna: { id: 'savanna', name: 'Savanna', color: '#b8a457', defense: 0.05, moveCost: 1.1, habitability: 0.5, animals: ['🦁', '🐘', '🦒', '🦓', '🦏'], animalDensity: 0.5 },
  rainforest: { id: 'rainforest', name: 'Rainforest', color: '#2f6b35', defense: 0.35, moveCost: 2, habitability: 0.35, animals: ['🐒', '🦜', '🐆', '🐍', '🦥'], animalDensity: 0.6 },
  mountain: { id: 'mountain', name: 'Mountains', color: '#8b7d6b', defense: 0.5, moveCost: 2.2, habitability: 0.2, animals: ['🐐', '🦅', '🐏'], animalDensity: 0.3 },
};

export const biomeAt = (index: number): BiomeDef => BIOMES[BIOME_ORDER[index]];
export const biomeIndex = (id: BiomeId) => BIOME_ORDER.indexOf(id);

/** [west, south, east, north] in degrees. */
export type Box = readonly [number, number, number, number];

/** Region shaped biomes. The first matching box wins; latitude rules fill the rest. */
export const BIOME_REGIONS: readonly { biome: BiomeId; box: Box }[] = [
  // Deserts that sit inside mountain boxes must come first
  { biome: 'desert', box: [-71.5, -28, -69.2, -17] }, // Atacama
  // Mountains
  { biome: 'mountain', box: [73, 27.5, 103, 37] }, // Himalaya / Tibet
  { biome: 'mountain', box: [67, 34, 75, 40] }, // Hindu Kush / Pamir
  { biome: 'mountain', box: [72, 40, 88, 44] }, // Tian Shan
  { biome: 'mountain', box: [85, 48, 100, 53] }, // Altai / Sayan
  { biome: 'mountain', box: [6, 45.3, 14, 47.5] }, // Alps
  { biome: 'mountain', box: [-1.5, 42.3, 2.5, 43] }, // Pyrenees
  { biome: 'mountain', box: [39, 41.5, 48, 43.5] }, // Caucasus
  { biome: 'mountain', box: [45, 29, 54, 36] }, // Zagros
  { biome: 'mountain', box: [38, 37.5, 44, 40.5] }, // Eastern Anatolia
  { biome: 'mountain', box: [22.5, 45.2, 26, 48.5] }, // Carpathians
  { biome: 'mountain', box: [58, 52, 61, 67] }, // Urals
  { biome: 'mountain', box: [5.5, 60, 13, 68] }, // Scandinavian mountains
  { biome: 'mountain', box: [-9, 30.5, -1, 34] }, // Atlas
  { biome: 'mountain', box: [36, 6, 40.5, 14] }, // Ethiopian highlands
  { biome: 'mountain', box: [-116, 37, -105, 49] }, // Rockies
  { biome: 'mountain', box: [-128, 49, -114, 60] }, // Canadian Rockies
  { biome: 'mountain', box: [-122, 36, -118.5, 48] }, // Sierra Nevada / Cascades
  { biome: 'mountain', box: [-153, 61, -141, 64] }, // Alaska range
  { biome: 'mountain', box: [-79, -5, -73, 8] }, // Northern Andes
  { biome: 'mountain', box: [-77, -18, -68, -6] }, // Central Andes
  { biome: 'mountain', box: [-72, -40, -68, -18] }, // Southern Andes
  { biome: 'mountain', box: [-74, -52, -71, -40] }, // Patagonian Andes
  { biome: 'mountain', box: [138, -6, 147, -4] }, // New Guinea highlands
  { biome: 'mountain', box: [168, -45, 172, -42] }, // Southern Alps
  // Deserts
  { biome: 'desert', box: [-17, 17, 35, 31] }, // Sahara
  { biome: 'desert', box: [25, 22, 35, 31.5] }, // Egypt
  { biome: 'desert', box: [34, 13, 60, 31] }, // Arabia
  { biome: 'desert', box: [36, 30, 45, 35] }, // Syrian desert
  { biome: 'desert', box: [53, 27, 62, 35] }, // Iranian plateau
  { biome: 'desert', box: [69, 24, 75, 30] }, // Thar
  { biome: 'desert', box: [52, 37, 66, 45] }, // Karakum / Kyzylkum
  { biome: 'desert', box: [77, 36.5, 90, 41.5] }, // Taklamakan
  { biome: 'desert', box: [90, 38, 113, 45.5] }, // Gobi
  { biome: 'desert', box: [12, -28, 25, -17] }, // Kalahari / Namib
  { biome: 'desert', box: [115, -32, 142, -19] }, // Australian outback
  { biome: 'desert', box: [-118, 28, -108, 41] }, // Mojave / Sonora / Great Basin
  { biome: 'desert', box: [40, 2, 51, 12] }, // Horn of Africa
  // Mediterranean climate
  { biome: 'mediterranean', box: [-10, 30, 42, 44] },
  { biome: 'mediterranean', box: [-124, 32, -117, 40] },
  { biome: 'mediterranean', box: [-73, -38, -70, -30] },
  { biome: 'mediterranean', box: [17, -35, 24, -32] },
  { biome: 'mediterranean', box: [114, -36, 124, -30] },
  // Rainforest
  { biome: 'rainforest', box: [-79, -12, -47, 6] }, // Amazon
  { biome: 'rainforest', box: [8, -6, 31, 5] }, // Congo
  { biome: 'rainforest', box: [-13, 4, 8, 8] }, // West African coast
  { biome: 'rainforest', box: [92, -11, 155, 12] }, // South-East Asia
  { biome: 'rainforest', box: [-92, 7, -77, 18] }, // Central America
  { biome: 'rainforest', box: [47, -25, 51, -12] }, // East Madagascar
  // Grassland / steppe
  { biome: 'grassland', box: [-106, 30, -95, 53] }, // Great Plains
  { biome: 'grassland', box: [-65, -39, -56, -30] }, // Pampas
  { biome: 'grassland', box: [28, 44, 80, 53] }, // Eurasian steppe
  { biome: 'grassland', box: [-71, -52, -63, -38] }, // Patagonia
  { biome: 'grassland', box: [96, 45.5, 120, 50] }, // Mongolian steppe
  { biome: 'savanna', box: [120, -19, 150, -10] }, // Northern Australia
];

/** Regions (by GeoRegion code) that are fully covered by ice sheets. */
export const ICE_REGIONS: readonly string[] = ['GRL', 'ATA', 'ATF', 'SGS'];

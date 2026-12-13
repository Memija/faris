import type { BiomeId } from './biomes';

export type DisasterCategory = 'natural' | 'manmade';

export type DisasterId =
  | 'earthquake'
  | 'volcano'
  | 'tsunami'
  | 'hurricane'
  | 'wildfire'
  | 'drought'
  | 'blizzard'
  | 'flood'
  | 'nuclear_meltdown'
  | 'industrial_explosion'
  | 'financial_crash'
  | 'epidemic'
  | 'power_blackout'
  | 'oil_spill'
  | 'urban_fire';

export interface DisasterDef {
  id: DisasterId;
  name: string;
  category: DisasterCategory;
  icon: string;
  color: string;
  durationDays: number;
  /** Visual and devastation radius in tiles. */
  radius: number;
  coastalOnly?: boolean;
  cityRequired?: boolean;
  minTier?: number;
  biomes?: readonly BiomeId[];
  /** Restricted to northern/local season names. */
  seasons?: readonly ('Winter' | 'Spring' | 'Summer' | 'Autumn')[];
  maxAbsLat?: number;
  minYear?: number;
  requiresFactory?: boolean;
  requiresNuclear?: boolean;
  /** Immediate impacts on the affected province / city / nation. */
  devastation: number;
  stability: number;
  crime: number;
  populationLoss: number;
  gdpBoost?: { value: number; days: number };
  damageBuilding?: boolean;
  fallout?: boolean;
  description: string;
}

export const DISASTERS: Record<DisasterId, DisasterDef> = {
  // --- Natural Disasters ---
  earthquake: {
    id: 'earthquake', name: 'Major Earthquake', category: 'natural', icon: '🌍', color: '#e08b3e',
    durationDays: 20, radius: 2.2, devastation: 0.35, stability: -5, crime: 8, populationLoss: 0.015,
    damageBuilding: true, description: 'Severe seismic shock collapses buildings and infrastructure.',
  },
  volcano: {
    id: 'volcano', name: 'Volcanic Eruption', category: 'natural', icon: '🌋', color: '#ff5226',
    durationDays: 35, radius: 2.8, biomes: ['mountain', 'mediterranean', 'rainforest'],
    devastation: 0.45, stability: -6, crime: 6, populationLoss: 0.02, gdpBoost: { value: -0.4, days: 180 },
    damageBuilding: true, description: 'Ash clouds and lava devastate the surrounding region.',
  },
  tsunami: {
    id: 'tsunami', name: 'Tsunami', category: 'natural', icon: '🌊', color: '#2ea3e0',
    durationDays: 18, radius: 2.5, coastalOnly: true,
    devastation: 0.4, stability: -6, crime: 10, populationLoss: 0.02,
    damageBuilding: true, description: 'Colossal ocean waves strike the coast and wreck ports.',
  },
  hurricane: {
    id: 'hurricane', name: 'Hurricane / Typhoon', category: 'natural', icon: '🌀', color: '#58b4e6',
    durationDays: 16, radius: 3.2, coastalOnly: true, maxAbsLat: 38, seasons: ['Summer', 'Autumn'],
    devastation: 0.3, stability: -4, crime: 8, populationLoss: 0.008,
    damageBuilding: true, description: 'Fierce cyclonic winds and storm surges batter coastal cities.',
  },
  wildfire: {
    id: 'wildfire', name: 'Mega Wildfire', category: 'natural', icon: '🔥', color: '#ff7b24',
    durationDays: 25, radius: 2.4, biomes: ['temperate_forest', 'taiga', 'mediterranean', 'savanna'], seasons: ['Summer', 'Autumn'],
    devastation: 0.28, stability: -3, crime: 4, populationLoss: 0.004,
    description: 'Out-of-control fires scorch forests and farmland.',
  },
  drought: {
    id: 'drought', name: 'Severe Drought', category: 'natural', icon: '🏜️', color: '#d9a441',
    durationDays: 60, radius: 3.5, biomes: ['desert', 'savanna', 'grassland', 'mediterranean'],
    devastation: 0.18, stability: -5, crime: 6, populationLoss: 0.01, gdpBoost: { value: -0.6, days: 180 },
    description: 'Crop failures and water shortages trigger food price spikes.',
  },
  blizzard: {
    id: 'blizzard', name: 'Polar Blizzard', category: 'natural', icon: '❄️', color: '#9cd8ff',
    durationDays: 22, radius: 3.2, biomes: ['tundra', 'taiga', 'temperate_forest', 'mountain'], seasons: ['Winter'],
    devastation: 0.16, stability: -3, crime: 5, populationLoss: 0.004,
    description: 'Freezing whiteout paralyzes transport and power lines.',
  },
  flood: {
    id: 'flood', name: 'Catastrophic Flood', category: 'natural', icon: '🌧️', color: '#4784d6',
    durationDays: 20, radius: 2.4, biomes: ['temperate_forest', 'rainforest', 'grassland'],
    devastation: 0.25, stability: -4, crime: 6, populationLoss: 0.007,
    description: 'Overflowing rivers and torrential rain submerge towns.',
  },

  // --- Normal / Man-Made Disasters ---
  industrial_explosion: {
    id: 'industrial_explosion', name: 'Industrial Explosion', category: 'manmade', icon: '🏭', color: '#e66c37',
    durationDays: 18, radius: 1.8, cityRequired: true, requiresFactory: true,
    devastation: 0.26, stability: -4, crime: 6, populationLoss: 0.005, damageBuilding: true,
    description: 'A chemical plant blast rocks the industrial district.',
  },
  financial_crash: {
    id: 'financial_crash', name: 'Financial Market Crash', category: 'manmade', icon: '📉', color: '#e04f5f',
    durationDays: 45, radius: 2.2, cityRequired: true, minTier: 2,
    devastation: 0.06, stability: -8, crime: 12, populationLoss: 0, gdpBoost: { value: -1.6, days: 240 },
    description: 'Bank failures and market panic wipe out wealth and jobs.',
  },
  epidemic: {
    id: 'epidemic', name: 'Epidemic Outbreak', category: 'manmade', icon: '🦠', color: '#7ad14b',
    durationDays: 50, radius: 2.6, cityRequired: true, minTier: 2,
    devastation: 0.1, stability: -7, crime: 8, populationLoss: 0.018, gdpBoost: { value: -0.9, days: 180 },
    description: 'A contagious disease spreads rapidly through dense urban areas.',
  },
  power_blackout: {
    id: 'power_blackout', name: 'Power Grid Blackout', category: 'manmade', icon: '⚡', color: '#f2cb4b',
    durationDays: 14, radius: 2.0, cityRequired: true, minYear: 1930,
    devastation: 0.08, stability: -5, crime: 18, populationLoss: 0.001,
    description: 'Cascading grid failure plunges cities into darkness and looting.',
  },
  oil_spill: {
    id: 'oil_spill', name: 'Massive Oil Spill', category: 'manmade', icon: '🛢️', color: '#69625c',
    durationDays: 35, radius: 2.4, coastalOnly: true, minYear: 1950,
    devastation: 0.2, stability: -4, crime: 3, populationLoss: 0.001, gdpBoost: { value: -0.4, days: 150 },
    description: 'A supertanker rupture coats the coastline in crude oil.',
  },
  urban_fire: {
    id: 'urban_fire', name: 'Great Urban Fire', category: 'manmade', icon: '🧯', color: '#f05d30',
    durationDays: 16, radius: 1.8, cityRequired: true,
    devastation: 0.28, stability: -4, crime: 10, populationLoss: 0.006, damageBuilding: true,
    description: 'A raging conflagration sweeps across crowded city blocks.',
  },
  nuclear_meltdown: {
    id: 'nuclear_meltdown', name: 'Reactor Meltdown', category: 'manmade', icon: '☢️', color: '#c4e83a',
    durationDays: 60, radius: 2.5, cityRequired: true, minTier: 3, minYear: 1955, requiresNuclear: true,
    devastation: 0.45, stability: -10, crime: 12, populationLoss: 0.012, fallout: true, damageBuilding: true,
    description: 'A nuclear power plant suffers a core meltdown, spreading radiation.',
  },
};

export const DISASTER_LIST: readonly DisasterDef[] = Object.values(DISASTERS);

export type BuildingId =
  | 'factory'
  | 'military_factory'
  | 'railway'
  | 'barracks'
  | 'airbase'
  | 'port'
  | 'research_lab'
  | 'police_station'
  | 'hospital'
  | 'housing'
  | 'bunker'
  | 'missile_silo';

export interface BuildingEffects {
  /** Province GDP bonus per level (fraction). */
  gdp?: number;
  /** Research points per day per level. */
  research?: number;
  /** Manpower cap bonus per level (fraction of city share). */
  manpower?: number;
  /** Crime reduction per level (fraction). */
  crime?: number;
  /** Nation stability per level. */
  stability?: number;
  /** Unit training speed bonus per level in this city. */
  production?: number;
  /** Defense bonus per level for units in the province. */
  defense?: number;
  /** Population growth bonus (percentage points/year) per level. */
  populationGrowth?: number;
  /** Land movement speed bonus in this province per level (fraction). */
  moveSpeed?: number;
  /** Bonus aircraft range in tiles from this airport per level. */
  airRange?: number;
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  icon: string;
  /** Modern billions USD per level (scaled by scenario cost scale). */
  cost: number;
  buildDays: number;
  maxLevel: number;
  coastalOnly?: boolean;
  /** Skyline colour in the city view. */
  color: string;
  effects: BuildingEffects;
  description: string;
}

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  factory: { id: 'factory', name: 'Civilian Factory', icon: '🏭', cost: 3, buildDays: 90, maxLevel: 10, color: '#8d8d8d', effects: { gdp: 0.06 }, description: '+6% province GDP per level.' },
  military_factory: { id: 'military_factory', name: 'Military Factory', icon: '⚙️', cost: 4, buildDays: 100, maxLevel: 10, color: '#6b705c', effects: { production: 0.15 }, description: 'Required for tanks, artillery and launchers. +15% unit training speed.' },
  railway: { id: 'railway', name: 'Train Railway', icon: '🚆', cost: 2, buildDays: 55, maxLevel: 5, color: '#7e6c5a', effects: { gdp: 0.05, moveSpeed: 0.14 }, description: 'Builds train tracks linking nearby cities. +5% GDP & +14% troop rail speed per level.' },
  barracks: { id: 'barracks', name: 'Barracks', icon: '🎖️', cost: 1, buildDays: 45, maxLevel: 5, color: '#7a6a4f', effects: { manpower: 0.1, production: 0.05 }, description: '+10% manpower, faster training.' },
  airbase: { id: 'airbase', name: 'Airport & Airbase', icon: '🛫', cost: 3, buildDays: 85, maxLevel: 5, color: '#5a6f8a', effects: { gdp: 0.04, production: 0.08, airRange: 3 }, description: 'Required for aircraft. Upgrades expand runways & terminals (+4% GDP, +3 range per level).' },
  port: { id: 'port', name: 'Naval Docks', icon: '⚓', cost: 3, buildDays: 100, maxLevel: 5, coastalOnly: true, color: '#3f6a8a', effects: { gdp: 0.05, production: 0.12 }, description: 'Required for warships & carriers. Upgrades build bigger docks & cranes (+5% GDP per level).' },
  research_lab: { id: 'research_lab', name: 'Research Lab', icon: '🔬', cost: 3, buildDays: 120, maxLevel: 5, color: '#5a8a8a', effects: { research: 0.8 }, description: '+0.8 research points per day.' },
  police_station: { id: 'police_station', name: 'Police Station', icon: '🚔', cost: 0.4, buildDays: 30, maxLevel: 5, color: '#3a4f8a', effects: { crime: 0.12 }, description: '-12% crime per level. Required for SWAT.' },
  hospital: { id: 'hospital', name: 'Hospital', icon: '🏥', cost: 1.5, buildDays: 90, maxLevel: 5, color: '#c9d6df', effects: { stability: 0.4, populationGrowth: 0.1 }, description: '+stability, faster population growth.' },
  housing: { id: 'housing', name: 'Housing Blocks', icon: '🏢', cost: 1, buildDays: 60, maxLevel: 10, color: '#b08968', effects: { manpower: 0.05, populationGrowth: 0.15 }, description: 'More people, more manpower.' },
  bunker: { id: 'bunker', name: 'Fortifications', icon: '🧱', cost: 1.5, buildDays: 60, maxLevel: 5, color: '#6d6875', effects: { defense: 0.25 }, description: '+25% defense per level for units in the province.' },
  missile_silo: { id: 'missile_silo', name: 'Missile Silo', icon: '🎯', cost: 6, buildDays: 150, maxLevel: 1, color: '#4a4e69', effects: {}, description: 'Launch missiles and nuclear warheads from this city.' },
};

export const BUILDING_LIST: readonly BuildingDef[] = Object.values(BUILDINGS);

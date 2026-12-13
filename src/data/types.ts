/**
 * Static data definitions. Everything in `src/data` is plain, serialisable,
 * read-only configuration. Game logic lives in `src/engine`.
 */

export type ScenarioId = 'modern' | 'coldwar' | 'ww2' | 'ww1';

export type GovernmentId =
  | 'democracy'
  | 'constitutional_monarchy'
  | 'absolute_monarchy'
  | 'authoritarian'
  | 'communist'
  | 'fascist'
  | 'theocracy';

/** Every modifier a tech, law, government, building or formable can change. */
export type ModifierKey =
  | 'gdpGrowth' // additive, percentage points per year
  | 'taxEfficiency' // multiplicative bonus (0.1 = +10%)
  | 'stability' // additive, target stability points
  | 'manpowerRate' // additive share of population available as manpower
  | 'research' // multiplicative bonus
  | 'landAttack'
  | 'landDefense'
  | 'armorAttack'
  | 'airAttack'
  | 'navalAttack'
  | 'productionSpeed' // multiplicative bonus to unit training speed
  | 'unitCost' // multiplicative (negative = cheaper)
  | 'crime' // multiplicative (negative = less crime)
  | 'policeEfficiency'
  | 'populationGrowth' // additive, percentage points per year
  | 'inflation' // additive, percentage points per year
  | 'civilianSpending' // additive share of GDP spent on civilian budget
  | 'politicalPower' // additive political power per day
  | 'missileRange' // additive tiles
  | 'nukeYield'; // additive radius in tiles

export type Modifiers = Partial<Record<ModifierKey, number>>;

/**
 * A geographic region = one feature of the world-atlas `countries-50m` topology.
 * Keyed by its exact `properties.name` because a few features share ids or have none.
 */
export interface GeoRegionDef {
  /** Exact world-atlas `properties.name`. */
  atlasName: string;
  /** Unique code. ISO-3166 alpha-3 for sovereign states and territories when one exists. */
  code: string;
  /** Modern sovereign nation code when this region is a dependent territory (e.g. Greenland -> 'DNK'). */
  owner?: string;
}

export interface ModernNationDef {
  /** ISO-3166 alpha-3, must match a GeoRegionDef.code. */
  code: string;
  name: string;
  /** Millions of people (2025 estimate). */
  population: number;
  /** Nominal GDP in billions of USD (2025 estimate). */
  gdp: number;
  government: GovernmentId;
  /** Map colour, `#rrggbb`. */
  color: string;
  /** CityDef.id of the capital. */
  capital: string;
}

export interface CityDef {
  /** Stable snake_case key, e.g. 'saint_petersburg'. */
  id: string;
  /** Modern display name. */
  name: string;
  /** GeoRegionDef.code of the region the city lies in. */
  region: string;
  lat: number;
  lon: number;
  /** Metro population in millions (modern). */
  population: number;
  /** Era-specific display names, e.g. { ww1: 'Petrograd', ww2: 'Leningrad' }. */
  historicalNames?: Partial<Record<ScenarioId, string>>;
}

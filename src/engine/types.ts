import type { Rng } from '../core/random';
import type { BuildingId } from '../data/buildings';
import type { DifficultyId } from '../data/difficulty';
import type { DisasterCategory, DisasterId } from '../data/disasters';
import type { NationLaws } from '../data/laws';
import type { TechId } from '../data/technologies';
import type { GovernmentId, ModifierKey, ScenarioId } from '../data/types';
import type { UnitTypeId } from '../data/units';

export const TILE_OCEAN = 0;
export const TILE_LAKE = 1;
export const TILE_LAND = 2;

/** Static raster world (shared by all games, never mutated after generation). */
export interface World {
  kind: Uint8Array;
  biome: Uint8Array;
  /** Index into GEO_REGIONS, -1 for water / unknown. */
  region: Int16Array;
  /** Province id, -1 for water. */
  province: Int32Array;
  /** 1 for straits / canals: land tiles ships may pass. */
  canal: Uint8Array;
  /** Distance to the nearest coast in tiles (0 = coast), capped. Used for ocean shading. */
  coastDistance: Uint8Array;
}

/** Province layout produced by world generation. */
export interface ProvinceLayout {
  id: number;
  region: string;
  tileCount: number;
  center: number;
  cityDefId: string | null;
  neighbors: number[];
  /** Weights used to distribute population / GDP inside a region. */
  popWeight: number;
  gdpWeight: number;
  coastal: boolean;
}

export interface Province {
  id: number;
  region: string;
  center: number;
  tileCount: number;
  neighbors: number[];
  coastal: boolean;
  owner: string | null;
  controller: string | null;
  /** People. */
  population: number;
  /** Base GDP, billions USD per year. */
  gdp: number;
  cityId: number | null;
  /** 0..1 war damage, heals slowly. */
  devastation: number;
}

export type QueueKind = 'unit' | 'building' | 'tier';

export interface QueueItem {
  kind: QueueKind;
  id: string;
  daysLeft: number;
  totalDays: number;
  /** Money paid, refunded on cancel. */
  paid: number;
}

export interface City {
  id: number;
  defId: string;
  name: string;
  tile: number;
  province: number;
  tier: number;
  buildings: Partial<Record<BuildingId, number>>;
  /** 0..100 */
  crime: number;
  queue: QueueItem[];
  coastal: boolean;
}

export interface Unit {
  id: number;
  type: UnitTypeId;
  owner: string;
  tile: number;
  hp: number;
  /** Remaining path, next tile first. */
  path: number[];
  /** Progress towards path[0] (0..1). */
  progress: number;
  experience: number;
  missileCooldown: number;
}

export interface NationStats {
  gdp: number;
  population: number;
  provinces: number;
  ownedProvinces: number;
  /** Owned provinces controlled by someone else. */
  occupiedProvinces: number;
  cities: number;
  gdpGrowth: number;
  income: number;
  civilianSpending: number;
  militaryUpkeep: number;
  interest: number;
  tribute: number;
  researchPerDay: number;
  politicalPowerPerDay: number;
  manpowerCap: number;
  stabilityTarget: number;
  unitCount: number;
  avgCrime: number;
}

export interface Nation {
  tag: string;
  name: string;
  color: string;
  government: GovernmentId;
  alive: boolean;
  /** Billions USD. */
  money: number;
  debt: number;
  politicalPower: number;
  manpower: number;
  /** 0..100 */
  stability: number;
  /** 0..100 */
  warSupport: number;
  warExhaustion: number;
  /** Percent per year. */
  inflation: number;
  unemployment: number;
  gdpBoosts: { value: number; untilDay: number }[];
  taxRate: number;
  laws: NationLaws;
  techs: TechId[];
  researching: TechId | null;
  researchProgress: number;
  nukes: number;
  /** Days left on the warhead currently being built (0 = none). */
  nukeBuildDays: number;
  overlord: string | null;
  alliance: string | null;
  /** Opinion of other nations, -100..100. */
  opinion: Record<string, number>;
  /** Target tag -> day when war justification expires. */
  justifications: Record<string, number>;
  decisionCooldowns: Record<string, number>;
  capitalCity: number | null;
  formable: string | null;
  aggressive: boolean;
  /** Original nation for rebels. */
  rebelOf: string | null;
  /** Summed modifiers, refreshed by engine/modifiers.ts. */
  mods: Partial<Record<ModifierKey, number>>;
  stats: NationStats;
}

export type EventKind = 'info' | 'war' | 'peace' | 'danger' | 'good' | 'nuke' | 'disaster';

export interface GameEvent {
  id: number;
  day: number;
  text: string;
  kind: EventKind;
  /** Nations involved; used to decide whether the player sees it. */
  tags: string[];
  /** Optional tile to jump to. */
  tile?: number;
}

export interface Projectile {
  id: number;
  owner: string;
  from: number;
  to: number;
  progress: number;
  /** Fraction of the trip per day. */
  speed: number;
  nuclear: boolean;
}

export interface Explosion {
  id: number;
  tile: number;
  startDay: number;
  radius: number;
  nuclear: boolean;
}

export type PeaceTerm = 'white_peace' | 'take_occupied' | 'puppet' | 'annex';

export interface ActiveDisaster {
  id: number;
  defId: DisasterId;
  category: DisasterCategory;
  tile: number;
  provinceId: number;
  nationTag: string;
  startDay: number;
  endDay: number;
  radius: number;
  relieved: boolean;
}

export interface PeaceOffer {
  id: number;
  from: string;
  to: string;
  /** Who gets the spoils. */
  winner: string | null;
  term: PeaceTerm;
  day: number;
}

export interface GameState {
  scenario: ScenarioId;
  difficulty: DifficultyId;
  startTime: number;
  day: number;
  costScale: number;
  popScale: number;
  world: World;
  provinces: Province[];
  cities: City[];
  units: Unit[];
  nations: Record<string, Nation>;
  /** War pairs "A|B" with A < B. */
  wars: Set<string>;
  player: string | null;
  rng: Rng;
  nextId: number;
  events: GameEvent[];
  projectiles: Projectile[];
  explosions: Explosion[];
  /** Tile -> day the fallout disappears. */
  fallout: Map<number, number>;
  disasters: ActiveDisaster[];
  lastPlayerDisasterDay: number;
  peaceOffers: PeaceOffer[];
  /** Incremented whenever province owners/controllers change (render cache key). */
  territoryVersion: number;
  /** Transient spatial index rebuilt each tick. */
  unitsByTile: Map<number, Unit[]>;
  gameOver: boolean;
}

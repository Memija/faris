import { BUILDINGS, type BuildingEffects, type BuildingId } from '../data/buildings';
import { CITIES } from '../data/cities';
import { SCENARIO_BY_ID } from '../data/scenarios';
import type { TechId } from '../data/technologies';
import type { City, GameState, Nation, Province, Unit } from './types';

export const cityDefById = new Map(CITIES.map((c) => [c.id, c]));

export const provinceAt = (state: GameState, tile: number): Province | undefined => {
  const id = state.world.province[tile];
  return id >= 0 ? state.provinces[id] : undefined;
};

export const controllerAt = (state: GameState, tile: number) => provinceAt(state, tile)?.controller ?? null;

export const cityOfProvince = (state: GameState, province: Province | undefined): City | undefined =>
  province && province.cityId !== null ? state.cities[province.cityId] : undefined;

export const cityAtTile = (state: GameState, tile: number): City | undefined => {
  const city = cityOfProvince(state, provinceAt(state, tile));
  return city && city.tile === tile ? city : undefined;
};

/** City controller = controller of its province. */
export const cityController = (state: GameState, city: City) => state.provinces[city.province].controller;
export const cityOwner = (state: GameState, city: City) => state.provinces[city.province].owner;

export const citiesControlledBy = (state: GameState, tag: string) => state.cities.filter((c) => cityController(state, c) === tag);
export const citiesOwnedBy = (state: GameState, tag: string) => state.cities.filter((c) => cityOwner(state, c) === tag);

export const provincesOwnedBy = (state: GameState, tag: string) => state.provinces.filter((p) => p.owner === tag);

export const unitsOf = (state: GameState, tag: string): Unit[] => state.units.filter((u) => u.owner === tag);

export const hasTech = (nation: Nation, tech: TechId) => nation.techs.includes(tech);

export const aliveNations = (state: GameState) => Object.values(state.nations).filter((n) => n.alive);

export const currentDate = (state: GameState) => new Date(state.startTime + state.day * 86400000);

export const currentYear = (state: GameState) => currentDate(state).getUTCFullYear();

/** Era-appropriate city name. */
export function cityDisplayName(state: GameState, defId: string): string {
  const def = cityDefById.get(defId);
  if (!def) return defId;
  return def.historicalNames?.[state.scenario] ?? def.name;
}

export const scenarioOf = (state: GameState) => SCENARIO_BY_ID[state.scenario];

/** Sum of a building effect over every building level in a city. */
export function cityEffect(city: City, key: keyof BuildingEffects): number {
  let total = 0;
  for (const [id, level] of Object.entries(city.buildings) as [BuildingId, number][]) {
    total += (BUILDINGS[id].effects[key] ?? 0) * level;
  }
  return total;
}

export const buildingLevel = (city: City, id: BuildingId) => city.buildings[id] ?? 0;

export const totalBuildingLevels = (city: City) => Object.values(city.buildings).reduce((a, b) => a + (b ?? 0), 0);

export function capitalOf(state: GameState, nation: Nation): City | undefined {
  return nation.capitalCity !== null ? state.cities[nation.capitalCity] : undefined;
}

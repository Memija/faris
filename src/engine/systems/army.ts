import { clamp } from '../../core/math';
import { neighbors8, tilesInRadius } from '../../core/grid';
import { pick } from '../../core/random';
import { BUILDINGS } from '../../data/buildings';
import { UNITS, type UnitTypeId } from '../../data/units';
import { normalizedGdp } from '../costs';
import { citiesControlledBy, hasTech } from '../queries';
import { atWar } from '../relations';
import type { City, GameState, Nation, Unit } from '../types';
import { TILE_LAND, TILE_OCEAN } from '../types';
import { isNavigable } from '../world/generateWorld';

export function spawnUnit(state: GameState, owner: string, type: UnitTypeId, tile: number): Unit {
  const unit: Unit = { id: state.nextId++, type, owner, tile, hp: 100, path: [], progress: 0, experience: 0, missileCooldown: 0 };
  state.units.push(unit);
  return unit;
}

/** Where a unit trained in `city` appears: ships on nearby ocean water, everything else in the city. */
export function spawnTileFor(state: GameState, city: City, type: UnitTypeId): number | null {
  if (UNITS[type].domain !== 'sea') return city.tile;
  const near = [...neighbors8(city.tile), ...tilesInRadius(city.tile, 2)];
  for (const t of near) if (state.world.kind[t] === TILE_OCEAN) return t;
  for (const t of near) if (isNavigable(state.world, t) && state.world.kind[t] !== TILE_LAND) return t;
  return null;
}

/** Why a nation cannot train this unit in this city, or null if it can. */
export function unitBlockReason(nation: Nation, city: City, type: UnitTypeId): string | null {
  const def = UNITS[type];
  if (!hasTech(nation, def.requiresTech)) return 'Requires research';
  if (def.requiresBuilding && !(city.buildings[def.requiresBuilding] ?? 0)) return `Requires ${BUILDINGS[def.requiresBuilding].name}`;
  if (def.domain === 'sea' && !city.coastal) return 'City is not coastal';
  return null;
}

/** Tiles of provinces controlled by `tag` that border an enemy at war. */
function frontTiles(state: GameState, tag: string): number[] {
  const result: number[] = [];
  for (const p of state.provinces) {
    if (p.controller !== tag) continue;
    if (p.neighbors.some((n) => atWar(state, tag, state.provinces[n].controller))) result.push(p.center);
  }
  return result;
}

/** Starting military, scaled by economy, era technology and aggressiveness. */
export function spawnInitialArmies(state: GameState) {
  for (const nation of Object.values(state.nations)) {
    if (!nation.alive) continue;
    const cities = citiesControlledBy(state, nation.tag).sort((a, b) => b.tier - a.tier);
    if (cities.length === 0) continue;
    const gdpN = normalizedGdp(state, nation.stats.gdp);
    const atWarNow = [...state.wars].some((k) => k.split('|').includes(nation.tag));
    const militarization = nation.aggressive ? 1.6 : atWarNow ? 1.3 : 1;
    const divisions = clamp(Math.round(Math.sqrt(gdpN) * 0.3 * militarization), 1, 40);
    const front = frontTiles(state, nation.tag);
    const landTiles = [...cities.map((c) => c.tile), ...front, ...front];
    const can = (type: UnitTypeId) => hasTech(nation, UNITS[type].requiresTech);
    const place = (type: UnitTypeId, count: number, tiles: number[]) => {
      for (let i = 0; i < count && tiles.length; i++) spawnUnit(state, nation.tag, type, tiles[i % tiles.length]);
    };

    const tanks = can('tank') ? Math.round(divisions * 0.18) : 0;
    const artillery = can('artillery') ? Math.round(divisions * 0.1) : 0;
    place('infantry', divisions - tanks - artillery, landTiles);
    place('tank', tanks, landTiles);
    place('artillery', artillery, landTiles);
    if (can('missile_launcher')) place('missile_launcher', clamp(Math.floor(gdpN / 3000), 0, 3), cities.map((c) => c.tile));
    place('police', Math.min(4, cities.filter((c) => c.tier >= 2).length), cities.map((c) => c.tile));

    const airbases = cities.filter((c) => (c.buildings.airbase ?? 0) > 0).map((c) => c.tile);
    if (can('fighter')) place('fighter', clamp(Math.round(divisions * 0.15), 0, 8), airbases);
    if (can('bomber')) place('bomber', clamp(Math.round(divisions * 0.06), 0, 4), airbases);

    const ports = cities.filter((c) => (c.buildings.port ?? 0) > 0);
    const seaTiles = ports.map((c) => spawnTileFor(state, c, 'destroyer')).filter((t): t is number => t !== null);
    if (seaTiles.length === 0) continue;
    const year = new Date(state.startTime).getUTCFullYear();
    if (can('destroyer')) place('destroyer', clamp(Math.round(Math.sqrt(gdpN) / 14), 1, 8), seaTiles);
    if (can('submarine')) place('submarine', clamp(Math.round(Math.sqrt(gdpN) / 20), 0, 6), seaTiles);
    if (can('battleship') && year < 1950) place('battleship', clamp(Math.round(Math.sqrt(gdpN) / 25), 0, 5), seaTiles);
    if (can('carrier')) place('carrier', clamp(Math.floor(gdpN / 7000), 0, 4), seaTiles);
  }
}

/** Picks a random coastal or inland city of the nation (for AI recruitment). */
export const randomCity = (state: GameState, tag: string) => {
  const cities = citiesControlledBy(state, tag);
  return cities.length ? pick(state.rng, cities) : undefined;
};

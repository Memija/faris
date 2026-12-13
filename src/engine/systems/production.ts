import { BALANCE, CITY_TIER_NAMES } from '../../data/balance';
import { BUILDINGS, type BuildingId } from '../../data/buildings';
import { UNITS, type UnitTypeId } from '../../data/units';
import { logEvent } from '../events';
import { getModifier } from '../modifiers';
import { cityDisplayName, cityEffect, totalBuildingLevels } from '../queries';
import type { City, GameState, Nation } from '../types';
import { spawnTileFor, spawnUnit } from './army';

export const buildingSlots = (city: City) => city.tier * BALANCE.buildingSlotsPerTier;
export const queuedBuildingLevels = (city: City) => city.queue.filter((q) => q.kind === 'building').length;
export const freeBuildingSlots = (city: City) => buildingSlots(city) - totalBuildingLevels(city) - queuedBuildingLevels(city);

/** Why a building cannot be built here, or null. */
export function buildingBlockReason(city: City, id: BuildingId): string | null {
  const def = BUILDINGS[id];
  const queued = city.queue.filter((q) => q.kind === 'building' && q.id === id).length;
  if ((city.buildings[id] ?? 0) + queued >= def.maxLevel) return 'Max level';
  if (def.coastalOnly && !city.coastal) return 'Needs coast';
  if (freeBuildingSlots(city) <= 0) return 'No free slots – upgrade the city tier';
  return null;
}

/** Daily progress multiplier of a city's production queue. */
export function productionSpeed(nation: Nation, city: City, kind: 'unit' | 'building' | 'tier') {
  const base = 1 + getModifier(nation, 'productionSpeed');
  return kind === 'unit' ? base * (1 + cityEffect(city, 'production')) : Math.max(0.5, base);
}

export function enqueue(city: City, kind: 'unit' | 'building' | 'tier', id: string, days: number, paid: number) {
  city.queue.push({ kind, id, daysLeft: days, totalDays: days, paid });
}

export const unitBuildDays = (type: UnitTypeId) => UNITS[type].buildDays;
export const buildingBuildDays = (id: BuildingId) => BUILDINGS[id].buildDays;

function completeItem(state: GameState, city: City, owner: string) {
  const item = city.queue.shift()!;
  if (item.kind === 'unit') {
    const tile = spawnTileFor(state, city, item.id as UnitTypeId);
    if (tile !== null) spawnUnit(state, owner, item.id as UnitTypeId, tile);
  } else if (item.kind === 'building') {
    const id = item.id as BuildingId;
    city.buildings[id] = (city.buildings[id] ?? 0) + 1;
    if (owner === state.player) logEvent(state, `${BUILDINGS[id].icon} ${BUILDINGS[id].name} completed in ${cityDisplayName(state, city.defId)}.`, 'good', [owner], city.tile);
  } else {
    city.tier = Math.min(BALANCE.maxCityTier, city.tier + 1);
    logEvent(state, `🏙️ ${cityDisplayName(state, city.defId)} grew into a ${CITY_TIER_NAMES[city.tier]}!`, 'good', [owner], city.tile);
  }
}

export function dailyProduction(state: GameState) {
  for (const city of state.cities) {
    if (city.queue.length === 0) continue;
    const owner = state.provinces[city.province].controller;
    const nation = owner ? state.nations[owner] : undefined;
    if (!owner || !nation) continue;
    const head = city.queue[0];
    head.daysLeft -= productionSpeed(nation, city, head.kind);
    if (head.daysLeft <= 0) completeItem(state, city, owner);
  }
}

import { BALANCE } from '../../data/balance';
import { UNITS } from '../../data/units';
import { cityEffect, cityOfProvince, provinceAt } from '../queries';
import { areAllied, atWar } from '../relations';
import type { GameState, Unit } from '../types';
import { TILE_LAND } from '../types';
import { canUnitEnter, tileCost } from './pathfinding';
import { isSnowy } from './seasons';
import { captureProvince } from './territory';

export function rebuildUnitIndex(state: GameState) {
  const index = new Map<number, Unit[]>();
  for (const u of state.units) {
    const list = index.get(u.tile);
    if (list) list.push(u);
    else index.set(u.tile, [u]);
  }
  state.unitsByTile = index;
}

export const isEmbarked = (state: GameState, unit: Unit) =>
  UNITS[unit.type].domain === 'land' && state.world.kind[unit.tile] !== TILE_LAND;

/** Tiles per day for a unit at its current position. */
export function unitSpeed(state: GameState, unit: Unit): number {
  const def = UNITS[unit.type];
  const health = 0.5 + unit.hp / 200;
  if (def.domain === 'land') {
    if (isEmbarked(state, unit)) return BALANCE.transportSpeed;
    const p = provinceAt(state, unit.tile);
    const city = cityOfProvince(state, p);
    const railBonus = city && p?.controller && areAllied(state, p.controller, unit.owner) ? 1 + cityEffect(city, 'moveSpeed') : 1;
    return def.speed * health * railBonus * (isSnowy(state, unit.tile) ? 0.6 : 1);
  }
  return def.speed * health;
}

/** An enemy combat unit of the same domain blocks movement into its tile. */
function isBlocked(state: GameState, unit: Unit, tile: number): boolean {
  const domain = UNITS[unit.type].domain;
  if (domain === 'air') return false;
  const others = state.unitsByTile.get(tile);
  if (!others) return false;
  return others.some((o) => atWar(state, unit.owner, o.owner) && UNITS[o.type].domain === domain && UNITS[o.type].targets.length > 0);
}

function onEnterTile(state: GameState, unit: Unit) {
  const def = UNITS[unit.type];
  if (!def.canCapture || state.world.kind[unit.tile] !== TILE_LAND) return;
  const p = provinceAt(state, unit.tile);
  if (p && p.controller && p.controller !== unit.owner && atWar(state, unit.owner, p.controller)) captureProvince(state, p, unit.owner);
}

export function moveUnits(state: GameState) {
  for (const unit of state.units) {
    if (unit.path.length === 0) continue;
    unit.progress += unitSpeed(state, unit) / tileCost(state, unit, unit.path[0]);
    while (unit.progress >= 1 && unit.path.length) {
      const next = unit.path[0];
      if (!canUnitEnter(state, unit, next)) {
        unit.path = [];
        unit.progress = 0;
        break;
      }
      if (isBlocked(state, unit, next)) {
        unit.progress = 0.99;
        break;
      }
      const from = unit.tile;
      unit.tile = next;
      unit.path.shift();
      unit.progress -= 1;
      const fromList = state.unitsByTile.get(from);
      if (fromList) fromList.splice(fromList.indexOf(unit), 1);
      const toList = state.unitsByTile.get(next);
      if (toList) toList.push(unit);
      else state.unitsByTile.set(next, [unit]);
      onEnterTile(state, unit);
    }
    if (unit.path.length === 0) unit.progress = 0;
  }
}

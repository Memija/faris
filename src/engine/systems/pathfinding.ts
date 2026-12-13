import { GRID_W, TILE_COUNT, deltaX, neighbors8, tileIndex, tileDistance, tileX, tileY } from '../../core/grid';
import { MinHeap } from '../../core/heap';
import { BALANCE } from '../../data/balance';
import { BIOMES, BIOME_ORDER } from '../../data/biomes';
import { UNITS } from '../../data/units';
import { controllerAt } from '../queries';
import { hasAccess } from '../relations';
import type { GameState, Unit } from '../types';
import { TILE_LAND } from '../types';
import { isNavigable } from '../world/generateWorld';

/** Static passability (ignores other units). */
export function canUnitEnter(state: GameState, unit: Unit, tile: number): boolean {
  const domain = UNITS[unit.type].domain;
  if (domain === 'air') return true;
  if (domain === 'sea') return isNavigable(state.world, tile);
  if (state.world.kind[tile] !== TILE_LAND) return true; // embark as transport
  return hasAccess(state, unit.owner, controllerAt(state, tile));
}

/** Movement cost of entering a tile, in "unit-speed days". */
export function tileCost(state: GameState, unit: Unit, tile: number): number {
  const def = UNITS[unit.type];
  if (def.domain !== 'land') return 1;
  if (state.world.kind[tile] !== TILE_LAND) return (def.speed / BALANCE.transportSpeed) * 1.5 + 0.3;
  return BIOMES[BIOME_ORDER[state.world.biome[tile]]].moveCost;
}

/** Straight line of tiles (air units). */
export function linePath(from: number, to: number): number[] {
  const x0 = tileX(from);
  const y0 = tileY(from);
  const dx = deltaX(x0, tileX(to));
  const dy = tileY(to) - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const path: number[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = tileIndex(Math.round(x0 + (dx * i) / steps), Math.round(y0 + (dy * i) / steps));
    if (path[path.length - 1] !== t) path.push(t);
  }
  return path;
}

// Re-used search buffers (stamped to avoid clearing 259k entries per search).
const gScore = new Float32Array(TILE_COUNT);
const cameFrom = new Int32Array(TILE_COUNT);
const stamp = new Int32Array(TILE_COUNT);
let currentStamp = 0;

/** A* path for a unit. Returns tiles after the start, or null if unreachable. */
export function findPath(state: GameState, unit: Unit, goal: number, maxNodes = 80000): number[] | null {
  if (UNITS[unit.type].domain === 'air') return linePath(unit.tile, goal);
  if (!canUnitEnter(state, unit, goal)) return null;
  const start = unit.tile;
  if (start === goal) return [];
  currentStamp++;
  const heap = new MinHeap();
  gScore[start] = 0;
  cameFrom[start] = -1;
  stamp[start] = currentStamp;
  heap.push(start, 0);
  const nb: number[] = [];
  let expanded = 0;
  while (heap.size) {
    const current = heap.pop()!;
    if (current === goal) break;
    if (++expanded > maxNodes) return null;
    const g = gScore[current];
    const cx = tileX(current);
    for (const n of neighbors8(current, nb)) {
      if (!canUnitEnter(state, unit, n)) continue;
      const diagonal = tileX(n) !== cx && Math.floor(n / GRID_W) !== Math.floor(current / GRID_W);
      const cost = g + tileCost(state, unit, n) * (diagonal ? 1.414 : 1);
      if (stamp[n] === currentStamp && cost >= gScore[n]) continue;
      stamp[n] = currentStamp;
      gScore[n] = cost;
      cameFrom[n] = current;
      heap.push(n, cost + tileDistance(n, goal) * 0.9);
    }
  }
  if (stamp[goal] !== currentStamp) return null;
  const path: number[] = [];
  for (let t = goal; t !== start; t = cameFrom[t]) path.push(t);
  return path.reverse();
}

import { tileLat } from '../../core/grid';
import { hash01 } from '../../core/random';
import { BIOME_ORDER } from '../../data/biomes';
import { currentDate } from '../queries';
import type { GameState } from '../types';
import { TILE_LAND } from '../types';

export type Season = 'Winter' | 'Spring' | 'Summer' | 'Autumn';

/** Northern-hemisphere snow line latitude by month (0 = January). */
const SNOW_LINE_NORTH = [40, 41, 47, 55, 64, 72, 78, 76, 66, 56, 48, 43];

export const monthOf = (state: GameState) => currentDate(state).getUTCMonth();

export function seasonAt(month: number, lat: number): Season {
  const m = lat >= 0 ? month : (month + 6) % 12;
  if (m === 11 || m <= 1) return 'Winter';
  if (m <= 4) return 'Spring';
  if (m <= 7) return 'Summer';
  return 'Autumn';
}

/** Snow line for a hemisphere in a given month. */
export function snowLine(month: number, lat: number) {
  const m = lat >= 0 ? month : (month + 6) % 12;
  return lat >= 0 ? SNOW_LINE_NORTH[m] : SNOW_LINE_NORTH[m] + 6;
}

const ICE = BIOME_ORDER.indexOf('ice');
const MOUNTAIN = BIOME_ORDER.indexOf('mountain');
const DESERT = BIOME_ORDER.indexOf('desert');

/** Pure function so the renderer can use it for any month. */
export function isSnowTile(kind: number, biome: number, tile: number, month: number): boolean {
  if (kind !== TILE_LAND || biome === DESERT) return false;
  if (biome === ICE) return true;
  const lat = tileLat(tile);
  const jitter = (hash01(tile, 99) - 0.5) * 4;
  const line = snowLine(month, lat) - (biome === MOUNTAIN ? 12 : 0);
  return Math.abs(lat) + jitter >= line;
}

export const isSnowy = (state: GameState, tile: number) =>
  isSnowTile(state.world.kind[tile], state.world.biome[tile], tile, monthOf(state));

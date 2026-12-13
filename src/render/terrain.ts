import { GRID_H, GRID_W, TILE_COUNT, tileX, tileY } from '../core/grid';
import { hexToRgb, mixRgb, shadeRgb, type Rgb } from '../core/math';
import { hash01, valueNoise } from '../core/random';
import { BIOMES, BIOME_ORDER } from '../data/biomes';
import { areAllied, atWar } from '../engine/relations';
import { isSnowTile } from '../engine/systems/seasons';
import { TILE_LAKE, TILE_LAND, type GameState, type World } from '../engine/types';

export type MapMode = 'political' | 'terrain' | 'diplomacy';

export const MAP_MODES: { id: MapMode; label: string; icon: string }[] = [
  { id: 'political', label: 'Political', icon: '🗺️' },
  { id: 'terrain', label: 'Terrain & Seasons', icon: '⛰️' },
  { id: 'diplomacy', label: 'Diplomacy', icon: '🤝' },
];

const SNOW: Rgb = [240, 244, 248];
const SHALLOW: Rgb = [46, 92, 138];
const DEEP: Rgb = [16, 38, 66];
const LAKE: Rgb = [62, 122, 176];
const UNCLAIMED: Rgb = [150, 150, 140];
const FALLOUT: Rgb = [170, 220, 50];
const DIPLOMACY_COLORS = {
  self: [230, 190, 60] as Rgb,
  ally: [70, 130, 220] as Rgb,
  puppet: [110, 200, 220] as Rgb,
  enemy: [210, 60, 50] as Rgb,
  neutral: [150, 150, 150] as Rgb,
};

/** Static per-tile terrain colour with a little hill-shading noise (computed once per world). */
const terrainCache = new WeakMap<World, Float32Array>();
function terrainColors(world: World): Float32Array {
  const cached = terrainCache.get(world);
  if (cached) return cached;
  const colors = new Float32Array(TILE_COUNT * 3);
  for (let t = 0; t < TILE_COUNT; t++) {
    const base = hexToRgb(BIOMES[BIOME_ORDER[world.biome[t]]].color);
    const x = tileX(t);
    const y = tileY(t);
    const shade = (valueNoise(x / 3, y / 3, 11) - 0.5) * 0.18 + (hash01(t) - 0.5) * 0.05;
    const c = shadeRgb(base, shade);
    colors.set(c, t * 3);
  }
  terrainCache.set(world, colors);
  return colors;
}

function diplomacyColor(state: GameState, tag: string): Rgb {
  const player = state.player;
  if (!player) return DIPLOMACY_COLORS.neutral;
  if (tag === player) return DIPLOMACY_COLORS.self;
  const n = state.nations[tag];
  if (n?.overlord === player || state.nations[player]?.overlord === tag) return DIPLOMACY_COLORS.puppet;
  if (atWar(state, player, tag)) return DIPLOMACY_COLORS.enemy;
  if (areAllied(state, player, tag)) return DIPLOMACY_COLORS.ally;
  return DIPLOMACY_COLORS.neutral;
}

/** Paints the 1-pixel-per-tile base map. */
export function paintTerrain(canvas: HTMLCanvasElement, state: GameState, mode: MapMode, highlight: string | null, month: number) {
  canvas.width = GRID_W;
  canvas.height = GRID_H;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(GRID_W, GRID_H);
  const px = image.data;
  const world = state.world;
  const terrain = terrainColors(world);
  const nationColor = new Map<string, Rgb>();
  const colorOf = (tag: string | null): Rgb => {
    if (!tag) return UNCLAIMED;
    let c = nationColor.get(tag);
    if (!c) {
      c = mode === 'diplomacy' ? diplomacyColor(state, tag) : hexToRgb(state.nations[tag]?.color ?? '#888888');
      nationColor.set(tag, c);
    }
    return c;
  };
  const ownerMix = mode === 'terrain' ? 0.12 : mode === 'diplomacy' ? 0.75 : 0.66;

  for (let t = 0; t < TILE_COUNT; t++) {
    let c: Rgb;
    const kind = world.kind[t];
    if (kind !== TILE_LAND) {
      c = kind === TILE_LAKE ? LAKE : mixRgb(SHALLOW, DEEP, Math.min(1, world.coastDistance[t] / 12));
    } else {
      let base: Rgb = [terrain[t * 3], terrain[t * 3 + 1], terrain[t * 3 + 2]];
      if (isSnowTile(kind, world.biome[t], t, month)) base = mixRgb(base, SNOW, mode === 'terrain' ? 0.85 : 0.45);
      const pid = world.province[t];
      const p = pid >= 0 ? state.provinces[pid] : undefined;
      const owner = p?.owner ?? null;
      const occupied = p && p.controller !== p.owner && (tileX(t) + tileY(t)) % 2 === 0;
      const tag = occupied ? p.controller : owner;
      c = tag || mode === 'terrain' ? mixRgb(base, colorOf(tag), ownerMix) : mixRgb(base, UNCLAIMED, 0.3);
      if (highlight && owner === highlight) c = shadeRgb(c, 0.22);
      if ((state.fallout.get(t) ?? 0) > state.day) c = mixRgb(c, FALLOUT, 0.55);
    }
    const i = t * 4;
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

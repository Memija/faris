import { GRID_H, GRID_W, TILE_COUNT, tileX, tileY } from '../core/grid';
import { hexToRgb, mixRgb, rgbToCss, shadeRgb, type Rgb } from '../core/math';
import { fractalNoise, hash01, valueNoise } from '../core/random';
import { BIOMES, BIOME_ORDER } from '../data/biomes';
import { GEO_REGIONS } from '../data/geoRegions';
import { areAllied, atWar } from '../engine/relations';
import { isSnowTile } from '../engine/systems/seasons';
import { TILE_LAKE, TILE_LAND, type GameState, type World } from '../engine/types';
import type { VectorMap } from './vectorMap';

export type MapMode = 'political' | 'terrain' | 'diplomacy';

export const MAP_MODES: { id: MapMode; label: string; icon: string }[] = [
  { id: 'political', label: 'Political', icon: '🗺️' },
  { id: 'terrain', label: 'Terrain & Seasons', icon: '⛰️' },
  { id: 'diplomacy', label: 'Diplomacy', icon: '🤝' },
];

const RENDER_SCALE = 2; // 1440 x 720 smooth atlas texture
const SNOW: Rgb = [242, 246, 252];
const SHALLOW: Rgb = [42, 108, 158];
const MID_OCEAN: Rgb = [22, 62, 104];
const DEEP: Rgb = [11, 29, 54];
const LAKE: Rgb = [52, 146, 212];
const LAKE_ICE: Rgb = [176, 218, 242];
const UNCLAIMED: Rgb = [148, 148, 138];
const FALLOUT: Rgb = [172, 224, 52];
const DIPLOMACY_COLORS = {
  self: [236, 194, 62] as Rgb,
  ally: [68, 136, 228] as Rgb,
  puppet: [96, 206, 224] as Rgb,
  enemy: [216, 62, 54] as Rgb,
  neutral: [148, 152, 158] as Rgb,
};

const MOUNTAIN_IDX = BIOME_ORDER.indexOf('mountain');
const regionIndexByCode = new Map(GEO_REGIONS.map((r, i) => [r.code, i]));

/** Static per-tile terrain colour with 3D directional topographic hill-shading. */
const terrainCache = new WeakMap<World, Float32Array>();
function terrainColors(world: World): Float32Array {
  const cached = terrainCache.get(world);
  if (cached) return cached;
  const height = new Float32Array(TILE_COUNT);
  for (let t = 0; t < TILE_COUNT; t++) {
    if (world.kind[t] !== TILE_LAND) continue;
    const x = tileX(t);
    const y = tileY(t);
    const mt = world.biome[t] === MOUNTAIN_IDX ? 0.65 : 0;
    height[t] = mt + fractalNoise(x / 8, y / 8, 17) * 0.45 + valueNoise(x / 2.5, y / 2.5, 41) * 0.18;
  }
  const colors = new Float32Array(TILE_COUNT * 3);
  for (let t = 0; t < TILE_COUNT; t++) {
    const base = hexToRgb(BIOMES[BIOME_ORDER[world.biome[t]]].color);
    const x = tileX(t);
    const y = tileY(t);
    // Directional northwest sunlight relief shading
    const left = y * GRID_W + ((x - 1 + GRID_W) % GRID_W);
    const up = Math.max(0, y - 1) * GRID_W + x;
    const slope = (height[t] - height[left]) * 1.15 + (height[t] - height[up]) * 1.15;
    const grain = (hash01(t) - 0.5) * 0.04;
    const c = shadeRgb(base, Math.max(-0.28, Math.min(0.28, slope + grain)));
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

const scratch = document.createElement('canvas');
scratch.width = GRID_W;
scratch.height = GRID_H;

/** Paints the high-res atlas texture with smooth vector coastlines, 3D hill-shading & Paradox-style country borders. */
export function paintTerrain(
  canvas: HTMLCanvasElement,
  state: GameState,
  mode: MapMode,
  highlight: string | null,
  month: number,
  vectors: VectorMap | null,
) {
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
  const ownerMix = mode === 'terrain' ? 0.14 : mode === 'diplomacy' ? 0.72 : 0.62;

  // 1. Paint tile-level relief + political/seasonal raster onto scratch canvas
  const sctx = scratch.getContext('2d')!;
  const image = sctx.createImageData(GRID_W, GRID_H);
  const px = image.data;
  for (let t = 0; t < TILE_COUNT; t++) {
    let c: Rgb;
    const kind = world.kind[t];
    if (kind !== TILE_LAND) {
      if (kind === TILE_LAKE) {
        const shimmer = (valueNoise(tileX(t) / 2, tileY(t) / 2, 29) - 0.5) * 0.14;
        const frozen = isSnowTile(TILE_LAND, 0, t, month);
        c = shadeRgb(frozen ? mixRgb(LAKE, LAKE_ICE, mode === 'terrain' ? 0.65 : 0.35) : LAKE, shimmer);
      } else {
        const d = world.coastDistance[t];
        const depth = Math.min(1, d / 14);
        const oceanBase = depth < 0.35 ? mixRgb(SHALLOW, MID_OCEAN, depth / 0.35) : mixRgb(MID_OCEAN, DEEP, (depth - 0.35) / 0.65);
        const wave = (valueNoise(tileX(t) / 7, tileY(t) / 5, 61) - 0.5) * 0.08;
        c = shadeRgb(oceanBase, wave);
      }
    } else {
      let base: Rgb = [terrain[t * 3], terrain[t * 3 + 1], terrain[t * 3 + 2]];
      if (isSnowTile(kind, world.biome[t], t, month)) base = mixRgb(base, SNOW, mode === 'terrain' ? 0.82 : 0.42);
      const pid = world.province[t];
      const p = pid >= 0 ? state.provinces[pid] : undefined;
      const owner = p?.owner ?? null;
      const occupied = p && p.controller !== p.owner && (tileX(t) + tileY(t)) % 2 === 0;
      const tag = occupied ? p.controller : owner;
      c = tag || mode === 'terrain' ? mixRgb(base, colorOf(tag), ownerMix) : mixRgb(base, UNCLAIMED, 0.3);
      if (highlight && owner === highlight) c = shadeRgb(c, 0.22);
      if ((state.fallout.get(t) ?? 0) > state.day) c = mixRgb(c, FALLOUT, 0.58);
    }
    const i = t * 4;
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = 255;
  }
  sctx.putImageData(image, 0, 0);

  // 2. Upscale cleanly to 1440x720 and refine with razor-sharp Natural Earth vector coastlines & border glow
  const W = GRID_W * RENDER_SCALE;
  const H = GRID_H * RENDER_SCALE;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(scratch, 0, 0, W, H);

  if (!vectors) return;

  ctx.save();
  ctx.scale(RENDER_SCALE, RENDER_SCALE);

  // Subtle cartographic ocean graticule (latitude/longitude lines)
  ctx.strokeStyle = 'rgba(130, 185, 235, 0.06)';
  ctx.lineWidth = 0.28;
  ctx.beginPath();
  for (let lon = -165; lon <= 165; lon += 15) {
    const x = ((lon + 180) / 360) * GRID_W;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GRID_H);
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * GRID_H;
    ctx.moveTo(0, y);
    ctx.lineTo(GRID_W, y);
  }
  ctx.stroke();

  // Coastal shelf glow around the exact smooth Natural Earth land silhouette
  ctx.strokeStyle = 'rgba(72, 162, 224, 0.35)';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke(vectors.land);

  // Check which Natural Earth regions have a single intact owner & no occupation -> draw lush smooth vector fill & inner border glow!
  const regionOwner = new Map<number, string | 'split'>();
  for (const p of state.provinces) {
    const ri = regionIndexByCode.get(p.region);
    if (ri === undefined) continue;
    const prev = regionOwner.get(ri);
    if (p.controller !== p.owner || !p.owner) {
      regionOwner.set(ri, 'split');
    } else if (prev === undefined) {
      regionOwner.set(ri, p.owner);
    } else if (prev !== p.owner) {
      regionOwner.set(ri, 'split');
    }
  }

  // Paint crisp vector tint + inner border glow per intact region so country shapes look razor-sharp
  for (const [ri, owner] of regionOwner) {
    if (owner === 'split') continue;
    const path = vectors.regions.get(ri);
    if (!path) continue;
    const rgb = highlight && owner === highlight ? shadeRgb(colorOf(owner), 0.25) : colorOf(owner);
    const fillAlpha = mode === 'terrain' ? 0.08 : mode === 'diplomacy' ? 0.42 : 0.28;
    ctx.save();
    ctx.clip(path);
    ctx.fillStyle = rgbToCss(rgb, fillAlpha);
    ctx.fill(path);
    // Paradox-style vivid saturated inner border band along the exact vector border
    ctx.strokeStyle = rgbToCss(shadeRgb(rgb, mode === 'terrain' ? 0.15 : -0.18), mode === 'terrain' ? 0.55 : 0.72);
    ctx.lineWidth = 1.65;
    ctx.stroke(path);
    ctx.restore();
  }

  // Crisp smooth vector lakes on top
  ctx.fillStyle = rgbToCss(LAKE, 0.92);
  ctx.fill(vectors.lakes);
  ctx.strokeStyle = 'rgba(130, 215, 255, 0.55)';
  ctx.lineWidth = 0.45;
  ctx.stroke(vectors.lakes);

  ctx.restore();
}

import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import atlasUrl from 'world-atlas/countries-50m.json?url';
import { GRID_H, GRID_W, TILE_COUNT, TILE_DEG, latOfY, lonOfX, neighbors4, neighbors8, tileAt, tilesInRadius, tileX, tileY } from '../../core/grid';
import { fractalNoise } from '../../core/random';
import { BIOME_REGIONS, ICE_REGIONS, biomeIndex, BIOMES, BIOME_ORDER, type BiomeId, type Box } from '../../data/biomes';
import { CITIES } from '../../data/cities';
import { GEO_REGIONS } from '../../data/geoRegions';
import { LAKES, lakeCenter } from '../../data/lakes';
import { TILE_LAKE, TILE_LAND, TILE_OCEAN, type World } from '../types';
import { buildProvinces, type ProvinceLayout } from './provinces';

/** Narrow straits that must stay navigable even if the raster closes them. [lon, lat] polylines. */
const STRAITS: readonly (readonly (readonly [number, number])[])[] = [
  [[-6.2, 35.9], [-5.2, 36.0]], // Gibraltar
  [[26.2, 40.0], [26.7, 40.4], [27.5, 40.7], [29.0, 41.0], [29.1, 41.3]], // Dardanelles & Bosphorus
  [[12.6, 55.6], [12.7, 56.1]], // Øresund
  [[10.8, 55.0], [11.0, 55.6]], // Great Belt
  [[32.3, 31.3], [32.35, 30.5], [32.5, 29.9]], // Suez canal
  [[-79.9, 9.4], [-79.6, 9.0], [-79.5, 8.8]], // Panama canal
  [[43.3, 12.4], [43.5, 12.8]], // Bab-el-Mandeb
  [[56.2, 26.3], [56.5, 26.7]], // Hormuz
  [[36.4, 45.2], [36.6, 45.5]], // Kerch
  [[-5.0, 50.1], [1.5, 51.0]], // English channel (safety)
];

export interface WorldData {
  world: World;
  provinces: ProvinceLayout[];
  cityTiles: Map<string, number>;
}

const SUPERSAMPLE = 4;
const LAKE_CODE = 250;

/** Encodes an index into a colour with redundancy so anti-aliased edge pixels can be rejected. */
const encode = (i: number) => [i & 255, (i * 7 + 13) & 255, (i * 13 + 101) & 255] as const;
function decode(r: number, g: number, b: number, a: number): number {
  if (a < 250) return -1;
  const [, eg, eb] = encode(r);
  return eg === g && eb === b ? r : -1;
}

const inBox = (lon: number, lat: number, [w, s, e, n]: Box) => lon >= w && lon <= e && lat >= s && lat <= n;

async function loadAtlas(): Promise<Topology> {
  const res = await fetch(atlasUrl);
  return (await res.json()) as Topology;
}

function rasterize(topology: Topology): Int16Array {
  const w = GRID_W * SUPERSAMPLE;
  const h = GRID_H * SUPERSAMPLE;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const projection = geoEquirectangular()
    .scale(w / (2 * Math.PI))
    .translate([w / 2, h / 2]);
  const path = geoPath(projection, ctx);
  const regionIndexByName = new Map(GEO_REGIONS.map((r, i) => [r.atlasName, i]));
  const collection = feature(topology, topology.objects.countries as GeometryCollection<{ name: string }>);

  for (const f of collection.features) {
    const index = regionIndexByName.get(f.properties?.name ?? '');
    if (index === undefined) continue;
    const [r, g, b] = encode(index);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    path(f);
    ctx.fill();
  }
  const [lr, lg, lb] = encode(LAKE_CODE);
  ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
  for (const lake of LAKES) {
    ctx.beginPath();
    lake.ring.forEach(([lon, lat], i) => {
      const pt = projection([lon, lat]);
      if (!pt) return;
      if (i === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    });
    ctx.closePath();
    ctx.fill();
  }

  const pixels = ctx.getImageData(0, 0, w, h).data;
  const result = new Int16Array(TILE_COUNT).fill(-1);
  const samples = [
    [2, 2],
    [1, 1],
    [3, 3],
    [1, 3],
    [3, 1],
  ];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      for (const [sx, sy] of samples) {
        const p = ((y * SUPERSAMPLE + sy) * w + (x * SUPERSAMPLE + sx)) * 4;
        const code = decode(pixels[p], pixels[p + 1], pixels[p + 2], pixels[p + 3]);
        if (code >= 0) {
          result[y * GRID_W + x] = code;
          break;
        }
      }
    }
  }
  // Ensure every named lake carves at least its center tile on the raster.
  for (const lake of LAKES) {
    const [lon, lat] = lakeCenter(lake);
    result[tileAt(lon, lat)] = LAKE_CODE;
  }
  return result;
}

function carveStraits(canal: Uint8Array) {
  for (const line of STRAITS) {
    for (let i = 0; i < line.length - 1; i++) {
      const [lon1, lat1] = line[i];
      const [lon2, lat2] = line[i + 1];
      const steps = Math.ceil(Math.max(Math.abs(lon2 - lon1), Math.abs(lat2 - lat1)) / (TILE_DEG / 3)) + 1;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        canal[tileAt(lon1 + (lon2 - lon1) * t, lat1 + (lat2 - lat1) * t)] = 1;
      }
    }
  }
}

/** Water not connected to the world ocean becomes a lake. */
function classifyWater(kind: Uint8Array, canal: Uint8Array) {
  const isWater = (t: number) => kind[t] !== TILE_LAND || canal[t] === 1;
  const reached = new Uint8Array(TILE_COUNT);
  const stack = [tileAt(-150, 0)];
  reached[stack[0]] = 1;
  const nb: number[] = [];
  while (stack.length) {
    const t = stack.pop()!;
    for (const n of neighbors4(t, nb)) {
      if (!reached[n] && isWater(n)) {
        reached[n] = 1;
        stack.push(n);
      }
    }
  }
  for (let t = 0; t < TILE_COUNT; t++) {
    if (kind[t] === TILE_OCEAN && !reached[t]) kind[t] = TILE_LAKE;
  }
}

function pickBiome(lon: number, lat: number, regionCode: string | undefined): BiomeId {
  if (regionCode && ICE_REGIONS.includes(regionCode)) return 'ice';
  if (lat < -60) return 'ice';
  const jitterLon = lon + (fractalNoise(lon / 6, lat / 6, 3) - 0.5) * 3;
  const jitterLat = lat + (fractalNoise(lon / 6, lat / 6, 7) - 0.5) * 3;
  for (const region of BIOME_REGIONS) {
    if (inBox(jitterLon, jitterLat, region.box)) return region.biome;
  }
  const absLat = Math.abs(jitterLat);
  if (absLat >= 66) return 'tundra';
  const westernEurope = lon > -12 && lon < 30 && lat < 60;
  if (jitterLat >= 52 && !westernEurope) return 'taiga';
  if (absLat >= 23) return 'temperate_forest';
  if (absLat >= 10) return 'savanna';
  return 'rainforest';
}

function computeCoastDistance(kind: Uint8Array): Uint8Array {
  const MAX = 20;
  const dist = new Uint8Array(TILE_COUNT).fill(MAX);
  let frontier: number[] = [];
  for (let t = 0; t < TILE_COUNT; t++) {
    if (kind[t] === TILE_LAND) {
      dist[t] = 0;
      frontier.push(t);
    }
  }
  const nb: number[] = [];
  for (let d = 1; d < MAX && frontier.length; d++) {
    const next: number[] = [];
    for (const t of frontier) {
      for (const n of neighbors4(t, nb)) {
        if (dist[n] === MAX) {
          dist[n] = d;
          next.push(n);
        }
      }
    }
    frontier = next;
  }
  return dist;
}

/** Puts every city on a land tile of its own region (claiming a tile for micro states). */
function placeCities(kind: Uint8Array, region: Int16Array): Map<string, number> {
  const regionIndex = new Map(GEO_REGIONS.map((r, i) => [r.code, i]));
  const regionTileCount = new Map<number, number>();
  for (let t = 0; t < TILE_COUNT; t++) if (region[t] >= 0) regionTileCount.set(region[t], (regionTileCount.get(region[t]) ?? 0) + 1);

  const taken = new Set<number>();
  const cityTiles = new Map<string, number>();
  const sorted = [...CITIES].sort((a, b) => b.population - a.population);
  for (const city of sorted) {
    const ri = regionIndex.get(city.region);
    if (ri === undefined) continue;
    const origin = tileAt(city.lon, city.lat);
    let best = -1;
    let bestDist = Infinity;
    const ox = tileX(origin);
    const oy = tileY(origin);
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const y = oy + dy;
        if (y < 0 || y >= GRID_H) continue;
        const t = y * GRID_W + ((ox + dx + GRID_W) % GRID_W);
        if (region[t] !== ri || taken.has(t)) continue;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
    }
    if (best < 0 && !taken.has(origin)) {
      // Region too small to appear on the raster: claim the tile.
      const prev = region[origin];
      if (prev < 0 || (regionTileCount.get(prev) ?? 0) > 6) {
        region[origin] = ri;
        kind[origin] = TILE_LAND;
        best = origin;
      }
    }
    if (best >= 0) {
      taken.add(best);
      cityTiles.set(city.id, best);
    }
  }
  return cityTiles;
}

let cache: Promise<WorldData> | null = null;

/** Generates (once) the raster world: land/water, biomes, regions, provinces. */
export function loadWorld(): Promise<WorldData> {
  cache ??= loadAtlas().then(generate);
  return cache;
}

function generate(topology: Topology): WorldData {
  const raster = rasterize(topology);
  const kind = new Uint8Array(TILE_COUNT);
  const region = new Int16Array(TILE_COUNT).fill(-1);
  const canal = new Uint8Array(TILE_COUNT);
  for (let t = 0; t < TILE_COUNT; t++) {
    const code = raster[t];
    if (code === LAKE_CODE) kind[t] = TILE_LAKE;
    else if (code >= 0) {
      kind[t] = TILE_LAND;
      region[t] = code;
    } else kind[t] = TILE_OCEAN;
  }
  carveStraits(canal);
  classifyWater(kind, canal);
  const cityTiles = placeCities(kind, region);

  const biome = new Uint8Array(TILE_COUNT);
  const oceanIndex = biomeIndex('ocean');
  const lakeIndex = biomeIndex('lake');
  for (let t = 0; t < TILE_COUNT; t++) {
    if (kind[t] === TILE_OCEAN) biome[t] = oceanIndex;
    else if (kind[t] === TILE_LAKE) biome[t] = lakeIndex;
    else biome[t] = biomeIndex(pickBiome(lonOfX(tileX(t)), latOfY(tileY(t)), GEO_REGIONS[region[t]]?.code));
  }

  const world: World = {
    kind,
    biome,
    region,
    canal,
    province: new Int32Array(TILE_COUNT).fill(-1),
    coastDistance: computeCoastDistance(kind),
  };
  const provinces = buildProvinces(world, cityTiles);
  return { world, provinces, cityTiles };
}

/** Ships may sail on water and through canal / strait tiles. */
export const isNavigable = (world: World, tile: number) => world.kind[tile] !== TILE_LAND || world.canal[tile] === 1;

export const isCoastalTile = (world: World, tile: number) => {
  const nb: number[] = [];
  return neighbors8(tile, nb).some((n) => world.kind[n] !== TILE_LAND);
};

/** True when a city has ocean access nearby (includes estuarine ports like London & Hamburg, excludes inland lakes). */
export const hasOceanAccess = (world: World, tile: number) =>
  tilesInRadius(tile, 2).some((n) => world.kind[n] === TILE_OCEAN);

export const habitabilityAt = (world: World, tile: number) => BIOMES[BIOME_ORDER[world.biome[tile]]].habitability;

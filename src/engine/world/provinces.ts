import { GRID_W, TILE_COUNT, deltaX, latOfY, neighbors4, tileX, tileY } from '../../core/grid';
import { BIOMES, BIOME_ORDER } from '../../data/biomes';
import { CITIES } from '../../data/cities';
import { GEO_REGIONS } from '../../data/geoRegions';
import { TILE_LAND, type ProvinceLayout, type World } from '../types';

export type { ProvinceLayout };

const MAX_PROVINCES_PER_COMPONENT = 45;
const TINY_COMPONENT = 3;
const cityById = new Map(CITIES.map((c) => [c.id, c]));

function distanceSq(a: number, b: number): number {
  const lat = latOfY((tileY(a) + tileY(b)) / 2);
  const dx = deltaX(tileX(a), tileX(b)) * Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  const dy = tileY(b) - tileY(a);
  return dx * dx + dy * dy;
}

/** Splits a region's tiles into 4-connected components. */
function components(tiles: number[], world: World, regionIndex: number): number[][] {
  const seen = new Set<number>();
  const result: number[][] = [];
  const nb: number[] = [];
  for (const start of tiles) {
    if (seen.has(start)) continue;
    const comp: number[] = [];
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const t = stack.pop()!;
      comp.push(t);
      for (const n of neighbors4(t, nb)) {
        if (!seen.has(n) && world.region[n] === regionIndex && world.kind[n] === TILE_LAND) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    result.push(comp);
  }
  return result;
}

/** Farthest-point sampling: adds seeds until `count` seeds exist. */
function addSeeds(comp: number[], seeds: number[], count: number) {
  if (seeds.length === 0) seeds.push(comp[Math.floor(comp.length / 2)]);
  const best = comp.map((t) => Math.min(...seeds.map((s) => distanceSq(t, s))));
  while (seeds.length < count) {
    let farIdx = 0;
    for (let i = 1; i < comp.length; i++) if (best[i] > best[farIdx]) farIdx = i;
    if (best[farIdx] <= 1) break;
    const seed = comp[farIdx];
    seeds.push(seed);
    for (let i = 0; i < comp.length; i++) best[i] = Math.min(best[i], distanceSq(comp[i], seed));
  }
}

/** Partitions every region into provinces (Voronoi cells seeded by cities). Writes world.province. */
export function buildProvinces(world: World, cityTiles: Map<string, number>): ProvinceLayout[] {
  const tilesByRegion = new Map<number, number[]>();
  for (let t = 0; t < TILE_COUNT; t++) {
    if (world.kind[t] !== TILE_LAND || world.region[t] < 0) continue;
    const list = tilesByRegion.get(world.region[t]) ?? [];
    list.push(t);
    tilesByRegion.set(world.region[t], list);
  }
  const cityAtTile = new Map<number, string>();
  for (const [id, tile] of cityTiles) cityAtTile.set(tile, id);

  const provinces: ProvinceLayout[] = [];
  const newProvince = (regionIndex: number, center: number): ProvinceLayout => {
    const p: ProvinceLayout = {
      id: provinces.length,
      region: GEO_REGIONS[regionIndex].code,
      tileCount: 0,
      center,
      cityDefId: cityAtTile.get(center) ?? null,
      neighbors: [],
      popWeight: 0,
      gdpWeight: 0,
      coastal: false,
    };
    provinces.push(p);
    return p;
  };

  for (const [regionIndex, tiles] of tilesByRegion) {
    const comps = components(tiles, world, regionIndex).sort((a, b) => b.length - a.length);
    const regionSeeds: { tile: number; province: number }[] = [];
    const tiny: number[] = [];
    comps.forEach((comp, ci) => {
      const compCities = comp.filter((t) => cityAtTile.has(t));
      if (comp.length < TINY_COMPONENT && compCities.length === 0 && ci > 0) {
        tiny.push(...comp);
        return;
      }
      const seeds = [...compCities];
      const target = Math.min(MAX_PROVINCES_PER_COMPONENT, Math.max(seeds.length, 1, Math.round(Math.sqrt(comp.length) / 2.2)));
      addSeeds(comp, seeds, target);
      const compSeeds = seeds.map((tile) => ({ tile, province: newProvince(regionIndex, tile).id }));
      regionSeeds.push(...compSeeds);
      for (const t of comp) {
        let best = compSeeds[0];
        let bestD = Infinity;
        for (const s of compSeeds) {
          const d = distanceSq(t, s.tile);
          if (d < bestD) {
            bestD = d;
            best = s;
          }
        }
        world.province[t] = best.province;
      }
    });
    for (const t of tiny) {
      let best = regionSeeds[0];
      let bestD = Infinity;
      for (const s of regionSeeds) {
        const d = distanceSq(t, s.tile);
        if (d < bestD) {
          bestD = d;
          best = s;
        }
      }
      world.province[t] = best.province;
    }
  }

  // Tile statistics, adjacency, coast and weights
  const adjacency = provinces.map(() => new Set<number>());
  for (let t = 0; t < TILE_COUNT; t++) {
    const pid = world.province[t];
    if (pid < 0) continue;
    const p = provinces[pid];
    p.tileCount++;
    const hab = BIOMES[BIOME_ORDER[world.biome[t]]].habitability;
    p.popWeight += hab * 0.02;
    p.gdpWeight += hab * 0.01;
    const right = tileY(t) * GRID_W + ((tileX(t) + 1) % GRID_W);
    const down = t + GRID_W;
    for (const n of [right, down]) {
      if (n >= TILE_COUNT) continue;
      const q = world.province[n];
      if (q >= 0 && q !== pid) {
        adjacency[pid].add(q);
        adjacency[q].add(pid);
      }
      if (world.kind[n] !== TILE_LAND) p.coastal = true;
    }
    if (t >= GRID_W && world.kind[t - GRID_W] !== TILE_LAND) p.coastal = true;
  }
  for (const p of provinces) {
    p.neighbors = [...adjacency[p.id]];
    const city = p.cityDefId ? cityById.get(p.cityDefId) : undefined;
    if (city) {
      p.popWeight += city.population;
      p.gdpWeight += city.population * 2;
    }
    p.popWeight = Math.max(p.popWeight, 0.001);
    p.gdpWeight = Math.max(p.gdpWeight, 0.001);
  }
  return provinces;
}

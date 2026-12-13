import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import atlasUrl from 'world-atlas/countries-50m.json?url';
import { GRID_H, GRID_W } from '../core/grid';
import { GEO_REGIONS } from '../data/geoRegions';
import { LAKES } from '../data/lakes';

/** Smooth vector shapes in tile space [0..GRID_W] x [0..GRID_H] built once from Natural Earth. */
export interface VectorMap {
  land: Path2D;
  lakes: Path2D;
  /** Exact Natural Earth country polygon per GEO_REGIONS index. */
  regions: Map<number, Path2D>;
}

let cached: VectorMap | null = null;
let pending: Promise<VectorMap> | null = null;

function buildVectorMap(topology: Topology): VectorMap {
  const projection = geoEquirectangular()
    .scale(GRID_W / (2 * Math.PI))
    .translate([GRID_W / 2, GRID_H / 2]);
  const toSvg = geoPath(projection);
  const regionIndexByName = new Map(GEO_REGIONS.map((r, i) => [r.atlasName, i]));
  const collection = feature(topology, topology.objects.countries as GeometryCollection<{ name: string }>);

  const land = new Path2D();
  const regions = new Map<number, Path2D>();
  for (const f of collection.features) {
    const d = toSvg(f);
    if (!d) continue;
    const p = new Path2D(d);
    land.addPath(p);
    const idx = regionIndexByName.get(f.properties?.name ?? '');
    if (idx !== undefined) regions.set(idx, p);
  }

  const lakes = new Path2D();
  for (const lake of LAKES) {
    lake.ring.forEach(([lon, lat], i) => {
      const pt = projection([lon, lat]);
      if (!pt) return;
      if (i === 0) lakes.moveTo(pt[0], pt[1]);
      else lakes.lineTo(pt[0], pt[1]);
    });
    lakes.closePath();
  }

  return { land, lakes, regions };
}

/** Loads the high-res Natural Earth vector paths (cached globally). */
export function ensureVectorMap(onReady?: () => void): VectorMap | null {
  if (cached) return cached;
  if (!pending) {
    pending = fetch(atlasUrl)
      .then((r) => r.json() as Promise<Topology>)
      .then((t) => {
        cached = buildVectorMap(t);
        onReady?.();
        return cached;
      });
  }
  return null;
}

import { GRID_H, GRID_W, TILE_COUNT, tileDistance, tileX, tileY } from '../core/grid';
import type { GameState, World } from '../engine/types';
import { TILE_LAND } from '../engine/types';

export interface BorderPaths {
  nation: Path2D;
  province: Path2D;
}

/** Adds the boundary segment between tile t and its right / bottom neighbour. */
function addSegments(path: Path2D, t: number, differsRight: boolean, differsDown: boolean) {
  const x = tileX(t);
  const y = tileY(t);
  if (differsRight) {
    path.moveTo(x + 1, y);
    path.lineTo(x + 1, y + 1);
  }
  if (differsDown) {
    path.moveTo(x, y + 1);
    path.lineTo(x + 1, y + 1);
  }
}

const rightOf = (t: number) => (tileX(t) === GRID_W - 1 ? t - GRID_W + 1 : t + 1);

export function buildBorderPaths(state: GameState): BorderPaths {
  const nation = new Path2D();
  const province = new Path2D();
  const { world, provinces } = state;
  for (let t = 0; t < TILE_COUNT; t++) {
    const pid = world.province[t];
    if (pid < 0) continue;
    const owner = provinces[pid].owner;
    const r = rightOf(t);
    const d = tileY(t) < GRID_H - 1 ? t + GRID_W : -1;
    const rp = world.province[r];
    const dp = d >= 0 ? world.province[d] : -1;
    const nationRight = rp >= 0 && provinces[rp].owner !== owner;
    const nationDown = dp >= 0 && provinces[dp].owner !== owner;
    addSegments(nation, t, nationRight, nationDown);
    addSegments(province, t, rp >= 0 && rp !== pid && !nationRight, dp >= 0 && dp !== pid && !nationDown);
  }
  return { nation, province };
}

const coastCache = new WeakMap<World, Path2D>();
export function coastPath(world: World): Path2D {
  const cached = coastCache.get(world);
  if (cached) return cached;
  const path = new Path2D();
  for (let t = 0; t < TILE_COUNT; t++) {
    const land = world.kind[t] === TILE_LAND;
    const r = rightOf(t);
    const d = tileY(t) < GRID_H - 1 ? t + GRID_W : -1;
    addSegments(path, t, (world.kind[r] === TILE_LAND) !== land, d >= 0 && (world.kind[d] === TILE_LAND) !== land);
  }
  coastCache.set(world, path);
  return path;
}

/** Outline of a single province (for selection highlight). */
export function provinceOutline(world: World, pid: number): Path2D {
  const path = new Path2D();
  const inside = (t: number) => world.province[t] === pid;
  for (let t = 0; t < TILE_COUNT; t++) {
    const a = inside(t);
    const d = tileY(t) < GRID_H - 1 ? t + GRID_W : -1;
    addSegments(path, t, a !== inside(rightOf(t)), d >= 0 && a !== inside(d));
  }
  return path;
}

export interface NationLabel {
  tag: string;
  x: number;
  y: number;
  /** World units (tiles). */
  size: number;
}

/** Label anchor per nation: centred on the mainland around the capital so colonies don't pull labels off-map. */
export function computeLabels(state: GameState): NationLabel[] {
  const { world, provinces } = state;
  const mainProvinces = new Map<string, Set<number>>();
  for (const n of Object.values(state.nations)) {
    if (!n.alive || n.capitalCity === null) continue;
    const cap = state.cities[n.capitalCity];
    const capProv = provinces[cap.province];
    if (!capProv || capProv.owner !== n.tag) continue;
    const keep = new Set<number>([capProv.id]);
    const queue = [capProv.id];
    while (queue.length) {
      const id = queue.pop()!;
      for (const nb of provinces[id].neighbors) {
        if (!keep.has(nb) && provinces[nb].owner === n.tag) {
          keep.add(nb);
          queue.push(nb);
        }
      }
    }
    for (const p of provinces) {
      if (p.owner === n.tag && p.region === capProv.region && tileDistance(p.center, cap.tile) <= 25) keep.add(p.id);
    }
    mainProvinces.set(n.tag, keep);
  }

  const acc = new Map<string, { sin: number; cos: number; y: number; n: number }>();
  for (let t = 0; t < TILE_COUNT; t++) {
    const pid = world.province[t];
    const owner = pid >= 0 ? provinces[pid].owner : null;
    if (!owner) continue;
    const keep = mainProvinces.get(owner);
    if (keep && !keep.has(pid)) continue;
    const a = acc.get(owner) ?? { sin: 0, cos: 0, y: 0, n: 0 };
    const angle = ((tileX(t) + 0.5) / GRID_W) * Math.PI * 2;
    a.sin += Math.sin(angle);
    a.cos += Math.cos(angle);
    a.y += tileY(t) + 0.5;
    a.n++;
    acc.set(owner, a);
  }
  const labels: NationLabel[] = [];
  for (const [tag, a] of acc) {
    let angle = Math.atan2(a.sin, a.cos);
    if (angle < 0) angle += Math.PI * 2;
    labels.push({ tag, x: (angle / (Math.PI * 2)) * GRID_W, y: a.y / a.n, size: Math.min(16, Math.max(0.8, Math.sqrt(a.n) * 0.32)) });
  }
  return labels;
}

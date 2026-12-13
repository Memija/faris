import { GRID_H, GRID_W, TILE_COUNT, tileDistance, tileX, tileY } from '../core/grid';
import type { GameState, World } from '../engine/types';
import { TILE_LAND } from '../engine/types';

export interface BorderPaths {
  nation: Path2D;
  province: Path2D;
}

type Pt = readonly [number, number];

/** Chains unordered unit-grid segments into polylines and applies Chaikin smoothing so borders look organic, not blocky. */
function buildSmoothedPath(segments: [Pt, Pt][]): Path2D {
  const adj = new Map<string, Pt[]>();
  const key = (p: Pt) => `${p[0]},${p[1]}`;
  const add = (a: Pt, b: Pt) => {
    const k = key(a);
    const list = adj.get(k);
    if (list) list.push(b);
    else adj.set(k, [b]);
  };
  for (const [a, b] of segments) {
    add(a, b);
    add(b, a);
  }

  const used = new Set<string>();
  const edgeKey = (a: Pt, b: Pt) => {
    const ka = key(a);
    const kb = key(b);
    return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
  };

  const chains: { pts: Pt[]; closed: boolean }[] = [];
  for (const [a, b] of segments) {
    if (used.has(edgeKey(a, b))) continue;
    used.add(edgeKey(a, b));
    const pts: Pt[] = [a, b];
    // Extend forward
    for (;;) {
      const cur = pts[pts.length - 1];
      const nbs = adj.get(key(cur));
      if (!nbs || nbs.length > 2) break; // stop at junctions so corners stay anchored
      const next = nbs.find((n) => !used.has(edgeKey(cur, n)));
      if (!next) break;
      used.add(edgeKey(cur, next));
      pts.push(next);
      if (next[0] === pts[0][0] && next[1] === pts[0][1]) break;
    }
    // Extend backward
    if (!(pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1])) {
      for (;;) {
        const cur = pts[0];
        const nbs = adj.get(key(cur));
        if (!nbs || nbs.length > 2) break;
        const prev = nbs.find((n) => !used.has(edgeKey(cur, n)));
        if (!prev) break;
        used.add(edgeKey(cur, prev));
        pts.unshift(prev);
        if (prev[0] === pts[pts.length - 1][0] && prev[1] === pts[pts.length - 1][1]) break;
      }
    }
    const closed = pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
    chains.push({ pts, closed });
  }

  const path = new Path2D();
  for (const { pts, closed } of chains) {
    if (pts.length <= 2) {
      path.moveTo(pts[0][0], pts[0][1]);
      path.lineTo(pts[1][0], pts[1][1]);
      continue;
    }
    // One round of Chaikin corner-cutting rounds 90° staircases into crisp smooth cartographic borders.
    const smooth: Pt[] = [];
    if (!closed) smooth.push(pts[0]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      smooth.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25]);
      smooth.push([x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]);
    }
    if (!closed) smooth.push(pts[pts.length - 1]);
    path.moveTo(smooth[0][0], smooth[0][1]);
    for (let i = 1; i < smooth.length; i++) path.lineTo(smooth[i][0], smooth[i][1]);
    if (closed) path.closePath();
  }
  return path;
}

const rightOf = (t: number) => (tileX(t) === GRID_W - 1 ? t - GRID_W + 1 : t + 1);

export function buildBorderPaths(state: GameState): BorderPaths {
  const nationSegs: [Pt, Pt][] = [];
  const provSegs: [Pt, Pt][] = [];
  const { world, provinces } = state;
  for (let t = 0; t < TILE_COUNT; t++) {
    const pid = world.province[t];
    if (pid < 0) continue;
    const x = tileX(t);
    const y = tileY(t);
    const owner = provinces[pid].owner;
    const r = rightOf(t);
    const d = y < GRID_H - 1 ? t + GRID_W : -1;
    const rp = world.province[r];
    const dp = d >= 0 ? world.province[d] : -1;
    if (rp >= 0 && rp !== pid && x < GRID_W - 1) {
      const seg: [Pt, Pt] = [[x + 1, y], [x + 1, y + 1]];
      if (provinces[rp].owner !== owner) nationSegs.push(seg);
      else provSegs.push(seg);
    }
    if (dp >= 0 && dp !== pid) {
      const seg: [Pt, Pt] = [[x, y + 1], [x + 1, y + 1]];
      if (provinces[dp].owner !== owner) nationSegs.push(seg);
      else provSegs.push(seg);
    }
  }
  return { nation: buildSmoothedPath(nationSegs), province: buildSmoothedPath(provSegs) };
}

const coastCache = new WeakMap<World, Path2D>();
export function coastPath(world: World): Path2D {
  const cached = coastCache.get(world);
  if (cached) return cached;
  const segs: [Pt, Pt][] = [];
  for (let t = 0; t < TILE_COUNT; t++) {
    const land = world.kind[t] === TILE_LAND;
    const x = tileX(t);
    const y = tileY(t);
    const r = rightOf(t);
    const d = y < GRID_H - 1 ? t + GRID_W : -1;
    if ((world.kind[r] === TILE_LAND) !== land && x < GRID_W - 1) segs.push([[x + 1, y], [x + 1, y + 1]]);
    if (d >= 0 && (world.kind[d] === TILE_LAND) !== land) segs.push([[x, y + 1], [x + 1, y + 1]]);
  }
  const path = buildSmoothedPath(segs);
  coastCache.set(world, path);
  return path;
}

/** Outline of a single province (for selection highlight). */
export function provinceOutline(world: World, pid: number): Path2D {
  const segs: [Pt, Pt][] = [];
  const inside = (t: number) => world.province[t] === pid;
  for (let t = 0; t < TILE_COUNT; t++) {
    const a = inside(t);
    const x = tileX(t);
    const y = tileY(t);
    const d = y < GRID_H - 1 ? t + GRID_W : -1;
    if (a !== inside(rightOf(t)) && x < GRID_W - 1) segs.push([[x + 1, y], [x + 1, y + 1]]);
    if (d >= 0 && a !== inside(d)) segs.push([[x, y + 1], [x + 1, y + 1]]);
  }
  return buildSmoothedPath(segs);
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

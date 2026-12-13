/**
 * The world is an equirectangular raster. A tile is addressed by a single integer index.
 * x wraps around horizontally (the date line), y does not.
 */
export const TILE_DEG = 0.5;
export const GRID_W = 360 / TILE_DEG;
export const GRID_H = 180 / TILE_DEG;
export const TILE_COUNT = GRID_W * GRID_H;
/** Approximate kilometres per tile at the equator. */
export const KM_PER_TILE = 111.32 * TILE_DEG;

export const wrapX = (x: number) => ((x % GRID_W) + GRID_W) % GRID_W;
export const tileIndex = (x: number, y: number) => y * GRID_W + wrapX(x);
export const tileX = (tile: number) => tile % GRID_W;
export const tileY = (tile: number) => Math.floor(tile / GRID_W);
export const inBoundsY = (y: number) => y >= 0 && y < GRID_H;

export const lonOfX = (x: number) => -180 + (x + 0.5) * TILE_DEG;
export const latOfY = (y: number) => 90 - (y + 0.5) * TILE_DEG;
export const tileLat = (tile: number) => latOfY(tileY(tile));
export const tileLon = (tile: number) => lonOfX(tileX(tile));

export function tileAt(lon: number, lat: number): number {
  const x = Math.floor((lon + 180) / TILE_DEG);
  const y = Math.min(GRID_H - 1, Math.max(0, Math.floor((90 - lat) / TILE_DEG)));
  return tileIndex(x, y);
}

const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

function collectNeighbors(tile: number, offsets: readonly (readonly [number, number])[], out: number[]) {
  out.length = 0;
  const x = tileX(tile);
  const y = tileY(tile);
  for (const [dx, dy] of offsets) {
    const ny = y + dy;
    if (inBoundsY(ny)) out.push(tileIndex(x + dx, ny));
  }
  return out;
}

/** Fills `out` (re-used to avoid allocations) with the 4-connected neighbours. */
export const neighbors4 = (tile: number, out: number[] = []) => collectNeighbors(tile, N4, out);
/** Fills `out` with the 8-connected neighbours. */
export const neighbors8 = (tile: number, out: number[] = []) => collectNeighbors(tile, N8, out);

/** Shortest horizontal delta taking wrap-around into account. */
export function deltaX(fromX: number, toX: number): number {
  let d = toX - fromX;
  if (d > GRID_W / 2) d -= GRID_W;
  if (d < -GRID_W / 2) d += GRID_W;
  return d;
}

/** Distance in tiles between two tiles (octile, wrap aware, latitude corrected). */
export function tileDistance(a: number, b: number): number {
  const lat = (tileLat(a) + tileLat(b)) / 2;
  const dx = Math.abs(deltaX(tileX(a), tileX(b))) * Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dy = Math.abs(tileY(b) - tileY(a));
  return Math.max(dx, dy) + 0.41 * Math.min(dx, dy);
}

/** All tiles within `radius` tiles of `center`. */
export function tilesInRadius(center: number, radius: number): number[] {
  const out: number[] = [];
  const cx = tileX(center);
  const cy = tileY(center);
  const r = Math.ceil(radius);
  for (let dy = -r; dy <= r; dy++) {
    const y = cy + dy;
    if (!inBoundsY(y)) continue;
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= radius * radius) out.push(tileIndex(cx + dx, y));
    }
  }
  return out;
}

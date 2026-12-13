/** Seeded pseudo random generator (mulberry32). State lives in a plain object so it can be saved. */
export interface Rng {
  state: number;
}

export const createRng = (seed: number): Rng => ({ state: seed >>> 0 });

export function rand(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randRange = (rng: Rng, min: number, max: number) => min + rand(rng) * (max - min);
export const randInt = (rng: Rng, min: number, maxInclusive: number) =>
  Math.floor(randRange(rng, min, maxInclusive + 1));
export const chance = (rng: Rng, probability: number) => rand(rng) < probability;
export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rand(rng) * items.length)];
}

/** Deterministic hash of integers to [0, 1). Used for stateless visual variety. */
export function hash01(a: number, b = 0, c = 0): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Smooth 2D value noise in [0, 1). */
export function valueNoise(x: number, y: number, seed = 0): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash01(x0, y0, seed);
  const n10 = hash01(x0 + 1, y0, seed);
  const n01 = hash01(x0, y0 + 1, seed);
  const n11 = hash01(x0 + 1, y0 + 1, seed);
  const top = n00 + (n10 - n00) * sx;
  const bottom = n01 + (n11 - n01) * sx;
  return top + (bottom - top) * sy;
}

/** Fractal noise (3 octaves) in roughly [0, 1). */
export function fractalNoise(x: number, y: number, seed = 0): number {
  return (
    valueNoise(x, y, seed) * 0.57 +
    valueNoise(x * 2.1, y * 2.1, seed + 17) * 0.29 +
    valueNoise(x * 4.3, y * 4.3, seed + 31) * 0.14
  );
}

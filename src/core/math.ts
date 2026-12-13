export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

export type Rgb = readonly [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbToCss = ([r, g, b]: Rgb, alpha = 1) => `rgba(${r | 0},${g | 0},${b | 0},${alpha})`;

export const rgbToHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;

/** Deterministic hex colour from a string (fallback nation colours). */
export function colorFromString(text: string): string {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return rgbToHex([60 + (h & 127), 60 + ((h >> 7) & 127), 60 + ((h >> 14) & 127)]);
}

export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Lighten (amount > 0) or darken (amount < 0) a colour. */
export const shadeRgb = (c: Rgb, amount: number): Rgb =>
  amount >= 0 ? mixRgb(c, [255, 255, 255], amount) : mixRgb(c, [0, 0, 0], -amount);

export const shadeHex = (hex: string, amount: number) => rgbToCss(shadeRgb(hexToRgb(hex), amount));

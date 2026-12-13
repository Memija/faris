import { GRID_H, GRID_W, tileIndex, tileX, tileY } from '../core/grid';

/** x / y are world tile coordinates at the screen centre, scale is pixels per tile. */
export interface Camera {
  x: number;
  y: number;
  scale: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export const MIN_SCALE = 1.6;
export const MAX_SCALE = 90;

/** Picks the world copy of `wx` closest to the camera (the map wraps horizontally). */
export function nearestCopyX(wx: number, camX: number): number {
  let x = wx;
  while (x - camX > GRID_W / 2) x -= GRID_W;
  while (camX - x > GRID_W / 2) x += GRID_W;
  return x;
}

export const worldToScreen = (cam: Camera, vp: Viewport, wx: number, wy: number) => ({
  x: (nearestCopyX(wx, cam.x) - cam.x) * cam.scale + vp.width / 2,
  y: (wy - cam.y) * cam.scale + vp.height / 2,
});

export const screenToWorld = (cam: Camera, vp: Viewport, sx: number, sy: number) => ({
  x: (sx - vp.width / 2) / cam.scale + cam.x,
  y: (sy - vp.height / 2) / cam.scale + cam.y,
});

export function tileFromScreen(cam: Camera, vp: Viewport, sx: number, sy: number): number | null {
  const w = screenToWorld(cam, vp, sx, sy);
  const y = Math.floor(w.y);
  if (y < 0 || y >= GRID_H) return null;
  return tileIndex(Math.floor(w.x), y);
}

/** Centre of a tile in world coordinates. */
export const tileCenter = (tile: number) => ({ x: tileX(tile) + 0.5, y: tileY(tile) + 0.5 });

export function clampCamera(cam: Camera, vp: Viewport) {
  cam.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, vp.width / GRID_W, cam.scale));
  const halfH = vp.height / 2 / cam.scale;
  cam.y = GRID_H < halfH * 2 ? GRID_H / 2 : Math.min(GRID_H - halfH, Math.max(halfH, cam.y));
  cam.x = ((cam.x % GRID_W) + GRID_W) % GRID_W;
}

export function zoomAt(cam: Camera, vp: Viewport, sx: number, sy: number, factor: number) {
  const before = screenToWorld(cam, vp, sx, sy);
  cam.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, cam.scale * factor));
  const after = screenToWorld(cam, vp, sx, sy);
  cam.x += before.x - after.x;
  cam.y += before.y - after.y;
  clampCamera(cam, vp);
}

/** Visible world-x range (unwrapped). */
export const visibleRange = (cam: Camera, vp: Viewport) => ({
  minX: cam.x - vp.width / 2 / cam.scale,
  maxX: cam.x + vp.width / 2 / cam.scale,
  minY: Math.max(0, cam.y - vp.height / 2 / cam.scale),
  maxY: Math.min(GRID_H, cam.y + vp.height / 2 / cam.scale),
});

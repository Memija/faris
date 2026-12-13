import { GRID_H, GRID_W, deltaX, tileLat, tileX, tileY } from '../core/grid';
import { hexToRgb, rgbToCss, shadeHex } from '../core/math';
import { BUILDINGS, type BuildingId } from '../data/buildings';
import { TRANSPORT_ICON, UNITS } from '../data/units';
import { isEmbarked } from '../engine/systems/movement';
import { monthOf } from '../engine/systems/seasons';
import type { City, GameState, Unit } from '../engine/types';
import { buildBorderPaths, coastPath, computeLabels, provinceOutline, type BorderPaths, type NationLabel } from './borders';
import { nearestCopyX, tileCenter, visibleRange, worldToScreen, type Camera, type Viewport } from './camera';
import { LifeLayer } from './life';
import { paintTerrain, type MapMode } from './terrain';

export interface RenderUi {
  mapMode: MapMode;
  selectedUnits: ReadonlySet<number>;
  selectedProvince: number | null;
  highlightNation: string | null;
  hoverTile: number | null;
  targeting: { tile: number; range: number; nuclear: boolean } | null;
  box: { x0: number; y0: number; x1: number; y1: number } | null;
}

const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
const UNIT_PRIORITY = ['carrier', 'battleship', 'tank', 'bomber', 'fighter', 'missile_launcher', 'artillery', 'destroyer', 'submarine', 'infantry', 'swat', 'police'];

/** Interpolated world position of a unit (smooth movement between tiles). */
export function unitPosition(unit: Unit) {
  const c = tileCenter(unit.tile);
  if (!unit.path.length || unit.progress <= 0) return c;
  const n = unit.path[0];
  return { x: c.x + deltaX(tileX(unit.tile), tileX(n)) * unit.progress, y: c.y + (tileY(n) - tileY(unit.tile)) * unit.progress };
}

export class MapRenderer {
  private terrain = document.createElement('canvas');
  private terrainKey = '';
  private borders: BorderPaths | null = null;
  private bordersVersion = -1;
  private labels: NationLabel[] = [];
  private labelsVersion = -1;
  private outline: { pid: number; path: Path2D } | null = null;
  private life = new LifeLayer();

  render(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, ui: RenderUi, dpr: number, time: number, dt: number) {
    this.refreshCaches(state, ui);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#10243d';
    ctx.fillRect(0, 0, vp.width, vp.height);

    this.forEachCopy(ctx, cam, vp, dpr, () => {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.terrain, 0, 0, GRID_W, GRID_H);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(10,20,30,0.55)';
      ctx.lineWidth = Math.max(0.6, 1.1 / cam.scale);
      ctx.stroke(coastPath(state.world));
      if (cam.scale >= 5 && this.borders) {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 0.8 / cam.scale;
        ctx.stroke(this.borders.province);
      }
      if (this.borders) {
        ctx.strokeStyle = 'rgba(15,15,20,0.85)';
        ctx.lineWidth = Math.max(1.4, 1.6 + cam.scale * 0.04) / cam.scale;
        ctx.stroke(this.borders.nation);
      }
      if (this.outline) {
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2.5 / cam.scale;
        ctx.stroke(this.outline.path);
      }
      if (ui.hoverTile !== null && cam.scale >= 6) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.5 / cam.scale;
        ctx.strokeRect(tileX(ui.hoverTile), tileY(ui.hoverTile), 1, 1);
      }
    });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (cam.scale < 9) this.drawLabels(ctx, state, cam, vp);
    const visibleCities = this.drawCities(ctx, state, cam, vp);
    this.life.draw(ctx, state, cam, vp, visibleCities, dt, time);
    this.drawPaths(ctx, state, cam, vp, ui);
    this.drawUnits(ctx, state, cam, vp, ui);
    this.drawEffects(ctx, state, cam, vp, time);
    this.drawOverlays(ctx, cam, vp, ui);
  }

  private refreshCaches(state: GameState, ui: RenderUi) {
    const month = monthOf(state);
    const key = `${state.territoryVersion}|${month}|${ui.mapMode}|${ui.highlightNation}|${state.player}|${state.fallout.size}|${state.wars.size}`;
    if (key !== this.terrainKey) {
      paintTerrain(this.terrain, state, ui.mapMode, ui.highlightNation, month);
      this.terrainKey = key;
    }
    if (this.bordersVersion !== state.territoryVersion) {
      this.borders = buildBorderPaths(state);
      this.bordersVersion = state.territoryVersion;
    }
    if (this.labelsVersion !== state.territoryVersion) {
      this.labels = computeLabels(state);
      this.labelsVersion = state.territoryVersion;
    }
    if (ui.selectedProvince === null) this.outline = null;
    else if (this.outline?.pid !== ui.selectedProvince) this.outline = { pid: ui.selectedProvince, path: provinceOutline(state.world, ui.selectedProvince) };
  }

  /** Runs `draw` once per visible horizontal copy of the world with a tile-space transform. */
  private forEachCopy(ctx: CanvasRenderingContext2D, cam: Camera, vp: Viewport, dpr: number, draw: () => void) {
    const r = visibleRange(cam, vp);
    for (let k = Math.floor(r.minX / GRID_W); k <= Math.floor(r.maxX / GRID_W); k++) {
      const s = cam.scale * dpr;
      ctx.setTransform(s, 0, 0, s, ((k * GRID_W - cam.x) * cam.scale + vp.width / 2) * dpr, (-cam.y * cam.scale + vp.height / 2) * dpr);
      draw();
    }
  }

  private drawLabels(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const label of this.labels) {
      const px = label.size * cam.scale * 0.55;
      if (px < 9) continue;
      const nation = state.nations[label.tag];
      if (!nation?.alive) continue;
      const s = worldToScreen(cam, vp, label.x, label.y);
      if (s.x < -200 || s.x > vp.width + 200 || s.y < -50 || s.y > vp.height + 50) continue;
      const size = Math.min(48, px);
      ctx.font = `700 ${size}px "Segoe UI", system-ui, sans-serif`;
      ctx.lineWidth = Math.max(2, size / 7);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      const text = nation.name.toUpperCase();
      ctx.strokeText(text, s.x, s.y);
      ctx.fillText(text, s.x, s.y);
    }
  }

  private drawCities(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport): City[] {
    const visible: City[] = [];
    if (cam.scale < 2.4) return visible;
    const pendingLabels: { text: string; x: number; y: number; size: number; isCapital: boolean; tier: number; color: string }[] = [];
    for (const city of state.cities) {
      const c = tileCenter(city.tile);
      const s = worldToScreen(cam, vp, c.x, c.y);
      if (s.x < -60 || s.x > vp.width + 60 || s.y < -60 || s.y > vp.height + 60) continue;
      visible.push(city);
      const controller = state.provinces[city.province].controller;
      const nation = controller ? state.nations[controller] : undefined;
      const isCapital = nation?.capitalCity === city.id;
      if (cam.scale >= 18) this.drawCityBuildings(ctx, city, s.x, s.y, cam.scale);
      else {
        const r = (1.4 + city.tier * 0.55) * Math.min(2.2, Math.max(0.7, cam.scale / 6));
        ctx.fillStyle = nation ? shadeHex(nation.color, -0.35) : '#444';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (isCapital) this.star(ctx, s.x, s.y, r * 1.5);
        else ctx.rect(s.x - r, s.y - r, r * 2, r * 2);
        ctx.fill();
        ctx.stroke();
      }
      const showName = cam.scale >= 10 || (cam.scale >= 6 && city.tier >= 3) || (cam.scale >= 4 && city.tier >= 4) || (isCapital && cam.scale >= 3.5);
      if (!showName) continue;
      const size = Math.min(15, 9 + city.tier * 0.8 + cam.scale * 0.05);
      const offset = cam.scale >= 18 ? cam.scale * (0.45 + city.tier * 0.07) : 7 + city.tier;
      pendingLabels.push({
        text: `${city.name}${city.queue.length && controller === state.player ? ' ⚙' : ''}`,
        x: s.x,
        y: s.y + offset,
        size,
        isCapital,
        tier: city.tier,
        color: city.crime > 55 ? '#ff9b8a' : '#fff',
      });
    }
    // Draw most important city labels first and skip ones that would overlap.
    pendingLabels.sort((a, b) => Number(b.isCapital) - Number(a.isCapital) || b.tier - a.tier);
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    for (const l of pendingLabels) {
      ctx.font = `${l.isCapital ? 700 : 600} ${l.size}px "Segoe UI", system-ui, sans-serif`;
      const halfW = ctx.measureText(l.text).width / 2 + 4;
      const rect = { x0: l.x - halfW, y0: l.y, x1: l.x + halfW, y1: l.y + l.size + 2 };
      if (cam.scale < 22 && placed.some((r) => rect.x0 < r.x1 && rect.x1 > r.x0 && rect.y0 < r.y1 && rect.y1 > r.y0)) continue;
      placed.push(rect);
      ctx.fillStyle = l.color;
      ctx.strokeText(l.text, l.x, l.y);
      ctx.fillText(l.text, l.x, l.y);
    }
    return visible;
  }

  /** Close-up: the city as a cluster of buildings. Higher tiers draw bigger buildings. */
  private drawCityBuildings(ctx: CanvasRenderingContext2D, city: City, x: number, y: number, scale: number) {
    const tierScale = 0.55 + city.tier * 0.18;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${scale * 0.22 * tierScale}px ${EMOJI_FONT}`;
    ctx.fillText(city.tier >= 4 ? '🏙️' : city.tier >= 2 ? '🏢' : '🏘️', x, y);
    const entries = (Object.entries(city.buildings) as [BuildingId, number][]).filter(([, level]) => level > 0);
    const radius = scale * (0.18 + city.tier * 0.05);
    entries.forEach(([id, level], i) => {
      const angle = (i / entries.length) * Math.PI * 2 - Math.PI / 2;
      const bx = x + Math.cos(angle) * radius;
      const by = y + Math.sin(angle) * radius * 0.8;
      ctx.font = `${scale * (0.09 + city.tier * 0.022) * (1 + level * 0.05)}px ${EMOJI_FONT}`;
      ctx.fillText(BUILDINGS[id].icon, bx, by);
    });
  }

  private star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  private drawPaths(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, ui: RenderUi) {
    if (ui.selectedUnits.size === 0) return;
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,230,120,0.9)';
    for (const unit of state.units) {
      if (!ui.selectedUnits.has(unit.id) || unit.path.length === 0) continue;
      const start = unitPosition(unit);
      let prev = start.x;
      ctx.beginPath();
      const s0 = worldToScreen(cam, vp, start.x, start.y);
      ctx.moveTo(s0.x, s0.y);
      const step = Math.max(1, Math.floor(unit.path.length / 200));
      for (let i = 0; i < unit.path.length; i += step) {
        const c = tileCenter(unit.path[i]);
        const x = nearestCopyX(c.x, prev);
        prev = x;
        ctx.lineTo(s0.x + (x - start.x) * cam.scale, (c.y - cam.y) * cam.scale + vp.height / 2);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  private drawUnits(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, ui: RenderUi) {
    const groups = new Map<string, Unit[]>();
    for (const u of state.units) {
      const key = `${u.owner}|${u.tile}|${u.path[0] ?? -1}`;
      const list = groups.get(key);
      if (list) list.push(u);
      else groups.set(key, [u]);
    }
    const w = Math.max(12, Math.min(32, cam.scale * 0.92));
    const h = w * 0.72;
    for (const units of groups.values()) {
      const lead = [...units].sort((a, b) => UNIT_PRIORITY.indexOf(a.type) - UNIT_PRIORITY.indexOf(b.type))[0];
      const pos = unitPosition(lead);
      const domain = UNITS[lead.type].domain;
      const s = worldToScreen(cam, vp, pos.x, pos.y - (domain === 'air' ? 0.35 : 0));
      if (s.x < -w || s.x > vp.width + w || s.y < -h || s.y > vp.height + h) continue;
      const nation = state.nations[lead.owner];
      const color = nation?.color ?? '#888';
      const selected = units.some((u) => ui.selectedUnits.has(u.id));
      if (cam.scale < 4.2) {
        ctx.fillStyle = selected ? '#ffe066' : color;
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.lineWidth = 0.8;
        ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
        ctx.strokeRect(s.x - 2, s.y - 2, 4, 4);
        continue;
      }
      const x = s.x - w / 2;
      const y = s.y - h / 2;
      ctx.fillStyle = rgbToCss(hexToRgb(color), 0.95);
      ctx.strokeStyle = selected ? '#ffe066' : lead.owner === state.player ? '#ffffff' : 'rgba(0,0,0,0.8)';
      ctx.lineWidth = selected ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.font = `${h * 0.72}px ${EMOJI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isEmbarked(state, lead) ? TRANSPORT_ICON : UNITS[lead.type].icon, s.x, s.y + 1);
      const hp = units.reduce((a, u) => a + u.hp, 0) / units.length;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x, y + h + 1, w, 3);
      ctx.fillStyle = hp > 60 ? '#5bd75b' : hp > 30 ? '#f0c94a' : '#e5533d';
      ctx.fillRect(x, y + h + 1, (w * hp) / 100, 3);
      if (units.length > 1) {
        ctx.font = `700 ${Math.max(9, h * 0.45)}px "Segoe UI", sans-serif`;
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(x + w, y, Math.max(6, h * 0.32), 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.fillText(String(units.length), x + w, y + 0.5);
      }
    }
  }

  private drawEffects(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, time: number) {
    for (const p of state.projectiles) {
      const a = tileCenter(p.from);
      const b = tileCenter(p.to);
      const bx = a.x + deltaX(tileX(p.from), tileX(p.to));
      const t = p.progress;
      const dist = Math.hypot(bx - a.x, b.y - a.y);
      const x = a.x + (bx - a.x) * t;
      const y = a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * dist * 0.18;
      const s = worldToScreen(cam, vp, x, y);
      ctx.font = `${p.nuclear ? 22 : 16}px ${EMOJI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = p.nuclear ? 'rgba(255,240,120,0.9)' : 'rgba(255,200,120,0.9)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3 + Math.sin(time * 20) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(p.nuclear ? '☢️' : '🚀', s.x, s.y - 12);
    }
    for (const e of state.explosions) {
      const age = state.day - e.startDay;
      const c = tileCenter(e.tile);
      const s = worldToScreen(cam, vp, c.x, c.y);
      const r = (e.nuclear ? e.radius * 1.6 : 0.8) * cam.scale * Math.min(1, 0.3 + age / 3);
      const alpha = Math.max(0, 1 - age / (e.nuclear ? 25 : 4));
      if (alpha <= 0) continue;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, Math.max(4, r));
      g.addColorStop(0, `rgba(255,255,220,${alpha})`);
      g.addColorStop(0.4, `rgba(255,150,40,${alpha * 0.8})`);
      g.addColorStop(1, 'rgba(120,30,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(4, r), 0, Math.PI * 2);
      ctx.fill();
      if (e.nuclear && age < 12) {
        ctx.font = `${Math.max(20, cam.scale * 1.4)}px ${EMOJI_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('🍄', s.x, s.y - Math.max(12, cam.scale * 0.6));
      } else if (!e.nuclear && age < 2) {
        ctx.font = `${Math.max(16, cam.scale * 0.6)}px ${EMOJI_FONT}`;
        ctx.fillText('💥', s.x, s.y);
      }
    }
  }

  private drawOverlays(ctx: CanvasRenderingContext2D, cam: Camera, vp: Viewport, ui: RenderUi) {
    if (ui.targeting) {
      const c = tileCenter(ui.targeting.tile);
      const s = worldToScreen(cam, vp, c.x, c.y);
      if (Number.isFinite(ui.targeting.range)) {
        const lat = tileLat(ui.targeting.tile);
        const ry = ui.targeting.range * cam.scale;
        const rx = ry / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
        ctx.strokeStyle = ui.targeting.nuclear ? 'rgba(255,230,60,0.9)' : 'rgba(255,120,80,0.9)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (ui.box) {
      const { x0, y0, x1, y1 } = ui.box;
      ctx.strokeStyle = '#ffe066';
      ctx.fillStyle = 'rgba(255,224,102,0.12)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    }
  }
}

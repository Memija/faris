import { GRID_H, GRID_W, deltaX, tileAt, tileDistance, tileLat, tileX, tileY } from '../core/grid';
import { shadeHex } from '../core/math';
import type { BuildingId } from '../data/buildings';
import { DISASTERS } from '../data/disasters';
import { LAKES, lakeCenter } from '../data/lakes';
import { UNITS } from '../data/units';
import { isEmbarked } from '../engine/systems/movement';
import { monthOf } from '../engine/systems/seasons';
import type { City, GameState, Unit } from '../engine/types';
import { buildBorderPaths, coastPath, computeLabels, provinceOutline, type BorderPaths, type NationLabel } from './borders';
import { nearestCopyX, tileCenter, visibleRange, worldToScreen, type Camera, type Viewport } from './camera';
import { LifeLayer } from './life';
import { drawBuilding3D, drawCityCore3D, drawUnit3D } from './models3d';
import { paintTerrain, type MapMode } from './terrain';
import { ensureVectorMap, type VectorMap } from './vectorMap';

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
  private vectors: VectorMap | null = null;

  render(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, ui: RenderUi, dpr: number, time: number, dt: number) {
    this.vectors = ensureVectorMap(() => {
      this.terrainKey = '';
    });
    this.refreshCaches(state, ui);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b1d36';
    ctx.fillRect(0, 0, vp.width, vp.height);

    this.forEachCopy(ctx, cam, vp, dpr, () => {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.terrain, 0, 0, GRID_W, GRID_H);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      // Razor-sharp Natural Earth vector coastlines & lakes (consistent crisp screen-pixel thickness at all zoom levels)
      ctx.strokeStyle = 'rgba(8, 22, 38, 0.72)';
      ctx.lineWidth = 1.4 / cam.scale;
      ctx.stroke(this.vectors ? this.vectors.land : coastPath(state.world));
      if (this.vectors) {
        ctx.strokeStyle = 'rgba(12, 42, 72, 0.65)';
        ctx.lineWidth = 1.1 / cam.scale;
        ctx.stroke(this.vectors.lakes);
      }
      if (cam.scale >= 5 && this.borders) {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 0.85 / cam.scale;
        ctx.stroke(this.borders.province);
      }
      if (this.borders) {
        ctx.strokeStyle = 'rgba(15,18,26,0.85)';
        ctx.lineWidth = Math.min(3.2, 1.5 + cam.scale * 0.04) / cam.scale;
        ctx.stroke(this.borders.nation);
      }
      if (this.outline) {
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2.5 / cam.scale;
        ctx.stroke(this.outline.path);
      }
      if (ui.hoverTile !== null && cam.scale >= 6) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.2 / cam.scale;
        ctx.strokeRect(tileX(ui.hoverTile), tileY(ui.hoverTile), 1, 1);
      }
    });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (cam.scale < 9) this.drawLabels(ctx, state, cam, vp);
    if (cam.scale >= 6.5) this.drawLakes(ctx, cam, vp);
    if (cam.scale >= 5.5) this.drawRailways(ctx, state, cam, vp, time);
    const visibleCities = this.drawCities(ctx, state, cam, vp, time);
    this.life.draw(ctx, state, cam, vp, visibleCities, dt, time);
    this.drawPaths(ctx, state, cam, vp, ui);
    this.drawUnits(ctx, state, cam, vp, ui, time);
    this.drawDisasters(ctx, state, cam, vp, time);
    this.drawEffects(ctx, state, cam, vp, time);
    this.drawOverlays(ctx, cam, vp, ui);
  }

  private refreshCaches(state: GameState, ui: RenderUi) {
    const month = monthOf(state);
    const key = `${state.territoryVersion}|${month}|${ui.mapMode}|${ui.highlightNation}|${state.player}|${state.fallout.size}|${state.wars.size}|${this.vectors ? 1 : 0}`;
    if (key !== this.terrainKey) {
      paintTerrain(this.terrain, state, ui.mapMode, ui.highlightNation, month, this.vectors);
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

  private drawLakes(ctx: CanvasRenderingContext2D, cam: Camera, vp: Viewport) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = Math.min(13, Math.max(9, cam.scale * 0.45));
    ctx.font = `italic 600 ${size}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(195, 238, 255, 0.85)';
    ctx.strokeStyle = 'rgba(10, 32, 56, 0.75)';
    ctx.lineWidth = 2.5;
    for (const lake of LAKES) {
      const [lon, lat] = lakeCenter(lake);
      const c = tileCenter(tileAt(lon, lat));
      const s = worldToScreen(cam, vp, c.x, c.y);
      if (s.x < -80 || s.x > vp.width + 80 || s.y < -30 || s.y > vp.height + 30) continue;
      ctx.strokeText(lake.name, s.x, s.y);
      ctx.fillText(lake.name, s.x, s.y);
    }
  }

  /** Draws realistic train rails & animated trains connecting cities with railway hubs. */
  private drawRailways(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, time: number) {
    const railCities = state.cities.filter((c) => (c.buildings.railway ?? 0) > 0);
    const byOwner = new Map<string, City[]>();
    for (const c of railCities) {
      const owner = state.provinces[c.province].controller;
      if (!owner) continue;
      const list = byOwner.get(owner) ?? [];
      list.push(c);
      byOwner.set(owner, list);
    }
    const drawn = new Set<string>();
    for (const list of byOwner.values()) {
      if (list.length < 2) continue;
      for (const a of list) {
        const ca = tileCenter(a.tile);
        const sa = worldToScreen(cam, vp, ca.x, ca.y);
        if (sa.x < -200 || sa.x > vp.width + 200 || sa.y < -200 || sa.y > vp.height + 200) continue;
        // Connect to up to 2 nearest railway cities within 16 tiles
        const near = list
          .filter((b) => b.id !== a.id)
          .map((b) => ({ b, d: tileDistance(a.tile, b.tile) }))
          .filter((x) => x.d <= 16)
          .sort((x, y) => x.d - y.d)
          .slice(0, 2);
        for (const { b } of near) {
          const k = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
          if (drawn.has(k)) continue;
          drawn.add(k);
          const cb = tileCenter(b.tile);
          const bx = ca.x + deltaX(tileX(a.tile), tileX(b.tile));
          const sb = { x: sa.x + (bx - ca.x) * cam.scale, y: (cb.y - cam.y) * cam.scale + vp.height / 2 };
          const level = Math.min(a.buildings.railway ?? 1, b.buildings.railway ?? 1);
          const highSpeed = level >= 3;
          // Track ballast
          ctx.strokeStyle = 'rgba(30, 26, 22, 0.78)';
          ctx.lineWidth = Math.max(2, Math.min(5.5, cam.scale * 0.16));
          ctx.beginPath();
          ctx.moveTo(sa.x, sa.y);
          ctx.lineTo(sb.x, sb.y);
          ctx.stroke();
          // Steel ties / electrified rail shine
          ctx.strokeStyle = highSpeed ? 'rgba(130, 225, 255, 0.9)' : 'rgba(220, 215, 200, 0.85)';
          ctx.lineWidth = Math.max(1, Math.min(3, cam.scale * 0.08));
          ctx.setLineDash([Math.max(3, cam.scale * 0.2), Math.max(3, cam.scale * 0.2)]);
          ctx.beginPath();
          ctx.moveTo(sa.x, sa.y);
          ctx.lineTo(sb.x, sb.y);
          ctx.stroke();
          ctx.setLineDash([]);
          // Animated gliding train along the track
          if (cam.scale >= 8) {
            const speed = highSpeed ? 0.22 : 0.12;
            const phase = (time * speed + ((a.id * 17 + b.id * 31) % 100) / 100) % 2;
            const t = phase <= 1 ? phase : 2 - phase;
            const tx = sa.x + (sb.x - sa.x) * t;
            const ty = sa.y + (sb.y - sa.y) * t;
            const angle = Math.atan2(sb.y - sa.y, sb.x - sa.x) + (phase > 1 ? Math.PI : 0);
            ctx.save();
            ctx.translate(tx, ty);
            ctx.rotate(angle);
            const len = Math.max(8, Math.min(22, cam.scale * 0.65));
            const wid = Math.max(3.5, len * 0.34);
            ctx.fillStyle = highSpeed ? '#eaf6ff' : '#d14b3a';
            ctx.strokeStyle = '#14181f';
            ctx.lineWidth = 1;
            ctx.fillRect(-len / 2, -wid / 2, len, wid);
            ctx.strokeRect(-len / 2, -wid / 2, len, wid);
            ctx.fillStyle = '#ffe066';
            ctx.fillRect(len / 2 - 2.5, -wid / 2 + 0.8, 2.2, wid - 1.6);
            ctx.restore();
          }
        }
      }
    }
  }

  private drawCities(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, time: number): City[] {
    const visible: City[] = [];
    if (cam.scale < 2.4) return visible;
    const pendingLabels: { text: string; x: number; y: number; size: number; isCapital: boolean; tier: number; color: string }[] = [];
    for (const city of state.cities) {
      const c = tileCenter(city.tile);
      const s = worldToScreen(cam, vp, c.x, c.y);
      if (s.x < -100 || s.x > vp.width + 100 || s.y < -100 || s.y > vp.height + 100) continue;
      visible.push(city);
      const controller = state.provinces[city.province].controller;
      const nation = controller ? state.nations[controller] : undefined;
      const isCapital = nation?.capitalCity === city.id;
      const color = nation?.color ?? '#666';
      if (cam.scale >= 11) {
        this.drawCityBuildings(ctx, city, s.x, s.y, cam.scale, color, isCapital, time);
      } else if (cam.scale >= 5.5) {
        drawCityCore3D(ctx, s.x, s.y, city.tier, cam.scale, color, isCapital);
      } else {
        const r = (1.6 + city.tier * 0.6) * Math.min(2.4, Math.max(0.75, cam.scale / 5.5));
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
      const offset = cam.scale >= 11 ? cam.scale * (0.5 + city.tier * 0.08) : 9 + city.tier;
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

  /** Close-up: 3D isometric city core surrounded by larger 3D buildings that scale up with tier & level. */
  private drawCityBuildings(ctx: CanvasRenderingContext2D, city: City, x: number, y: number, scale: number, color: string, isCapital: boolean, time: number) {
    const entries = (Object.entries(city.buildings) as [BuildingId, number][]).filter(([, level]) => level > 0);
    const radius = scale * (0.3 + city.tier * 0.068);
    const items = [
      { kind: 'core' as const, x, y },
      ...entries.map(([id, level], i) => {
        const angle = (i / entries.length) * Math.PI * 2 - Math.PI / 2;
        return { kind: 'building' as const, id, level, x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius * 0.68 };
      }),
    ].sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.kind === 'core') drawCityCore3D(ctx, it.x, it.y, city.tier, scale, color, isCapital);
      else drawBuilding3D(ctx, it.id, it.level, city.tier, it.x, it.y, scale, time);
    }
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

  private drawUnits(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, ui: RenderUi, time: number) {
    const groups = new Map<string, Unit[]>();
    for (const u of state.units) {
      const key = `${u.owner}|${u.tile}|${u.path[0] ?? -1}`;
      const list = groups.get(key);
      if (list) list.push(u);
      else groups.set(key, [u]);
    }
    const baseSize = Math.max(24, Math.min(64, cam.scale * 2.05));
    for (const units of groups.values()) {
      const lead = [...units].sort((a, b) => UNIT_PRIORITY.indexOf(a.type) - UNIT_PRIORITY.indexOf(b.type))[0];
      const pos = unitPosition(lead);
      const domain = UNITS[lead.type].domain;
      const big = lead.type === 'carrier' || lead.type === 'battleship' || lead.type === 'bomber' || lead.type === 'fighter' || lead.type === 'tank';
      const size = baseSize * (big ? 1.24 : 1);
      const s = worldToScreen(cam, vp, pos.x, pos.y - (domain === 'air' ? 0.24 : 0));
      if (s.x < -size || s.x > vp.width + size || s.y < -size || s.y > vp.height + size) continue;
      const nation = state.nations[lead.owner];
      const color = nation?.color ?? '#888';
      const selected = units.some((u) => ui.selectedUnits.has(u.id));
      if (cam.scale < 3.6) {
        ctx.fillStyle = selected ? '#ffe066' : color;
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.lineWidth = 0.8;
        ctx.fillRect(s.x - 2.2, s.y - 2.2, 4.4, 4.4);
        ctx.strokeRect(s.x - 2.2, s.y - 2.2, 4.4, 4.4);
        continue;
      }
      drawUnit3D(ctx, lead.type, isEmbarked(state, lead), s.x, s.y, size, color, selected, time);
      // Health bar underneath the 3D model
      const bw = size * 0.82;
      const bx = s.x - bw / 2;
      const by = s.y + size * 0.28;
      const hp = units.reduce((a, u) => a + u.hp, 0) / units.length;
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(bx, by, bw, 3.2);
      ctx.fillStyle = hp > 60 ? '#5bd75b' : hp > 30 ? '#f0c94a' : '#e5533d';
      ctx.fillRect(bx, by, (bw * hp) / 100, 3.2);
      // Stack count pill
      if (units.length > 1) {
        const pr = Math.max(6.5, size * 0.22);
        const px = s.x + size * 0.44;
        const py = s.y - size * 0.3;
        ctx.fillStyle = selected ? '#ffe066' : '#fff';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = `700 ${Math.max(9, pr * 1.3)}px "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#111';
        ctx.fillText(String(units.length), px, py + 0.5);
      }
    }
  }

  private drawDisasters(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, time: number) {
    if (state.disasters.length === 0) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of state.disasters) {
      const def = DISASTERS[d.defId];
      const c = tileCenter(d.tile);
      const s = worldToScreen(cam, vp, c.x, c.y);
      if (s.x < -80 || s.x > vp.width + 80 || s.y < -80 || s.y > vp.height + 80) continue;
      const pulse = 0.78 + Math.sin(time * 4 + d.id) * 0.22;
      const r = Math.max(12, d.radius * cam.scale * 0.65) * pulse;
      ctx.strokeStyle = def.color;
      ctx.fillStyle = `${def.color}33`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = `${Math.max(16, Math.min(30, cam.scale * 1.1))}px ${EMOJI_FONT}`;
      ctx.fillText(def.icon, s.x, s.y - 2);
      if (cam.scale >= 5) {
        ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.fillStyle = '#fff';
        ctx.strokeText(def.name, s.x, s.y + Math.max(14, r * 0.65));
        ctx.fillText(def.name, s.x, s.y + Math.max(14, r * 0.65));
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

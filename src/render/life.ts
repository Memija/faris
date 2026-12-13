import { GRID_W, tileIndex } from '../core/grid';
import { hash01 } from '../core/random';
import { BIOMES, BIOME_ORDER } from '../data/biomes';
import type { City, GameState } from '../engine/types';
import { worldToScreen, type Camera, type Viewport, visibleRange, tileCenter } from './camera';

type AgentKind = 'human' | 'criminal' | 'cop' | 'swat';

interface Agent {
  kind: AgentKind;
  icon: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Flash {
  x: number;
  y: number;
  until: number;
  icon: string;
}

const HUMAN_ICONS = ['🚶', '🧍', '🏃', '🚴', '🧑‍💼', '👷'];
const ICONS: Record<Exclude<AgentKind, 'human'>, string> = { criminal: '🦹', cop: '👮', swat: '🚓' };
const SPEED: Record<AgentKind, number> = { human: 0.05, criminal: 0.075, cop: 0.09, swat: 0.13 };

/**
 * Purely visual "street life" around cities and wildlife in the wild.
 * Numbers come from the simulation (crime, police) but nothing here mutates game state.
 */
export class LifeLayer {
  private agents = new Map<number, Agent[]>();
  private flashes: Flash[] = [];

  private targets(state: GameState, city: City) {
    let policeUnits = 0;
    let swatUnits = 0;
    for (const u of state.unitsByTile.get(city.tile) ?? []) {
      if (u.type === 'police') policeUnits++;
      if (u.type === 'swat') swatUnits++;
    }
    return {
      human: 3 + city.tier * 3,
      criminal: Math.round(city.crime / 9),
      cop: (city.buildings.police_station ?? 0) * 2 + policeUnits * 2,
      swat: swatUnits * 2,
    };
  }

  private spawn(kind: AgentKind, cx: number, cy: number, radius: number, seed: number): Agent {
    const a = hash01(seed, 1) * Math.PI * 2;
    const r = Math.sqrt(hash01(seed, 2)) * radius;
    return {
      kind,
      icon: kind === 'human' ? HUMAN_ICONS[Math.floor(hash01(seed, 3) * HUMAN_ICONS.length)] : ICONS[kind],
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
      vx: 0,
      vy: 0,
    };
  }

  private updateCity(state: GameState, city: City, dt: number, time: number) {
    const { x: cx, y: cy } = tileCenter(city.tile);
    const radius = 0.3 + city.tier * 0.13;
    const list = this.agents.get(city.id) ?? [];
    const want = this.targets(state, city);
    for (const kind of Object.keys(want) as AgentKind[]) {
      const have = list.filter((a) => a.kind === kind).length;
      const missing = want[kind] - have;
      if (missing > 0 && (kind !== 'criminal' || hash01(city.id, Math.floor(time * 2)) < 0.25 || have === 0)) {
        for (let i = 0; i < (kind === 'criminal' ? 1 : missing); i++) list.push(this.spawn(kind, cx, cy, radius, city.id * 977 + list.length + Math.floor(time * 10)));
      } else if (missing < 0) {
        const idx = list.findIndex((a) => a.kind === kind);
        if (idx >= 0) list.splice(idx, 1);
      }
    }
    const criminals = list.filter((a) => a.kind === 'criminal');
    const arrested = new Set<Agent>();
    for (const a of list) {
      const speed = SPEED[a.kind];
      let tx = a.vx;
      let ty = a.vy;
      if ((a.kind === 'cop' || a.kind === 'swat') && criminals.length) {
        let best: Agent | null = null;
        let bestD = radius * 2;
        for (const c of criminals) {
          const d = Math.hypot(c.x - a.x, c.y - a.y);
          if (d < bestD && !arrested.has(c)) {
            bestD = d;
            best = c;
          }
        }
        if (best) {
          if (bestD < 0.035) {
            arrested.add(best);
            this.flashes.push({ x: best.x, y: best.y, until: time + 1.2, icon: '⛓️' });
          }
          tx = (best.x - a.x) / Math.max(bestD, 0.001);
          ty = (best.y - a.y) / Math.max(bestD, 0.001);
        }
      } else {
        const wobble = time * 0.7 + hash01(Math.floor(a.x * 1000), Math.floor(a.y * 1000)) * 0.2;
        tx += Math.cos(wobble * 3 + a.y * 9) * 0.6;
        ty += Math.sin(wobble * 2.3 + a.x * 7) * 0.6;
      }
      const away = Math.hypot(a.x - cx, a.y - cy);
      if (away > radius) {
        tx -= ((a.x - cx) / away) * 2;
        ty -= ((a.y - cy) / away) * 2;
      }
      const len = Math.hypot(tx, ty) || 1;
      a.vx = tx / len;
      a.vy = ty / len;
      a.x += a.vx * speed * dt;
      a.y += a.vy * speed * dt;
    }
    this.agents.set(city.id, arrested.size ? list.filter((a) => !arrested.has(a)) : list);
  }

  draw(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, cities: City[], dt: number, time: number) {
    if (cam.scale < 22) return;
    const step = Math.min(dt, 0.1);
    const font = Math.max(9, Math.min(24, cam.scale * 0.2));
    ctx.font = `${font}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const city of cities) {
      this.updateCity(state, city, step, time);
      for (const a of this.agents.get(city.id) ?? []) {
        const s = worldToScreen(cam, vp, a.x, a.y);
        ctx.fillText(a.icon, s.x, s.y);
      }
    }
    this.flashes = this.flashes.filter((f) => f.until > time);
    for (const f of this.flashes) {
      const s = worldToScreen(cam, vp, f.x, f.y);
      ctx.fillText(f.icon, s.x, s.y - font * 0.6);
    }
    if (cam.scale >= 28) this.drawAnimals(ctx, state, cam, vp, time);
  }

  /** Stateless wildlife: deterministic per tile, gently wandering. */
  private drawAnimals(ctx: CanvasRenderingContext2D, state: GameState, cam: Camera, vp: Viewport, time: number) {
    const r = visibleRange(cam, vp);
    ctx.font = `${Math.min(26, cam.scale * 0.24)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    for (let y = Math.floor(r.minY); y < Math.ceil(r.maxY); y++) {
      for (let x = Math.floor(r.minX); x < Math.ceil(r.maxX); x++) {
        const t = tileIndex(x, y);
        if (state.world.province[t] >= 0 && state.provinces[state.world.province[t]].cityId !== null) {
          const city = state.cities[state.provinces[state.world.province[t]].cityId!];
          if (Math.abs(((city.tile % GRID_W) - ((x % GRID_W) + GRID_W) % GRID_W)) <= 1 && Math.abs(Math.floor(city.tile / GRID_W) - y) <= 1) continue;
        }
        const biome = BIOMES[BIOME_ORDER[state.world.biome[t]]];
        const h = hash01(t, 5);
        if (h > biome.animalDensity * 0.7) continue;
        const icon = biome.animals[Math.floor(hash01(t, 6) * biome.animals.length)];
        const wx = x + 0.2 + hash01(t, 7) * 0.6 + Math.sin(time * 0.3 + h * 20) * 0.12;
        const wy = y + 0.2 + hash01(t, 8) * 0.6 + Math.cos(time * 0.25 + h * 13) * 0.08;
        const s = worldToScreen(cam, vp, wx, wy);
        ctx.fillText(icon, s.x, s.y);
      }
    }
  }
}

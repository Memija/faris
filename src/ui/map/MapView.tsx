import { useEffect, useRef } from 'react';
import { GRID_W, tileX, tileY } from '../../core/grid';
import { UNITS } from '../../data/units';
import { orderMove } from '../../engine/commands';
import { gameStore } from '../../engine/store';
import { launchMissile } from '../../engine/commands';
import { missileRange } from '../../engine/systems/weapons';
import { hasTech } from '../../engine/queries';
import { BALANCE } from '../../data/balance';
import { clampCamera, tileFromScreen, worldToScreen, zoomAt, type Camera, type Viewport } from '../../render/camera';
import { MapRenderer, unitPosition, type RenderUi } from '../../render/mapRenderer';
import { clearSelection, uiStore } from '../uiStore';
import s from './MapView.module.css';

const DRAG_THRESHOLD = 5;
const UI_EMIT_MS = 250;

/** Range ring for the current missile targeting source. */
function targetingInfo(): RenderUi['targeting'] {
  const state = gameStore.state;
  const t = uiStore.get().targeting;
  if (!state || !t) return null;
  if (t.source.kind === 'unit') {
    const id = t.source.id;
    const unit = state.units.find((u) => u.id === id);
    if (!unit) return null;
    return { tile: unit.tile, range: missileRange(state.nations[unit.owner]), nuclear: t.nuclear };
  }
  const city = state.cities[t.source.id];
  const owner = state.provinces[city.province].controller;
  const icbm = owner ? hasTech(state.nations[owner], 'ballistic_missiles') : false;
  return { tile: city.tile, range: icbm ? Infinity : BALANCE.siloRangeWithoutIcbm, nuclear: t.nuclear };
}

/** Player units whose counters lie under a screen point or inside a screen rectangle. */
function playerUnitsInRect(cam: Camera, vp: Viewport, x0: number, y0: number, x1: number, y1: number): number[] {
  const state = gameStore.state;
  if (!state?.player) return [];
  const pad = Math.max(14, Math.min(30, cam.scale * 1.05));
  const [minX, maxX] = [Math.min(x0, x1) - pad, Math.max(x0, x1) + pad];
  const [minY, maxY] = [Math.min(y0, y1) - pad, Math.max(y0, y1) + pad];
  return state.units
    .filter((u) => {
      if (u.owner !== state.player) return false;
      const p = unitPosition(u);
      const sp = worldToScreen(cam, vp, p.x, p.y - (UNITS[u.type].domain === 'air' ? 0.22 : 0));
      return sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    })
    .map((u) => u.id);
}

export function MapView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const renderer = new MapRenderer();
    const vp: Viewport = { width: 1, height: 1 };
    let dpr = window.devicePixelRatio || 1;
    const state0 = gameStore.state;
    const capital = state0?.player ? state0.nations[state0.player]?.capitalCity : null;
    const startTile = capital != null && state0 ? state0.cities[capital].tile : null;
    const cam: Camera = startTile !== null ? { x: tileX(startTile), y: tileY(startTile), scale: 7 } : { x: 390, y: 95, scale: 3 };
    let flight: { x: number; y: number } | null = null;
    let hoverTile: number | null = null;
    let box: RenderUi['box'] = null;
    let drag: { x: number; y: number; camX: number; camY: number; moved: boolean; button: number; shift: boolean } | null = null;

    const resize = () => {
      dpr = window.devicePixelRatio || 1;
      vp.width = canvas.clientWidth;
      vp.height = canvas.clientHeight;
      canvas.width = Math.round(vp.width * dpr);
      canvas.height = Math.round(vp.height * dpr);
      clampCamera(cam, vp);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const local = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const handleClick = (x: number, y: number, shift: boolean) => {
      const state = gameStore.state;
      const tile = tileFromScreen(cam, vp, x, y);
      if (!state || tile === null) return;
      const ui = uiStore.get();
      if (ui.targeting) {
        gameStore.run(launchMissile, ui.targeting.source, tile, ui.targeting.nuclear);
        uiStore.set({ targeting: null });
        return;
      }
      const hits = playerUnitsInRect(cam, vp, x, y, x, y);
      const sameStack = hits.length > 0 && hits.length === ui.selectedUnits.length && hits.every((id) => ui.selectedUnits.includes(id));
      if (hits.length && (!sameStack || shift)) {
        const selected = shift ? [...new Set([...ui.selectedUnits, ...hits])] : hits;
        uiStore.set({ selectedUnits: selected, selectedProvince: null });
        return;
      }
      // If units are already selected and you click somewhere else on the map, move them there!
      if (ui.selectedUnits.length > 0 && !sameStack) {
        gameStore.run(orderMove, ui.selectedUnits, tile);
        return;
      }
      const pid = state.world.province[tile];
      const owner = pid >= 0 ? state.provinces[pid].owner : null;
      uiStore.set({ selectedProvince: pid >= 0 ? pid : null, selectedUnits: [], selectedNation: owner ?? ui.selectedNation });
    };

    const onPointerDown = (e: PointerEvent) => {
      const p = local(e);
      canvas.setPointerCapture(e.pointerId);
      drag = { x: p.x, y: p.y, camX: cam.x, camY: cam.y, moved: false, button: e.button, shift: e.shiftKey };
    };
    const onPointerMove = (e: PointerEvent) => {
      const p = local(e);
      hoverTile = tileFromScreen(cam, vp, p.x, p.y);
      if (!drag) return;
      const dx = p.x - drag.x;
      const dy = p.y - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) drag.moved = true;
      if (!drag.moved || drag.button !== 0) return;
      if (drag.shift) box = { x0: drag.x, y0: drag.y, x1: p.x, y1: p.y };
      else {
        cam.x = drag.camX - dx / cam.scale;
        cam.y = drag.camY - dy / cam.scale;
        flight = null;
        clampCamera(cam, vp);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      const p = local(e);
      const d = drag;
      drag = null;
      if (!d) return;
      if (d.button === 0 && box) {
        uiStore.set({ selectedUnits: playerUnitsInRect(cam, vp, box.x0, box.y0, box.x1, box.y1), selectedProvince: null });
        box = null;
        return;
      }
      if (d.moved) return;
      if (d.button === 0) handleClick(p.x, p.y, e.shiftKey);
      if (d.button === 2) {
        const tile = tileFromScreen(cam, vp, p.x, p.y);
        const selected = uiStore.get().selectedUnits;
        if (tile !== null && selected.length) gameStore.run(orderMove, selected, tile);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoomAt(cam, vp, p.x, p.y, Math.exp(-e.deltaY * 0.0015));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        gameStore.togglePause();
      } else if (/^Digit[1-5]$/.test(e.code)) gameStore.setSpeed(Number(e.code.slice(5)));
      else if (e.code === 'Escape') clearSelection();
    };
    const preventMenu = (e: Event) => e.preventDefault();

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', preventMenu);
    window.addEventListener('keydown', onKey);

    const unsubscribeUi = uiStore.subscribe(() => {
      const target = uiStore.get().cameraTarget;
      if (target && target.nonce !== lastNonce) {
        lastNonce = target.nonce;
        flight = { x: tileX(target.tile) + 0.5, y: tileY(target.tile) + 0.5 };
        cam.scale = Math.max(cam.scale, 8);
      }
    });
    let lastNonce = uiStore.get().cameraTarget?.nonce ?? 0;

    let frame = 0;
    let last = performance.now();
    let lastEmit = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (gameStore.advance(dt) && now - lastEmit > UI_EMIT_MS) {
        lastEmit = now;
        gameStore.emit();
      }
      if (flight) {
        let dx = flight.x - cam.x;
        if (dx > GRID_W / 2) dx -= GRID_W;
        if (dx < -GRID_W / 2) dx += GRID_W;
        cam.x += dx * 0.15;
        cam.y += (flight.y - cam.y) * 0.15;
        if (Math.abs(dx) < 0.05 && Math.abs(flight.y - cam.y) < 0.05) flight = null;
        clampCamera(cam, vp);
      }
      const state = gameStore.state;
      if (state) {
        const ui = uiStore.get();
        renderer.render(
          ctx,
          state,
          cam,
          vp,
          {
            mapMode: ui.mapMode,
            selectedUnits: new Set(ui.selectedUnits),
            selectedProvince: ui.selectedProvince,
            highlightNation: ui.selectedNation,
            hoverTile,
            targeting: targetingInfo(),
            box,
          },
          dpr,
          now / 1000,
          dt,
        );
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      unsubscribeUi();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', preventMenu);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return <canvas ref={canvasRef} className={s.canvas} />;
}

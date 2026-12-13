import { tileDistance, tilesInRadius } from '../../core/grid';
import { BALANCE } from '../../data/balance';
import { UNITS } from '../../data/units';
import { logEvent } from '../events';
import { getModifier } from '../modifiers';
import { cityDisplayName, controllerAt, hasTech } from '../queries';
import { changeOpinion, atWar } from '../relations';
import type { GameState, Nation } from '../types';
import { declareWar } from './diplomacy';
import { rebuildUnitIndex } from './movement';

export type StrikeSource = { kind: 'unit'; id: number } | { kind: 'city'; id: number };

export const missileRange = (nation: Nation) => BALANCE.missileBaseRange + getModifier(nation, 'missileRange');

function sourceInfo(state: GameState, source: StrikeSource): { owner: string; tile: number; range: number } | null {
  if (source.kind === 'unit') {
    const unit = state.units.find((u) => u.id === source.id);
    const nation = unit ? state.nations[unit.owner] : undefined;
    if (!unit || !nation || !UNITS[unit.type].canLaunchMissiles) return null;
    return { owner: unit.owner, tile: unit.tile, range: missileRange(nation) };
  }
  const city = state.cities[source.id];
  const owner = city ? state.provinces[city.province].controller : null;
  const nation = owner ? state.nations[owner] : undefined;
  if (!city || !owner || !nation || !(city.buildings.missile_silo ?? 0)) return null;
  return { owner, tile: city.tile, range: hasTech(nation, 'ballistic_missiles') ? Infinity : BALANCE.siloRangeWithoutIcbm };
}

/** Why a strike cannot be launched, or null when it can. */
export function strikeBlockReason(state: GameState, source: StrikeSource, target: number, nuclear: boolean, cost: number): string | null {
  const info = sourceInfo(state, source);
  if (!info) return 'No valid launcher';
  const nation = state.nations[info.owner];
  if (tileDistance(info.tile, target) > info.range) return 'Target out of range';
  if (nuclear && nation.nukes <= 0) return 'No nuclear warheads';
  if (!nuclear && nation.money < cost) return 'Not enough money';
  if (source.kind === 'unit' && (state.units.find((u) => u.id === source.id)?.missileCooldown ?? 0) > 0) return 'Launcher reloading';
  return null;
}

export function launchStrike(state: GameState, source: StrikeSource, target: number, nuclear: boolean, cost: number) {
  const info = sourceInfo(state, source)!;
  const nation = state.nations[info.owner];
  if (nuclear) nation.nukes--;
  else nation.money -= cost;
  if (source.kind === 'unit') {
    const unit = state.units.find((u) => u.id === source.id);
    if (unit) unit.missileCooldown = BALANCE.missileCooldownDays;
  }
  const distance = Math.max(1, tileDistance(info.tile, target));
  state.projectiles.push({
    id: state.nextId++, owner: info.owner, from: info.tile, to: target, progress: 0, nuclear,
    speed: Math.min(1, BALANCE.missileSpeedTilesPerDay / distance),
  });
  if (nuclear) logEvent(state, `☢️ ${nation.name} has launched a NUCLEAR MISSILE!`, 'nuke', [info.owner], target);
}

function detonateConventional(state: GameState, owner: string, tile: number) {
  for (const t of tilesInRadius(tile, 1)) {
    for (const u of state.unitsByTile.get(t) ?? []) {
      if (u.owner !== owner) u.hp -= BALANCE.conventionalBlastDamage * (t === tile ? 1 : 0.5);
    }
  }
  const pid = state.world.province[tile];
  if (pid >= 0) {
    const p = state.provinces[pid];
    p.devastation = Math.min(1, p.devastation + 0.05);
    if (p.cityId !== null && state.cities[p.cityId].tile === tile) state.cities[p.cityId].crime += 3;
  }
}

function detonateNuclear(state: GameState, owner: string, tile: number) {
  const attacker = state.nations[owner];
  const radius = BALANCE.nukeBaseRadius + (attacker ? getModifier(attacker, 'nukeYield') : 0);
  const victim = controllerAt(state, tile);
  for (const t of tilesInRadius(tile, radius)) {
    const falloff = 1 - tileDistance(t, tile) / (radius + 1);
    for (const u of state.unitsByTile.get(t) ?? []) u.hp -= 60 + 100 * falloff;
    state.fallout.set(t, state.day + BALANCE.falloutDays);
  }
  for (const city of state.cities) {
    const d = tileDistance(city.tile, tile);
    if (d > radius) continue;
    city.tier = Math.max(1, city.tier - (d < 1.5 ? 3 : 2));
    for (const key of Object.keys(city.buildings) as (keyof typeof city.buildings)[]) {
      city.buildings[key] = Math.floor((city.buildings[key] ?? 0) / 2);
    }
    city.queue = [];
    city.crime = Math.min(100, city.crime + 30);
    logEvent(state, `${cityDisplayName(state, city.defId)} was destroyed by a nuclear blast.`, 'nuke', [owner], city.tile);
  }
  for (const p of state.provinces) {
    const d = tileDistance(p.center, tile);
    if (d > radius * 1.5) continue;
    p.population *= 0.4 + 0.6 * (d / (radius * 1.5));
    p.devastation = Math.max(p.devastation, 0.8);
  }
  if (attacker) {
    attacker.stability = Math.max(0, attacker.stability - (attacker.government === 'democracy' ? 20 : 10));
    for (const n of Object.values(state.nations)) if (n.tag !== owner) changeOpinion(state, n.tag, owner, -40);
  }
  if (!victim || victim === owner) return;
  const target = state.nations[victim];
  if (!target) return;
  target.stability = Math.max(0, target.stability - 25);
  if (!atWar(state, owner, victim)) declareWar(state, owner, victim);
  // Mutually assured destruction: the AI retaliates once per month.
  if (victim !== state.player && target.nukes > 0 && (target.decisionCooldowns.nuke_retaliation ?? 0) <= state.day) {
    const silo = state.cities.find((c) => state.provinces[c.province].controller === victim && (c.buildings.missile_silo ?? 0) > 0);
    const aim = attacker?.capitalCity !== null && attacker ? state.cities[attacker.capitalCity] : undefined;
    if (silo && aim) {
      target.decisionCooldowns.nuke_retaliation = state.day + 30;
      launchStrike(state, { kind: 'city', id: silo.id }, aim.tile, true, 0);
      logEvent(state, `${target.name} retaliates with nuclear weapons!`, 'nuke', [victim, owner], aim.tile);
    }
  }
}

export function tickProjectiles(state: GameState) {
  for (const u of state.units) if (u.missileCooldown > 0) u.missileCooldown--;
  if (state.projectiles.length === 0) return;
  const landed = state.projectiles.filter((p) => (p.progress += p.speed) >= 1);
  if (landed.length === 0) return;
  state.projectiles = state.projectiles.filter((p) => p.progress < 1);
  rebuildUnitIndex(state);
  for (const p of landed) {
    state.explosions.push({ id: state.nextId++, tile: p.to, startDay: state.day, radius: p.nuclear ? BALANCE.nukeBaseRadius : 1, nuclear: p.nuclear });
    if (p.nuclear) detonateNuclear(state, p.owner, p.to);
    else detonateConventional(state, p.owner, p.to);
  }
  state.units = state.units.filter((u) => u.hp > 0);
  state.explosions = state.explosions.filter((e) => state.day - e.startDay < 30);
  for (const [tile, until] of state.fallout) if (until <= state.day) state.fallout.delete(tile);
}

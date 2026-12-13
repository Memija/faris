import { clamp, hexToRgb, mixRgb, rgbToHex } from '../../core/math';
import { chance, pick, rand } from '../../core/random';
import { BALANCE } from '../../data/balance';
import { DIFFICULTIES } from '../../data/difficulty';
import { GOVERNMENTS } from '../../data/governments';
import type { GovernmentId } from '../../data/types';
import { UNITS } from '../../data/units';
import { logEvent } from '../events';
import { getModifier, recomputeModifiers } from '../modifiers';
import { newNation } from '../nationFactory';
import { aliveNations, cityEffect } from '../queries';
import { isAtAnyWar, warKey } from '../relations';
import type { GameState, Nation } from '../types';
import { spawnUnit } from './army';
import { transferProvince } from './territory';

/** Long-term stability the nation drifts towards. */
export function computeStabilityTarget(state: GameState, n: Nation): number {
  let s = GOVERNMENTS[n.government].baseStability + getModifier(n, 'stability');
  const taxDelta = n.taxRate - BALANCE.neutralTaxRate;
  s -= taxDelta > 0 ? taxDelta * BALANCE.taxStabilityPenalty : taxDelta * BALANCE.lowTaxStabilityBonus;
  s -= Math.max(0, n.inflation - 4) * 1.2;
  s -= Math.max(0, n.unemployment - 6) * 0.8;
  s -= n.stats.avgCrime * 0.15;
  s -= Math.max(0, n.debt / Math.max(n.stats.gdp, 0.0001) - 1) * 10;
  if (n.stats.ownedProvinces > 0) s -= (n.stats.occupiedProvinces / n.stats.ownedProvinces) * BALANCE.occupationPenalty;
  const capital = n.capitalCity !== null ? state.cities[n.capitalCity] : undefined;
  if (capital && state.provinces[capital.province].controller !== n.tag) s -= BALANCE.capitalLostPenalty;
  s -= n.warExhaustion;
  if (n.overlord) s -= 5;
  let hospitals = 0;
  for (const city of state.cities) if (state.provinces[city.province].owner === n.tag) hospitals += cityEffect(city, 'stability');
  s += Math.min(8, hospitals);
  if (n.tag === state.player) s += DIFFICULTIES[state.difficulty].playerStability;
  return clamp(s, 0, 100);
}

/** Police strength (0..0.9) in a province: stations + police units. */
function policeStrength(state: GameState, n: Nation, provinceId: number, stationEffect: number) {
  let units = 0;
  const center = state.provinces[provinceId];
  for (const u of state.unitsByTile.get(center.center) ?? []) {
    if (u.owner === n.tag) units += UNITS[u.type].crimeReduction ?? 0;
  }
  return clamp((stationEffect + units) * (1 + getModifier(n, 'policeEfficiency')), 0, 0.9);
}

export function dailyStability(state: GameState) {
  for (const n of aliveNations(state)) {
    const target = n.stats.stabilityTarget;
    n.stability = clamp(n.stability + (target - n.stability) * 0.012 + Math.sign(target - n.stability) * 0.02, 0, 100);
    n.warExhaustion = isAtAnyWar(state, n.tag) ? Math.min(35, n.warExhaustion + 0.012) : n.warExhaustion * 0.995;
  }
  for (const city of state.cities) {
    const p = state.provinces[city.province];
    const n = p.controller ? state.nations[p.controller] : undefined;
    if (!n) continue;
    let target = (8 + city.tier * 4 + n.unemployment * 0.8 + (100 - n.stability) * 0.25) * (1 + getModifier(n, 'crime'));
    if (n.stability < BALANCE.riotThreshold) target += (BALANCE.riotThreshold - n.stability) * 1.5;
    target *= 1 - policeStrength(state, n, p.id, cityEffect(city, 'crime'));
    city.crime = clamp(city.crime + (target - city.crime) * BALANCE.crimeDriftPerDay * 0.4, 0, 100);
    if (city.crime > 60) p.devastation = Math.min(1, p.devastation + 0.0004);
  }
}

const REBEL_NAMES: Record<GovernmentId, (name: string) => string> = {
  democracy: (n) => `Free ${n}`,
  constitutional_monarchy: (n) => `Royal ${n}`,
  absolute_monarchy: (n) => `Kingdom of ${n}`,
  authoritarian: (n) => `${n} Junta`,
  communist: (n) => `${n} People's Republic`,
  fascist: (n) => `${n} National State`,
  theocracy: (n) => `Holy ${n}`,
};

export function startCivilWar(state: GameState, n: Nation) {
  const owned = state.provinces.filter((p) => p.owner === n.tag && p.controller === n.tag);
  const capitalProvince = n.capitalCity !== null ? state.cities[n.capitalCity].province : -1;
  const seeds = owned.filter((p) => p.id !== capitalProvince && p.cityId !== null);
  if (owned.length < 3 || seeds.length === 0) return;

  const options = (Object.keys(GOVERNMENTS) as GovernmentId[]).filter((g) => g !== n.government);
  const government = pick(state.rng, options);
  let index = 1;
  while (state.nations[`R${index}${n.tag}`]) index++;
  const tag = `R${index}${n.tag}`;
  const rebel = newNation({
    tag,
    name: REBEL_NAMES[government](n.name),
    color: rgbToHex(mixRgb(hexToRgb(n.color), [rand(state.rng) * 255, 40, 40], 0.45)),
    government,
    techs: n.techs,
    stability: 55,
    rebelOf: n.tag,
    aggressive: true,
  });
  state.nations[tag] = rebel;

  // Grow the rebel area from a seed province over neighbouring provinces.
  const targetCount = Math.max(1, Math.round(owned.length * 0.35));
  const ownedIds = new Set(owned.map((p) => p.id));
  const taken = new Set<number>();
  const queue = [pick(state.rng, seeds).id];
  while (queue.length && taken.size < targetCount) {
    const id = queue.shift()!;
    if (taken.has(id) || id === capitalProvince || !ownedIds.has(id)) continue;
    taken.add(id);
    queue.push(...state.provinces[id].neighbors);
  }
  for (const id of taken) transferProvince(state, state.provinces[id], tag);
  const rebelCities = state.cities.filter((c) => taken.has(c.province));
  rebel.capitalCity = rebelCities.sort((a, b) => b.tier - a.tier)[0]?.id ?? null;

  // Part of the army defects; new militias rise.
  for (const u of state.units) {
    if (u.owner === n.tag && taken.has(state.world.province[u.tile]) && chance(state.rng, 0.5)) u.owner = tag;
  }
  for (const id of taken) {
    const p = state.provinces[id];
    if (p.cityId !== null || chance(state.rng, 0.3)) spawnUnit(state, tag, 'infantry', p.center);
  }
  rebel.money = n.money * 0.3;
  n.money *= 0.7;
  rebel.manpower = n.manpower * 0.35;
  n.manpower *= 0.65;
  state.wars.add(warKey(n.tag, tag));
  rebel.opinion[n.tag] = -100;
  n.opinion[tag] = -100;
  n.stability = Math.min(100, n.stability + 12);
  recomputeModifiers(rebel);
  logEvent(state, `CIVIL WAR! ${rebel.name} rises against ${n.name}.`, 'danger', [n.tag, tag], rebelCities[0]?.tile);
}

export function monthlyCivilWarCheck(state: GameState) {
  for (const n of aliveNations(state)) {
    if (n.stability < BALANCE.riotThreshold) logEvent(state, `Riots spread across ${n.name}.`, 'danger', [n.tag]);
    if (n.stability >= BALANCE.civilWarThreshold) continue;
    const p = (BALANCE.civilWarThreshold - n.stability) * BALANCE.civilWarChancePerPoint;
    if (chance(state.rng, p)) startCivilWar(state, n);
  }
}

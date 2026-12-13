import { clamp } from '../../core/math';
import { tileLat, tilesInRadius } from '../../core/grid';
import { chance, pick } from '../../core/random';
import { BALANCE } from '../../data/balance';
import { BIOME_ORDER } from '../../data/biomes';
import type { BuildingId } from '../../data/buildings';
import { DIFFICULTIES } from '../../data/difficulty';
import { DISASTER_LIST, DISASTERS, type DisasterDef } from '../../data/disasters';
import { logEvent } from '../events';
import { aliveNations, cityDisplayName, currentYear, hasTech } from '../queries';
import type { ActiveDisaster, City, GameState, Nation, Province } from '../types';
import { monthOf, seasonAt } from './seasons';

/** Returns disasters that can realistically strike this province today. */
function eligibleDisasters(state: GameState, n: Nation, p: Province, city: City | undefined): DisasterDef[] {
  const biome = BIOME_ORDER[state.world.biome[p.center]];
  const lat = tileLat(p.center);
  const season = seasonAt(monthOf(state), lat);
  const year = currentYear(state);
  return DISASTER_LIST.filter((d) => {
    if (d.coastalOnly && !p.coastal) return false;
    if (d.cityRequired && !city) return false;
    if (d.minTier && (!city || city.tier < d.minTier)) return false;
    if (d.biomes && !d.biomes.includes(biome)) return false;
    if (d.seasons && !d.seasons.includes(season)) return false;
    if (d.maxAbsLat !== undefined && Math.abs(lat) > d.maxAbsLat) return false;
    if (d.minYear !== undefined && year < d.minYear) return false;
    if (d.requiresFactory && (!city || ((city.buildings.factory ?? 0) + (city.buildings.military_factory ?? 0)) === 0)) return false;
    if (d.requiresNuclear && !hasTech(n, 'nuclear_physics')) return false;
    return true;
  });
}

function applyDisaster(state: GameState, def: DisasterDef, n: Nation, p: Province, city: City | undefined) {
  const tile = city ? city.tile : p.center;
  const hospitalMitigation = def.id === 'epidemic' && city ? Math.max(0.4, 1 - (city.buildings.hospital ?? 0) * 0.14) : 1;
  p.devastation = clamp(p.devastation + def.devastation, 0, 1);
  if (def.populationLoss > 0) p.population = Math.max(1000, p.population * (1 - def.populationLoss * hospitalMitigation));
  n.stability = clamp(n.stability + def.stability, 0, 100);
  if (city) {
    city.crime = clamp(city.crime + def.crime, 0, 100);
    if (def.damageBuilding) {
      const built = (Object.keys(city.buildings) as BuildingId[]).filter((b) => (city.buildings[b] ?? 0) > 0);
      if (built.length) {
        const victim = pick(state.rng, built);
        city.buildings[victim] = Math.max(0, (city.buildings[victim] ?? 1) - 1);
      }
    }
  }
  if (def.gdpBoost) n.gdpBoosts.push({ value: def.gdpBoost.value, untilDay: state.day + def.gdpBoost.days });
  if (def.fallout) {
    for (const t of tilesInRadius(tile, def.radius * 0.7)) state.fallout.set(t, state.day + Math.round(BALANCE.falloutDays * 0.4));
  }
  const active: ActiveDisaster = {
    id: state.nextId++,
    defId: def.id,
    category: def.category,
    tile,
    provinceId: p.id,
    nationTag: n.tag,
    startDay: state.day,
    endDay: state.day + def.durationDays,
    radius: def.radius,
    relieved: false,
  };
  state.disasters.push(active);
  if (n.tag === state.player) state.lastPlayerDisasterDay = state.day;
  const place = city ? `${cityDisplayName(state, city.defId)}, ${n.name}` : n.name;
  const kindLabel = def.category === 'natural' ? 'Natural disaster' : 'Disaster';
  logEvent(state, `${def.icon} ${kindLabel}: ${def.name} strikes ${place}!`, def.fallout ? 'nuke' : 'disaster', [n.tag], tile);
}

/** Sends emergency relief to an active disaster, accelerating recovery. */
export function relieveDisaster(state: GameState, disaster: ActiveDisaster, n: Nation) {
  const p = state.provinces[disaster.provinceId];
  if (p) {
    p.devastation *= 0.45;
    const city = p.cityId !== null ? state.cities[p.cityId] : undefined;
    if (city) city.crime = clamp(city.crime - 10, 0, 100);
  }
  n.stability = clamp(n.stability + 4, 0, 100);
  disaster.relieved = true;
  disaster.endDay = Math.min(disaster.endDay, state.day + 4);
  const def = DISASTERS[disaster.defId];
  logEvent(state, `🚑 ${n.name} deployed emergency relief for ${def.name}.`, 'good', [n.tag], disaster.tile);
}

/** Triggers periodic natural and man-made disasters and expires finished ones. */
export function dailyDisasters(state: GameState) {
  state.disasters = state.disasters.filter((d) => d.endDay > state.day);
  if (state.day < 12 || !chance(state.rng, BALANCE.disasterCheckChancePerDay)) return;

  // Give the player a fair chance to experience disasters too, subject to a cooldown.
  const diff = DIFFICULTIES[state.difficulty];
  const canHitPlayer = !!state.player && state.day - state.lastPlayerDisasterDay >= BALANCE.playerDisasterCooldownDays / diff.playerDisasterRate;
  const living = aliveNations(state);
  if (living.length === 0) return;
  const targetNation = canHitPlayer && chance(state.rng, 0.22 * diff.playerDisasterRate) ? state.nations[state.player!] : pick(state.rng, living);
  if (!targetNation?.alive) return;

  const owned = state.provinces.filter((p) => p.controller === targetNation.tag);
  if (owned.length === 0) return;
  // Bias slightly towards provinces with cities so disasters hit meaningful places.
  const withCities = owned.filter((p) => p.cityId !== null);
  const province = withCities.length && chance(state.rng, 0.7) ? pick(state.rng, withCities) : pick(state.rng, owned);
  if (state.disasters.some((d) => d.provinceId === province.id)) return;

  const city = province.cityId !== null ? state.cities[province.cityId] : undefined;
  const options = eligibleDisasters(state, targetNation, province, city);
  if (options.length === 0) return;

  // Balance natural and man-made disasters roughly 55/45 when both are eligible.
  const natural = options.filter((d) => d.category === 'natural');
  const manmade = options.filter((d) => d.category === 'manmade');
  const pool = natural.length && manmade.length ? (chance(state.rng, 0.55) ? natural : manmade) : options;
  applyDisaster(state, pick(state.rng, pool), targetNation, province, city);
}

import { clamp } from '../../core/math';
import { tileDistance } from '../../core/grid';
import { chance, hash01, pick, rand } from '../../core/random';
import { BALANCE } from '../../data/balance';
import type { BuildingId } from '../../data/buildings';
import { DIFFICULTIES } from '../../data/difficulty';
import { GOVERNMENTS } from '../../data/governments';
import { RESTRICTED_START_TECHS, TECH_BY_ID } from '../../data/technologies';
import { UNITS, type UnitTypeId } from '../../data/units';
import { buildingCost, missileCost, normalizedGdp, unitCost } from '../costs';
import { aliveNations, citiesControlledBy, hasTech, unitsOf } from '../queries';
import { areAllied, atWar, enemiesOf, isAtAnyWar, opinionOf } from '../relations';
import type { City, GameState, Nation, Unit } from '../types';
import { unitBlockReason } from './army';
import { computeAirbases, inAirRange } from './combat';
import { declareWar, hasWarJustification, justifyWarGoal } from './diplomacy';
import { netBudget } from './economy';
import { findPath } from './pathfinding';
import { buildingBlockReason, buildingBuildDays, enqueue, unitBuildDays } from './production';
import { availableTechs, researchCost, startResearch } from './research';
import { launchStrike, strikeBlockReason } from './weapons';

const MAX_PATH_SEARCHES = 10;

function manageEconomy(state: GameState, n: Nation) {
  const budget = netBudget(n);
  if (budget < 0 && n.taxRate < 0.38) n.taxRate = clamp(n.taxRate + 0.01, 0.05, 0.6);
  else if (n.stability < 40 && n.taxRate > 0.15) n.taxRate = clamp(n.taxRate - 0.01, 0.05, 0.6);
  else if (budget > n.stats.gdp * 0.05 && n.taxRate > BALANCE.neutralTaxRate) n.taxRate -= 0.01;
  if (!n.researching) {
    const gdpN = normalizedGdp(state, n.stats.gdp);
    const wantsNukes = gdpN >= 1500 || (n.aggressive && gdpN >= 400);
    const options = availableTechs(n)
      .filter((t) => wantsNukes || !RESTRICTED_START_TECHS.includes(t.id))
      .sort((a, b) => researchCost(state, a) - researchCost(state, b));
    if (options.length) startResearch(n, pick(state.rng, options.slice(0, 3)).id);
  }
  if (n.researching && !TECH_BY_ID[n.researching]) n.researching = null;
}

function chooseBuilding(state: GameState, n: Nation, cities: City[], atWarNow: boolean): { city: City; id: BuildingId } | null {
  const wishes: BuildingId[] = ['factory', 'factory', 'railway', 'airbase', 'port', 'research_lab', 'housing'];
  if (!cities.some((c) => c.buildings.military_factory)) wishes.unshift('military_factory');
  if (atWarNow) wishes.push('military_factory', 'bunker');
  if (n.stats.avgCrime > 35) wishes.unshift('police_station');
  if (n.stability < 45) wishes.push('hospital');
  const city = pick(state.rng, cities.slice(0, Math.max(1, Math.ceil(cities.length / 2))));
  const id = pick(state.rng, wishes);
  return buildingBlockReason(city, id) ? null : { city, id };
}

function desiredArmy(state: GameState, n: Nation, atWarNow: boolean) {
  const gdpN = normalizedGdp(state, n.stats.gdp);
  return clamp(Math.round(Math.sqrt(gdpN) * 0.3 * (atWarNow ? 1.8 : 1) * (n.aggressive ? 1.3 : 1)), 1, 60);
}

function chooseUnit(state: GameState, n: Nation, city: City, atWarNow: boolean, units: Unit[]): UnitTypeId | null {
  const ok = (t: UnitTypeId) => !unitBlockReason(n, city, t);
  const navy = units.filter((u) => UNITS[u.type].domain === 'sea').length;
  const air = units.filter((u) => UNITS[u.type].domain === 'air').length;
  const roll = rand(state.rng);
  if (city.coastal && ok('destroyer') && navy < units.length * 0.15 && roll < 0.15) return pick(state.rng, (['destroyer', 'submarine'] as UnitTypeId[]).filter(ok));
  if (ok('fighter') && air < units.length * 0.15 && roll < 0.3) return ok('bomber') && chance(state.rng, 0.3) ? 'bomber' : 'fighter';
  if (atWarNow && ok('tank') && roll < 0.55) return 'tank';
  if (ok('artillery') && roll < 0.62) return 'artillery';
  return ok('infantry') ? 'infantry' : null;
}

function manageProduction(state: GameState, n: Nation) {
  const cities = citiesControlledBy(state, n.tag).sort((a, b) => b.tier - a.tier);
  if (cities.length === 0) return;
  const atWarNow = isAtAnyWar(state, n.tag);
  const units = unitsOf(state, n.tag);
  const combat = units.filter((u) => UNITS[u.type].targets.length > 0).length;
  const queued = cities.reduce((a, c) => a + c.queue.filter((q) => q.kind === 'unit').length, 0);
  const reserve = n.stats.gdp * 0.01;

  if (combat + queued < desiredArmy(state, n, atWarNow) && n.money > reserve) {
    const city = pick(state.rng, cities.slice(0, Math.max(1, Math.ceil(cities.length / 2))));
    const type = city.queue.length < 3 ? chooseUnit(state, n, city, atWarNow, units) : null;
    if (type) {
      const cost = unitCost(state, n, type);
      if (n.money - cost > reserve && n.manpower >= UNITS[type].manpower) {
        n.money -= cost;
        n.manpower -= UNITS[type].manpower;
        enqueue(city, 'unit', type, unitBuildDays(type), cost);
      }
    }
  }
  const police = units.filter((u) => UNITS[u.type].crimeReduction).length;
  if (n.stats.avgCrime > 30 && police < cities.length / 2) {
    const worst = [...cities].sort((a, b) => b.crime - a.crime)[0];
    const type: UnitTypeId = !unitBlockReason(n, worst, 'swat') ? 'swat' : 'police';
    const cost = unitCost(state, n, type);
    if (!unitBlockReason(n, worst, type) && n.money > cost * 3) {
      n.money -= cost;
      enqueue(worst, 'unit', type, unitBuildDays(type), cost);
    }
  }
  if (n.money > reserve * 3 && chance(state.rng, 0.4)) {
    const choice = chooseBuilding(state, n, cities, atWarNow);
    if (choice) {
      const cost = buildingCost(state, choice.city, choice.id);
      if (n.money - cost > reserve * 2) {
        n.money -= cost;
        enqueue(choice.city, 'building', choice.id, buildingBuildDays(choice.id), cost);
      }
    }
  }
}

function considerWar(state: GameState, n: Nation) {
  if (state.day < 30 || n.stability < 40 || n.overlord) return;
  const atWarNow = isAtAnyWar(state, n.tag);
  if (atWarNow && enemiesOf(state, n.tag).length > 1) return;
  const p = GOVERNMENTS[n.government].aggression * (n.aggressive ? 3 : 1) * DIFFICULTIES[state.difficulty].aiAggression * 0.002;
  if (!chance(state.rng, p)) return;
  const neighbors = new Set<string>();
  for (const prov of state.provinces) {
    if (prov.controller !== n.tag) continue;
    for (const id of prov.neighbors) {
      const c = state.provinces[id].controller;
      if (c && c !== n.tag) neighbors.add(c);
    }
  }
  const targets = [...neighbors]
    .map((t) => state.nations[t])
    .filter((t) => t?.alive && !areAllied(state, t.tag, n.tag) && !atWar(state, t.tag, n.tag) && t.stats.gdp < n.stats.gdp * 0.6 && opinionOf(state, n.tag, t.tag) < 20)
    .sort((a, b) => a.stats.gdp - b.stats.gdp);
  if (!targets.length) return;
  const target = targets[0].tag;
  if (!hasWarJustification(state, n.tag, target) && n.politicalPower >= BALANCE.justifyWarCost) {
    n.politicalPower -= BALANCE.justifyWarCost;
    justifyWarGoal(state, n.tag, target);
  } else if (n.politicalPower >= BALANCE.declareWarCost) {
    n.politicalPower -= BALANCE.declareWarCost;
    declareWar(state, n.tag, target);
  }
}

/** Candidate tiles to attack: enemy-held provinces next to friendly land, plus enemy cities. */
function attackTargets(state: GameState, n: Nation): number[] {
  const targets: number[] = [];
  for (const p of state.provinces) {
    if (!atWar(state, n.tag, p.controller)) continue;
    const front = p.neighbors.some((id) => {
      const c = state.provinces[id].controller;
      return c !== null && areAllied(state, c, n.tag);
    });
    if (front || p.cityId !== null) targets.push(p.center);
  }
  return targets;
}

function nearest(tile: number, candidates: number[], maxDistance: number) {
  let best = -1;
  let bestD = maxDistance;
  for (const c of candidates) {
    const d = tileDistance(tile, c);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function manageMilitary(state: GameState, n: Nation) {
  const units = unitsOf(state, n.tag).filter((u) => u.path.length === 0);
  if (units.length === 0) return;
  const atWarNow = isAtAnyWar(state, n.tag);
  const targets = atWarNow ? attackTargets(state, n) : [];
  const enemyUnitTiles = atWarNow ? state.units.filter((u) => atWar(state, n.tag, u.owner)).map((u) => u.tile) : [];
  const homeCities = citiesControlledBy(state, n.tag);
  const bases = computeAirbases(state);
  let searches = 0;

  for (const unit of units) {
    const def = UNITS[unit.type];
    if (searches >= MAX_PATH_SEARCHES) break;
    if (def.canLaunchMissiles && atWarNow) {
      const aim = nearest(unit.tile, enemyUnitTiles, 12);
      const cost = missileCost(state);
      if (aim >= 0 && n.money > cost * 20 && !strikeBlockReason(state, { kind: 'unit', id: unit.id }, aim, false, cost)) {
        launchStrike(state, { kind: 'unit', id: unit.id }, aim, false, cost);
      }
    }
    let goal = -1;
    if (def.crimeReduction) {
      const worst = [...homeCities].sort((a, b) => b.crime - a.crime)[0];
      if (worst && worst.tile !== unit.tile && hash01(unit.id, state.day >> 6) < 0.3) goal = worst.tile;
    } else if (def.domain === 'air') {
      const aim = atWarNow ? nearest(unit.tile, enemyUnitTiles, (def.airRange ?? 10) * 1.2) : -1;
      if (aim >= 0 && inAirRange(state, unit, bases, aim)) goal = aim;
      else if (!inAirRange(state, unit, bases)) goal = nearest(unit.tile, (bases.get(n.tag) ?? []).map((s) => s.tile), Infinity);
    } else if (def.domain === 'sea') {
      const aim = atWarNow ? nearest(unit.tile, enemyUnitTiles, 25) : -1;
      if (aim >= 0) goal = aim;
    } else if (atWarNow && targets.length) {
      goal = nearest(unit.tile, targets, 70);
    } else if (!atWarNow) {
      const p = state.world.province[unit.tile];
      const home = p >= 0 && state.provinces[p].controller === n.tag;
      if (!home && homeCities.length) goal = nearest(unit.tile, homeCities.map((c) => c.tile), Infinity);
    }
    if (goal < 0 || goal === unit.tile) continue;
    searches++;
    const path = findPath(state, unit, goal, def.domain === 'land' ? 12000 : 20000);
    if (path) unit.path = path;
  }
}

/** Desperate nuclear powers may strike back when their capital falls. */
function considerNukes(state: GameState, n: Nation) {
  if (n.nukes <= 0 || !isAtAnyWar(state, n.tag) || !hasTech(n, 'atomic_bomb')) return;
  const capital = n.capitalCity !== null ? state.cities[n.capitalCity] : undefined;
  if (!capital || state.provinces[capital.province].controller === n.tag || !chance(state.rng, 0.05)) return;
  const enemy = state.nations[pick(state.rng, enemiesOf(state, n.tag))];
  const silo = state.cities.find((c) => state.provinces[c.province].controller === n.tag && c.buildings.missile_silo);
  const aim = enemy?.capitalCity !== null && enemy ? state.cities[enemy.capitalCity] : undefined;
  if (silo && aim && !strikeBlockReason(state, { kind: 'city', id: silo.id }, aim.tile, true, 0)) {
    launchStrike(state, { kind: 'city', id: silo.id }, aim.tile, true, 0);
  }
}

export function runAI(state: GameState) {
  const interval = BALANCE.aiThinkIntervalDays;
  for (const n of aliveNations(state)) {
    if (n.tag === state.player) continue;
    const slot = Math.floor(hash01(n.tag.charCodeAt(0), n.tag.charCodeAt(1), n.tag.charCodeAt(2)) * interval);
    if ((state.day + slot) % interval !== 0) continue;
    manageEconomy(state, n);
    manageProduction(state, n);
    considerWar(state, n);
    manageMilitary(state, n);
    considerNukes(state, n);
  }
}

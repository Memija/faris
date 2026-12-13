import { clamp, colorFromString } from '../core/math';
import { createRng, randRange } from '../core/random';
import { BALANCE, CITY_TIER_POPULATION } from '../data/balance';
import type { BuildingId } from '../data/buildings';
import type { DifficultyId } from '../data/difficulty';
import { GEO_REGIONS } from '../data/geoRegions';
import { GOVERNMENTS } from '../data/governments';
import { MODERN_NATIONS } from '../data/modernNations';
import { SCENARIO_BY_ID, type ScenarioDef, type ScenarioNationDef } from '../data/scenarios';
import { RESTRICTED_START_TECHS, TECHNOLOGIES, type TechId } from '../data/technologies';
import type { GovernmentId, ScenarioId } from '../data/types';
import { normalizedGdp } from './costs';
import { recomputeModifiers } from './modifiers';
import { newNation } from './nationFactory';
import { cityDefById, cityDisplayName, hasTech } from './queries';
import { warKey } from './relations';
import { spawnInitialArmies } from './systems/army';
import { refreshAllStats } from './systems/stats';
import type { City, GameState, Nation, Province } from './types';
import { hasOceanAccess, type WorldData } from './world/generateWorld';
import { tileLat, tileLon } from '../core/grid';

const modernByCode = new Map(MODERN_NATIONS.map((n) => [n.code, n]));
const regionByCode = new Map(GEO_REGIONS.map((r) => [r.code, r]));


/** Resolves which scenario nation owns a geo region. */
function regionOwnerResolver(scenario: ScenarioDef) {
  const claims = new Map<string, string>();
  for (const n of scenario.nations) {
    const regions = n.regions ?? (modernByCode.has(n.tag) ? [n.tag] : []);
    for (const r of regions) claims.set(r, n.tag);
  }
  const resolve = (code: string, depth = 0): string | null => {
    const claimed = claims.get(code);
    if (claimed) return claimed;
    const def = regionByCode.get(code);
    if (!def || depth > 3) return null;
    if (def.owner) return resolve(def.owner, depth + 1);
    return modernByCode.has(code) ? code : null;
  };
  return resolve;
}

/** Modern sovereign of a region (for distributing modern population/GDP). */
const modernSovereign = (code: string) => regionByCode.get(code)?.owner ?? (modernByCode.has(code) ? code : null);

const inBox = (tile: number, [w, s, e, n]: readonly [number, number, number, number]) => {
  const lon = tileLon(tile);
  const lat = tileLat(tile);
  return lon >= w && lon <= e && lat >= s && lat <= n;
};

function createProvinces(data: WorldData, scenario: ScenarioDef): Province[] {
  const resolve = regionOwnerResolver(scenario);
  const provinces: Province[] = data.provinces.map((p) => {
    const owner = resolve(p.region);
    return {
      id: p.id, region: p.region, center: p.center, tileCount: p.tileCount, neighbors: p.neighbors, coastal: p.coastal,
      owner, controller: owner, population: 0, gdp: 0, cityId: null, devastation: 0,
    };
  });
  for (const o of scenario.overrides) {
    for (const p of provinces) {
      if (p.region !== o.from || !inBox(p.center, o.box)) continue;
      p.controller = o.to;
      if (!o.occupyOnly) p.owner = o.to;
    }
  }
  // Distribute modern population and GDP by province weights.
  const bySovereign = new Map<string, number[]>();
  for (const p of data.provinces) {
    const s = modernSovereign(p.region);
    if (!s) continue;
    const list = bySovereign.get(s) ?? [];
    list.push(p.id);
    bySovereign.set(s, list);
  }
  for (const [code, ids] of bySovereign) {
    const def = modernByCode.get(code);
    if (!def) continue;
    const popW = ids.reduce((a, id) => a + data.provinces[id].popWeight, 0);
    const gdpW = ids.reduce((a, id) => a + data.provinces[id].gdpWeight, 0);
    for (const id of ids) {
      provinces[id].population = (def.population * 1e6 * data.provinces[id].popWeight) / popW;
      provinces[id].gdp = (def.gdp * data.provinces[id].gdpWeight) / gdpW;
    }
  }
  return provinces;
}

/** Rescales each nation's provinces to the scenario's era. Returns population factor per nation. */
function scaleToEra(provinces: Province[], scenario: ScenarioDef, defs: Map<string, ScenarioNationDef>) {
  const popFactor = new Map<string, number>();
  const groups = new Map<string, Province[]>();
  for (const p of provinces) {
    if (!p.owner) continue;
    const list = groups.get(p.owner) ?? [];
    list.push(p);
    groups.set(p.owner, list);
  }
  for (const [tag, list] of groups) {
    const def = defs.get(tag);
    const pop = list.reduce((a, p) => a + p.population, 0) || 1;
    const gdp = list.reduce((a, p) => a + p.gdp, 0) || 1;
    const pf = def?.population ? (def.population * 1e6) / pop : scenario.popScale;
    const gf = def?.gdp ? def.gdp / gdp : scenario.gdpScale;
    for (const p of list) {
      p.population = Math.max(1000, p.population * pf);
      p.gdp = Math.max(0.001 * scenario.gdpScale, p.gdp * gf);
    }
    popFactor.set(tag, pf);
  }
  return popFactor;
}

function initialBuildings(city: City, nation: Nation, isCapital: boolean, nuclear: boolean, year: number) {
  const b: Partial<Record<BuildingId, number>> = {};
  const set = (id: BuildingId, level: number) => {
    if (level > 0) b[id] = level;
  };
  const t = city.tier;
  set('factory', Math.max(0, t - 1) + (isCapital ? 1 : 0));
  set('military_factory', t >= 3 || isCapital ? 1 : 0);
  set('railway', isCapital ? 2 : t >= 2 ? 1 : 0);
  set('barracks', isCapital ? 2 : t >= 2 ? 1 : 0);
  set('airbase', hasTech(nation, 'aviation') && (t >= 3 || isCapital) ? 1 : 0);
  set('port', city.coastal && (t >= 2 || isCapital) ? (isCapital ? 2 : 1) : 0);
  set('research_lab', (isCapital ? 1 : 0) + (t >= 4 ? 1 : 0));
  set('police_station', t >= 2 ? 1 : 0);
  set('hospital', t >= 3 && year >= 1945 ? 1 : 0);
  set('housing', t >= 3 ? 1 : 0);
  set('missile_silo', isCapital && nuclear ? 1 : 0);
  return b;
}

const tierForPopulation = (millions: number) => {
  let tier = 1;
  for (let t = 2; t <= BALANCE.maxCityTier; t++) if (millions >= CITY_TIER_POPULATION[t]) tier = t;
  return tier;
};

function createNation(tag: string, def: ScenarioNationDef | undefined, scenario: ScenarioDef): Nation {
  const modern = modernByCode.get(tag);
  const government: GovernmentId = def?.government ?? modern?.government ?? 'authoritarian';
  const techs = TECHNOLOGIES.filter(
    (t) => t.year <= scenario.year && (!RESTRICTED_START_TECHS.includes(t.id) || tag in scenario.nuclearArsenals),
  ).map((t) => t.id as TechId);
  return newNation({
    tag,
    name: def?.name ?? modern?.name ?? tag,
    color: def?.color ?? modern?.color ?? colorFromString(tag),
    government,
    techs,
    stability: GOVERNMENTS[government].baseStability,
    nukes: scenario.nuclearArsenals[tag] ?? 0,
    overlord: def?.overlord ?? null,
    aggressive: def?.aggressive ?? false,
  });
}

export function createGame(data: WorldData, scenarioId: ScenarioId, difficulty: DifficultyId = 'easy', seed = Date.now()): GameState {
  const scenario = SCENARIO_BY_ID[scenarioId];
  const defs = new Map(scenario.nations.map((n) => [n.tag, n]));
  const provinces = createProvinces(data, scenario);
  const popFactor = scaleToEra(provinces, scenario, defs);

  const state: GameState = {
    scenario: scenarioId,
    difficulty,
    startTime: Date.parse(`${scenario.startDate}T00:00:00Z`),
    day: 0,
    costScale: scenario.gdpScale,
    popScale: scenario.popScale,
    world: data.world,
    provinces,
    cities: [],
    units: [],
    nations: {},
    wars: new Set(),
    player: null,
    rng: createRng(seed),
    nextId: 1,
    events: [],
    projectiles: [],
    explosions: [],
    fallout: new Map(),
    disasters: [],
    lastPlayerDisasterDay: -999,
    peaceOffers: [],
    territoryVersion: 0,
    unitsByTile: new Map(),
    gameOver: false,
  };

  for (const p of provinces) {
    for (const tag of [p.owner, p.controller]) {
      if (tag && !state.nations[tag]) state.nations[tag] = createNation(tag, defs.get(tag), scenario);
    }
  }

  // Cities
  for (const layout of data.provinces) {
    if (!layout.cityDefId) continue;
    const def = cityDefById.get(layout.cityDefId);
    const province = provinces[layout.id];
    if (!def || !province.owner) continue;
    const city: City = {
      id: state.cities.length,
      defId: def.id,
      name: cityDisplayName(state, def.id),
      tile: layout.center,
      province: layout.id,
      tier: tierForPopulation(def.population * (popFactor.get(province.owner) ?? 1)),
      buildings: {},
      crime: 15,
      queue: [],
      coastal: hasOceanAccess(data.world, layout.center),
    };
    province.cityId = city.id;
    state.cities.push(city);
  }

  // Capitals, buildings, diplomacy
  for (const nation of Object.values(state.nations)) {
    const preferred = defs.get(nation.tag)?.capital ?? modernByCode.get(nation.tag)?.capital;
    const owned = state.cities.filter((c) => provinces[c.province].owner === nation.tag);
    const capital = owned.find((c) => c.defId === preferred) ?? [...owned].sort((a, b) => b.tier - a.tier)[0];
    nation.capitalCity = capital?.id ?? null;
    const nuclear = nation.tag in scenario.nuclearArsenals;
    for (const city of owned) city.buildings = initialBuildings(city, nation, city === capital, nuclear, scenario.year);
    recomputeModifiers(nation);
  }
  for (const [alliance, members] of Object.entries(scenario.alliances)) {
    for (const tag of members) if (state.nations[tag]) state.nations[tag].alliance = alliance;
  }
  for (const [sideA, sideB] of scenario.wars) {
    for (const a of sideA) for (const b of sideB) if (state.nations[a] && state.nations[b]) state.wars.add(warKey(a, b));
  }
  for (const nation of Object.values(state.nations)) {
    for (const other of Object.values(state.nations)) {
      if (other === nation) continue;
      if (nation.alliance && nation.alliance === other.alliance) nation.opinion[other.tag] = 60;
      if (state.wars.has(warKey(nation.tag, other.tag))) nation.opinion[other.tag] = -80;
    }
    if (nation.aggressive && Object.keys(nation.opinion).some((t) => nation.opinion[t] === -80)) nation.laws.economy = 'war_economy';
    recomputeModifiers(nation);
  }

  const targetGdp = new Map<string, number>();
  for (const p of provinces) {
    if (p.owner) targetGdp.set(p.owner, (targetGdp.get(p.owner) ?? 0) + p.gdp);
  }

  refreshAllStats(state);
  // Calibrate base province GDP so starting totals (including initial city tiers & factories) match real era GDP.
  for (const p of provinces) {
    if (!p.owner) continue;
    const actual = state.nations[p.owner]?.stats.gdp ?? 0;
    const target = targetGdp.get(p.owner) ?? 0;
    if (actual > 0 && target > 0) p.gdp *= target / actual;
  }
  refreshAllStats(state);
  for (const nation of Object.values(state.nations)) {
    nation.money = nation.stats.gdp * BALANCE.startingMoneyShareOfGdp;
    nation.manpower = nation.stats.manpowerCap * 0.6;
    nation.stability = clamp(nation.stats.stabilityTarget + randRange(state.rng, -4, 4), 5, 95);
    for (const city of state.cities) {
      if (provinces[city.province].owner === nation.tag) city.crime = clamp(8 + city.tier * 4 + (60 - nation.stability) * 0.3, 2, 80);
    }
    if (normalizedGdp(state, nation.stats.gdp) <= 0) nation.alive = false;
  }
  spawnInitialArmies(state);
  refreshAllStats(state);
  return state;
}

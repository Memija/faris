import { BALANCE } from '../../data/balance';
import { DIFFICULTIES } from '../../data/difficulty';
import { getModifier } from '../modifiers';
import { normalizedGdp, unitUpkeep } from '../costs';
import { emptyStats } from '../nationFactory';
import { cityEffect } from '../queries';
import type { City, GameState, Nation, Province } from '../types';
import { computeGdpGrowth } from './economy';
import { computeStabilityTarget } from './stability';

/** Yearly economic output of a province (billions). */
export function provinceOutput(state: GameState, p: Province): number {
  let output = p.gdp * (1 - p.devastation);
  const city: City | undefined = p.cityId !== null ? state.cities[p.cityId] : undefined;
  if (city) {
    output *= 1 + BALANCE.cityTierGdpBonus * (city.tier - 1) + cityEffect(city, 'gdp');
    output *= 1 - city.crime / 250;
  }
  return output;
}

export const interestRate = (nation: Nation) =>
  BALANCE.interestRateBase + Math.max(0, nation.debt / Math.max(nation.stats.gdp, 0.0001) - 0.6) * 0.04;

export function researchPerDay(state: GameState, nation: Nation, labPoints: number) {
  const base = BALANCE.researchBase + Math.sqrt(Math.max(0, normalizedGdp(state, nation.stats.gdp))) * BALANCE.researchGdpFactor + labPoints;
  return base * (1 + getModifier(nation, 'research')) * (0.5 + nation.stability / 100);
}

/** Recomputes every nation's cached statistics from provinces, cities and units. */
export function refreshAllStats(state: GameState) {
  const nations = state.nations;
  const labs = new Map<string, number>();
  const manpowerBonus = new Map<string, number>();
  const crimeSum = new Map<string, number>();
  for (const n of Object.values(nations)) n.stats = { ...emptyStats(), stabilityTarget: n.stats.stabilityTarget };

  for (const p of state.provinces) {
    const owner = p.owner ? nations[p.owner] : undefined;
    const controller = p.controller ? nations[p.controller] : undefined;
    if (owner) {
      owner.stats.ownedProvinces++;
      owner.stats.population += p.population;
      if (p.controller !== p.owner) owner.stats.occupiedProvinces++;
    }
    if (!controller) continue;
    controller.stats.provinces++;
    const out = provinceOutput(state, p);
    controller.stats.gdp += p.owner === p.controller ? out : out * BALANCE.occupiedGdpShareForController;
    const city = p.cityId !== null ? state.cities[p.cityId] : undefined;
    if (city) {
      controller.stats.cities++;
      labs.set(controller.tag, (labs.get(controller.tag) ?? 0) + cityEffect(city, 'research'));
      manpowerBonus.set(controller.tag, (manpowerBonus.get(controller.tag) ?? 0) + cityEffect(city, 'manpower'));
      crimeSum.set(controller.tag, (crimeSum.get(controller.tag) ?? 0) + city.crime);
    }
  }
  for (const u of state.units) {
    const n = nations[u.owner];
    if (!n) continue;
    n.stats.unitCount++;
    n.stats.militaryUpkeep += unitUpkeep(state, u.type);
  }
  const diff = DIFFICULTIES[state.difficulty];
  for (const n of Object.values(nations)) {
    if (!n.alive) continue;
    const isPlayer = n.tag === state.player;
    const s = n.stats;
    s.avgCrime = s.cities ? (crimeSum.get(n.tag) ?? 0) / s.cities : 0;
    s.income = s.gdp * n.taxRate * (1 + getModifier(n, 'taxEfficiency')) * (isPlayer ? diff.playerIncome : diff.aiIncome);
    s.civilianSpending = s.gdp * Math.max(0.05, BALANCE.baseCivilianSpending + getModifier(n, 'civilianSpending'));
    s.interest = n.debt * interestRate(n);
    s.researchPerDay = researchPerDay(state, n, labs.get(n.tag) ?? 0) * (isPlayer ? diff.playerResearch : 1);
    s.politicalPowerPerDay =
      Math.max(0.5, (BALANCE.politicalPowerBasePerDay + getModifier(n, 'politicalPower')) * (0.6 + (n.stability / 100) * 0.8)) *
      (isPlayer ? diff.playerPp : 1);
    const avgBonus = s.cities ? (manpowerBonus.get(n.tag) ?? 0) / s.cities : 0;
    s.manpowerCap = s.population * Math.max(0.005, getModifier(n, 'manpowerRate')) * (1 + avgBonus);
    s.gdpGrowth = computeGdpGrowth(state, n);
    s.stabilityTarget = computeStabilityTarget(state, n);
  }
  // Puppets pay tribute to their overlords
  for (const n of Object.values(nations)) {
    if (!n.alive || !n.overlord || !nations[n.overlord]?.alive) continue;
    const tribute = n.stats.income * BALANCE.puppetTributeShare;
    n.stats.tribute -= tribute;
    nations[n.overlord].stats.tribute += tribute;
  }
}

import { clamp } from '../../core/math';
import { BALANCE } from '../../data/balance';
import { logEvent } from '../events';
import { getModifier } from '../modifiers';
import { aliveNations } from '../queries';
import { isAtAnyWar } from '../relations';
import type { GameState, Nation } from '../types';

/** Net yearly budget balance. */
export const netBudget = (n: Nation) =>
  n.stats.income - n.stats.civilianSpending - n.stats.militaryUpkeep - n.stats.interest + n.stats.tribute;

const activeBoost = (state: GameState, n: Nation) =>
  n.gdpBoosts.reduce((acc, b) => (b.untilDay > state.day ? acc + b.value : acc), 0);

/** Yearly GDP growth in percent. */
export function computeGdpGrowth(state: GameState, n: Nation): number {
  const debtRatio = n.debt / Math.max(n.stats.gdp, 0.0001);
  let g = BALANCE.baseGdpGrowth + getModifier(n, 'gdpGrowth') + activeBoost(state, n);
  g += (n.stability - 50) * 0.04;
  g -= Math.max(0, n.inflation - 5) * 0.3;
  g -= Math.max(0, n.unemployment - 6) * 0.15;
  g -= Math.max(0, debtRatio - 1) * 1.5;
  if (isAtAnyWar(state, n.tag)) g -= BALANCE.warGdpGrowthPenalty;
  return clamp(g, -15, 12);
}

export function dailyEconomy(state: GameState) {
  for (const n of aliveNations(state)) {
    n.money += netBudget(n) / 365;
    if (n.money < 0) {
      // Deficits are financed with debt
      n.debt += -n.money;
      n.money = 0;
    }
    n.politicalPower = Math.min(BALANCE.maxPoliticalPower, n.politicalPower + n.stats.politicalPowerPerDay);
    for (const [target, until] of Object.entries(n.justifications)) {
      if (until <= state.day) delete n.justifications[target];
    }
    if (n.nukeBuildDays > 0) {
      n.nukeBuildDays--;
      if (n.nukeBuildDays === 0) {
        n.nukes++;
        logEvent(state, `${n.name} completed a nuclear warhead (${n.nukes} total).`, 'nuke', [n.tag]);
      }
    }
  }
}

export function monthlyEconomy(state: GameState) {
  const nations = state.nations;
  for (const p of state.provinces) {
    const owner = p.owner ? nations[p.owner] : undefined;
    if (!owner) continue;
    p.gdp *= 1 + owner.stats.gdpGrowth / 1200;
    const popGrowth = BALANCE.basePopulationGrowth + getModifier(owner, 'populationGrowth') - (isAtAnyWar(state, owner.tag) ? 0.4 : 0);
    p.population *= 1 + popGrowth / 1200;
    p.devastation *= 0.95;
  }
  for (const n of aliveNations(state)) {
    const debtRatio = n.debt / Math.max(n.stats.gdp, 0.0001);
    const atWar = isAtAnyWar(state, n.tag);
    const inflationTarget = BALANCE.baseInflation + getModifier(n, 'inflation') + Math.max(0, debtRatio - 0.6) * 4 + (atWar ? 1.5 : 0);
    n.inflation += (inflationTarget - n.inflation) * 0.08;
    const unemploymentTarget =
      5 + (50 - n.stability) * 0.08 + Math.max(0, -n.stats.gdpGrowth) * 1.5 - (n.laws.economy === 'war_economy' ? 2 : 0);
    n.unemployment = clamp(n.unemployment + (unemploymentTarget - n.unemployment) * 0.1, 1, 40);
    n.manpower = Math.min(n.stats.manpowerCap, n.manpower + n.stats.manpowerCap * BALANCE.manpowerRegenPerMonth);
    n.gdpBoosts = n.gdpBoosts.filter((b) => b.untilDay > state.day);
  }
}

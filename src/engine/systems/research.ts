import { BALANCE } from '../../data/balance';
import { TECHNOLOGIES, TECH_BY_ID, type TechDef, type TechId } from '../../data/technologies';
import { logEvent } from '../events';
import { recomputeModifiers } from '../modifiers';
import { aliveNations, currentYear, hasTech } from '../queries';
import type { GameState, Nation } from '../types';

/** Researching ahead of history is more expensive. */
export function researchCost(state: GameState, tech: TechDef): number {
  const yearsAhead = Math.max(0, tech.year - currentYear(state));
  return tech.cost * (1 + yearsAhead * BALANCE.aheadOfTimePenaltyPerYear);
}

export const canResearch = (nation: Nation, tech: TechDef) =>
  !hasTech(nation, tech.id) && tech.requires.every((r) => hasTech(nation, r));

export const availableTechs = (nation: Nation) => TECHNOLOGIES.filter((t) => canResearch(nation, t));

export function startResearch(nation: Nation, techId: TechId) {
  if (nation.researching !== techId) nation.researchProgress = 0;
  nation.researching = techId;
}

export function dailyResearch(state: GameState) {
  for (const n of aliveNations(state)) {
    if (!n.researching) continue;
    const tech = TECH_BY_ID[n.researching];
    n.researchProgress += n.stats.researchPerDay;
    if (n.researchProgress < researchCost(state, tech)) continue;
    n.techs.push(tech.id);
    n.researching = null;
    n.researchProgress = 0;
    recomputeModifiers(n);
    logEvent(state, `🔬 ${n.name} researched ${tech.name}.`, 'good', [n.tag]);
  }
}

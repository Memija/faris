import { clamp } from '../../core/math';
import { randRange } from '../../core/random';
import type { DecisionDef } from '../../data/decisions';
import { FORMABLES, type FormableDef } from '../../data/formables';
import { logEvent } from '../events';
import { recomputeModifiers } from '../modifiers';
import { citiesControlledBy, cityDisplayName } from '../queries';
import { isAtAnyWar } from '../relations';
import type { GameState, Nation } from '../types';

/** Why a decision cannot be taken now, or null. */
export function decisionBlockReason(state: GameState, n: Nation, d: DecisionDef): string | null {
  const ready = n.decisionCooldowns[d.id] ?? 0;
  if (ready > state.day) return `Available in ${Math.ceil(ready - state.day)} days`;
  const r = d.requires;
  if (r?.governments && !r.governments.includes(n.government)) return 'Wrong government type';
  if (r?.notGovernment === n.government) return 'Already this government';
  if (r?.minDebt && n.debt < r.minDebt * n.stats.gdp) return 'Not enough debt';
  if (r?.atWar && !isAtAnyWar(state, n.tag)) return 'Requires war';
  if ((d.effects.money ?? 0) < 0 && n.money < -(d.effects.money ?? 0) * n.stats.gdp) return 'Not enough money';
  return null;
}

/** Applies a decision's declarative effects. */
export function applyDecision(state: GameState, n: Nation, d: DecisionDef) {
  const e = d.effects;
  const gdp = n.stats.gdp;
  n.money += (e.money ?? 0) * gdp;
  n.debt = Math.max(0, n.debt + (e.debt ?? 0) * gdp);
  n.inflation += e.inflation ?? 0;
  n.warSupport = clamp(n.warSupport + (e.warSupport ?? 0), 0, 100);
  const stability = e.stabilityByGovernment?.[n.government] ?? e.stability ?? (e.stabilityRange ? randRange(state.rng, ...e.stabilityRange) : 0);
  n.stability = clamp(n.stability + stability, 0, 100);
  if (e.crimeMultiplier) {
    for (const city of state.cities) if (state.provinces[city.province].controller === n.tag) city.crime = clamp(city.crime * e.crimeMultiplier, 0, 100);
  }
  if (e.gdpBoost) n.gdpBoosts.push({ value: e.gdpBoost.value, untilDay: state.day + e.gdpBoost.days });
  if (e.setGovernment) {
    n.government = e.setGovernment;
    recomputeModifiers(n);
  }
  n.decisionCooldowns[d.id] = state.day + d.cooldownDays;
  logEvent(state, `${d.icon} ${n.name}: ${d.name}.`, stability < 0 ? 'danger' : 'info', [n.tag]);
}

export interface FormableProgress {
  def: FormableDef;
  controlled: string[];
  missing: string[];
  needed: number;
  canForm: boolean;
}

export function formableProgress(state: GameState, n: Nation): FormableProgress[] {
  const owned = new Set(citiesControlledBy(state, n.tag).map((c) => c.defId));
  const origin = n.rebelOf ?? n.tag;
  return FORMABLES.filter((f) => f.from.includes(origin) && n.formable !== f.id).map((def) => {
    const controlled = def.requiredCities.filter((c) => owned.has(c));
    const needed = def.minCities ?? def.requiredCities.length;
    return {
      def,
      controlled,
      missing: def.requiredCities.filter((c) => !owned.has(c)).map((c) => cityDisplayName(state, c)),
      needed,
      canForm: controlled.length >= needed,
    };
  });
}

export function formNation(state: GameState, n: Nation, def: FormableDef) {
  const oldName = n.name;
  n.name = def.name;
  n.color = def.color;
  n.formable = def.id;
  if (def.government) n.government = def.government;
  n.stability = clamp(n.stability + 10, 0, 100);
  recomputeModifiers(n);
  state.territoryVersion++;
  logEvent(state, `👑 ${oldName} has proclaimed the ${def.name}!`, 'good', [n.tag]);
}

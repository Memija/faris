import { FORMABLES } from '../data/formables';
import { GOVERNMENTS } from '../data/governments';
import { DISLIKED_LAW_PERMANENT, LAWS } from '../data/laws';
import { TECH_BY_ID } from '../data/technologies';
import type { ModifierKey, Modifiers } from '../data/types';
import type { Nation } from './types';

function addInto(target: Modifiers, source: Modifiers | undefined) {
  if (!source) return;
  for (const key of Object.keys(source) as ModifierKey[]) target[key] = (target[key] ?? 0) + (source[key] ?? 0);
}

/**
 * The ONLY place where modifiers are summed. Call after changing techs, laws,
 * government or formable state.
 */
export function recomputeModifiers(nation: Nation) {
  const mods: Modifiers = {};
  addInto(mods, GOVERNMENTS[nation.government].modifiers);
  for (const lawId of Object.values(nation.laws)) {
    const law = LAWS[lawId];
    addInto(mods, law.modifiers);
    if (law.disliked?.includes(nation.government)) addInto(mods, { stability: DISLIKED_LAW_PERMANENT });
  }
  for (const tech of nation.techs) addInto(mods, TECH_BY_ID[tech].modifiers);
  if (nation.formable) addInto(mods, FORMABLES.find((f) => f.id === nation.formable)?.modifiers);
  nation.mods = mods;
}

export const getModifier = (nation: Nation, key: ModifierKey) => nation.mods[key] ?? 0;

/** Sum of several modifier keys (e.g. a tank's landAttack + armorAttack). */
export const sumModifiers = (nation: Nation, keys: readonly ModifierKey[]) =>
  keys.reduce((acc, key) => acc + getModifier(nation, key), 0);

import type { GameState, Nation } from './types';

export const warKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export const atWar = (state: GameState, a: string | null, b: string | null) =>
  !!a && !!b && a !== b && state.wars.has(warKey(a, b));

/** Same alliance, or overlord/puppet of each other. */
export function areAllied(state: GameState, a: string, b: string): boolean {
  if (a === b) return true;
  const na = state.nations[a];
  const nb = state.nations[b];
  if (!na || !nb) return false;
  if (na.overlord === b || nb.overlord === a) return true;
  if (na.overlord && na.overlord === nb.overlord) return true;
  return !!na.alliance && na.alliance === nb.alliance;
}

/** Can units of `tag` enter land controlled by `controller`? */
export const hasAccess = (state: GameState, tag: string, controller: string | null) =>
  controller === null || controller === tag || areAllied(state, tag, controller) || atWar(state, tag, controller);

export function enemiesOf(state: GameState, tag: string): string[] {
  const result: string[] = [];
  for (const key of state.wars) {
    const [a, b] = key.split('|');
    if (a === tag) result.push(b);
    else if (b === tag) result.push(a);
  }
  return result;
}

export const isAtAnyWar = (state: GameState, tag: string) => enemiesOf(state, tag).length > 0;

/** Nations that automatically join `tag`'s wars: puppets, overlord, alliance members. */
export function warCoalition(state: GameState, tag: string): Nation[] {
  return Object.values(state.nations).filter((n) => n.alive && n.tag !== tag && areAllied(state, n.tag, tag));
}

export function changeOpinion(state: GameState, of: string, towards: string, delta: number) {
  const nation = state.nations[of];
  if (!nation) return;
  nation.opinion[towards] = Math.max(-100, Math.min(100, (nation.opinion[towards] ?? 0) + delta));
}

export const opinionOf = (state: GameState, of: string, towards: string) => state.nations[of]?.opinion[towards] ?? 0;

import { logEvent } from '../events';
import { cityDisplayName } from '../queries';
import { areAllied, warKey } from '../relations';
import type { GameState, Province } from '../types';

const markDirty = (state: GameState) => {
  state.territoryVersion++;
};

/** Changes who controls (occupies) a province. Handles city capture side effects. */
export function setController(state: GameState, p: Province, tag: string | null) {
  if (p.controller === tag) return;
  const previous = p.controller;
  p.controller = tag;
  p.devastation = Math.min(1, p.devastation + 0.1);
  markDirty(state);
  if (p.cityId === null) return;
  const city = state.cities[p.cityId];
  for (const item of city.queue) {
    if (previous && state.nations[previous]) state.nations[previous].money += item.paid * 0.5;
  }
  city.queue = [];
  city.crime = Math.min(100, city.crime + 15);
  if (!tag || !previous) return;
  const captor = state.nations[tag];
  const loser = state.nations[previous];
  const isCapital = loser?.capitalCity === city.id;
  logEvent(
    state,
    `${captor?.name ?? tag} captured ${cityDisplayName(state, city.defId)}${isCapital ? ` – the capital of ${loser?.name}!` : ''}`,
    isCapital ? 'danger' : 'war',
    [tag, previous],
    city.tile,
  );
  if (loser) loser.stability = Math.max(0, loser.stability - (isCapital ? 10 : 1.5));
}

/** Gives a province fully (owner + controller) to a nation. */
export function transferProvince(state: GameState, p: Province, tag: string | null) {
  p.owner = tag;
  setController(state, p, tag);
  markDirty(state);
}

/** Returns all occupied provinces between two nations to their owners. */
export function returnOccupations(state: GameState, a: string, b: string) {
  for (const p of state.provinces) {
    if ((p.owner === a && p.controller === b) || (p.owner === b && p.controller === a)) setController(state, p, p.owner);
  }
}

/** Liberating a friendly province returns it to its owner instead of the captor. */
export function captureProvince(state: GameState, p: Province, captor: string) {
  const newController = p.owner && p.owner !== p.controller && areAllied(state, p.owner, captor) ? p.owner : captor;
  setController(state, p, newController);
}

export function killNation(state: GameState, tag: string, reason: string) {
  const nation = state.nations[tag];
  if (!nation || !nation.alive) return;
  nation.alive = false;
  state.units = state.units.filter((u) => u.owner !== tag);
  for (const key of [...state.wars]) if (key.split('|').includes(tag)) state.wars.delete(key);
  state.peaceOffers = state.peaceOffers.filter((o) => o.from !== tag && o.to !== tag);
  for (const p of state.provinces) {
    if (p.controller === tag) setController(state, p, p.owner === tag ? null : p.owner);
  }
  for (const n of Object.values(state.nations)) if (n.overlord === tag) n.overlord = null;
  logEvent(state, `${nation.name} ${reason}.`, 'danger', [tag]);
  if (state.player === tag) state.gameOver = true;
  markDirty(state);
}

/** Kills nations that no longer own any province. */
export function cleanupDeadNations(state: GameState) {
  const owners = new Set<string>();
  for (const p of state.provinces) if (p.owner) owners.add(p.owner);
  for (const n of Object.values(state.nations)) if (n.alive && !owners.has(n.tag)) killNation(state, n.tag, 'has ceased to exist');
}

/** Annex every province owned by `loser`. */
export function annexNation(state: GameState, winner: string, loser: string) {
  for (const p of state.provinces) {
    if (p.owner === loser) transferProvince(state, p, winner);
    else if (p.controller === loser) setController(state, p, p.owner);
  }
  // Loser's units are disbanded, their wars end.
  state.units = state.units.filter((u) => u.owner !== loser);
  const loserNation = state.nations[loser];
  if (loserNation) killNation(state, loser, `was annexed by ${state.nations[winner]?.name ?? winner}`);
}

/** A nation is fully occupied when it controls none of its cities or ≤15% of its provinces. */
export function isFullyOccupied(state: GameState, tag: string): boolean {
  let owned = 0;
  let controlled = 0;
  let ownedCities = 0;
  let controlledCities = 0;
  for (const p of state.provinces) {
    if (p.owner !== tag) continue;
    owned++;
    if (p.controller === tag) controlled++;
    if (p.cityId !== null) {
      ownedCities++;
      if (p.controller === tag) controlledCities++;
    }
  }
  if (owned === 0) return true;
  return (ownedCities > 0 && controlledCities === 0) || controlled / owned <= 0.15;
}

/**
 * War score of `winner` against `loser`: share (0..100) of the loser's population
 * occupied by the winner's side minus the share of the winner occupied by the loser.
 */
export function warScore(state: GameState, winner: string, loser: string): number {
  let loserPop = 0;
  let loserOccupied = 0;
  let winnerPop = 0;
  let winnerOccupied = 0;
  for (const p of state.provinces) {
    if (p.owner === loser) {
      loserPop += p.population;
      if (p.controller && p.controller !== loser && (p.controller === winner || areAllied(state, p.controller, winner))) loserOccupied += p.population;
    } else if (p.owner === winner) {
      winnerPop += p.population;
      if (p.controller && p.controller !== winner && (p.controller === loser || areAllied(state, p.controller, loser))) winnerOccupied += p.population;
    }
  }
  const a = loserPop ? loserOccupied / loserPop : 0;
  const b = winnerPop ? winnerOccupied / winnerPop : 0;
  return Math.round((a - b) * 100);
}

export const warExists = (state: GameState, a: string, b: string) => state.wars.has(warKey(a, b));

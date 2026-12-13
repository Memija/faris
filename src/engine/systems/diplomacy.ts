import { chance } from '../../core/random';
import { BALANCE } from '../../data/balance';
import { GOVERNMENTS } from '../../data/governments';
import { logEvent } from '../events';
import { aliveNations, capitalOf } from '../queries';
import { areAllied, atWar, changeOpinion, enemiesOf, hasAccess, opinionOf, warCoalition, warKey } from '../relations';
import type { GameState, PeaceOffer, PeaceTerm } from '../types';
import { annexNation, isFullyOccupied, returnOccupations, setController, warScore } from './territory';

export const PEACE_TERM_LABELS: Record<PeaceTerm, string> = {
  white_peace: 'White Peace',
  take_occupied: 'Take Occupied Land',
  puppet: 'Make Puppet',
  annex: 'Annex Completely',
};

/** Has `attacker` explicitly justified a war goal on `target`? */
export const hasWarJustification = (state: GameState, attacker: string, target: string) =>
  (state.nations[attacker]?.justifications[target] ?? 0) > state.day;

/** Is declaring war on `target` justified (war goal, mutual hostility, or defending allies)? */
export function isJustified(state: GameState, attacker: string, target: string) {
  return (
    hasWarJustification(state, attacker, target) ||
    opinionOf(state, target, attacker) <= -40 ||
    enemiesOf(state, target).some((e) => areAllied(state, e, attacker))
  );
}

/** Creates an explicit war justification (removes stability penalty on war declaration). */
export function justifyWarGoal(state: GameState, attacker: string, target: string) {
  const a = state.nations[attacker];
  const t = state.nations[target];
  if (!a || !t) return;
  a.justifications[target] = state.day + BALANCE.justifyWarValidDays;
  changeOpinion(state, target, attacker, -25);
  logEvent(
    state,
    `📜 ${a.name} justified a war goal against ${t.name}!`,
    'war',
    [attacker, target],
    t.capitalCity !== null ? state.cities[t.capitalCity].tile : undefined,
  );
}

export function declareWar(state: GameState, attacker: string, target: string) {
  const a = state.nations[attacker];
  const t = state.nations[target];
  if (!a || !t || attacker === target) return;
  if (a.alliance && a.alliance === t.alliance) {
    logEvent(state, `${a.name} left the ${a.alliance}.`, 'war', [attacker]);
    a.alliance = null;
  }
  if (t.overlord === attacker) t.overlord = null;
  if (a.overlord === target) a.overlord = null;

  const justified = isJustified(state, attacker, target);
  delete a.justifications[target];
  const sideA = [a, ...warCoalition(state, attacker)].filter((n) => !areAllied(state, n.tag, target));
  const sideB = [t, ...warCoalition(state, target)].filter((n) => !areAllied(state, n.tag, attacker));
  for (const x of sideA) {
    for (const y of sideB) {
      if (x.tag === y.tag || state.wars.has(warKey(x.tag, y.tag))) continue;
      state.wars.add(warKey(x.tag, y.tag));
      changeOpinion(state, y.tag, x.tag, -60);
      changeOpinion(state, x.tag, y.tag, -40);
    }
  }
  if (!justified) {
    a.stability = Math.max(0, a.stability - GOVERNMENTS[a.government].warDeclarationPenalty);
    for (const n of aliveNations(state)) if (n.tag !== attacker) changeOpinion(state, n.tag, attacker, -8);
  }
  const allies = sideB.length - 1;
  logEvent(
    state,
    `⚔️ ${a.name} declared war on ${t.name}${allies > 0 ? ` (+${allies} allies join the defense)` : ''}.`,
    'war',
    [attacker, target, ...sideB.map((n) => n.tag)],
    t.capitalCity !== null ? state.cities[t.capitalCity].tile : undefined,
  );
}

/** Units standing where they no longer have access are sent home. */
function evictUnits(state: GameState) {
  for (const u of state.units) {
    const p = state.world.province[u.tile];
    if (p < 0) continue;
    const controller = state.provinces[p].controller;
    if (hasAccess(state, u.owner, controller)) continue;
    const capital = state.nations[u.owner] ? capitalOf(state, state.nations[u.owner]) : undefined;
    if (capital) {
      u.tile = capital.tile;
      u.path = [];
      u.progress = 0;
    } else u.hp = 0;
  }
  state.units = state.units.filter((u) => u.hp > 0);
}

export function makePeace(state: GameState, a: string, b: string, term: PeaceTerm, winner: string | null) {
  state.wars.delete(warKey(a, b));
  state.peaceOffers = state.peaceOffers.filter((o) => !((o.from === a && o.to === b) || (o.from === b && o.to === a)));
  const loser = winner === a ? b : winner === b ? a : null;
  const nw = winner ? state.nations[winner] : undefined;
  const nl = loser ? state.nations[loser] : undefined;
  if (term === 'annex' && winner && loser) {
    annexNation(state, winner, loser);
  } else if (term === 'take_occupied' && winner && loser) {
    for (const p of state.provinces) {
      if (p.owner === loser && p.controller === winner) {
        p.owner = winner;
        state.territoryVersion++;
      }
    }
    returnOccupations(state, a, b);
  } else {
    returnOccupations(state, a, b);
    if (term === 'puppet' && nw && nl) {
      nl.overlord = winner;
      nl.alliance = null;
      for (const enemy of enemiesOf(state, nl.tag)) {
        state.wars.delete(warKey(nl.tag, enemy));
        returnOccupations(state, nl.tag, enemy);
      }
    }
  }
  // Provinces still controlled by a nation that is no longer at war with the owner revert.
  for (const p of state.provinces) {
    if (p.owner && p.controller && p.owner !== p.controller && !atWar(state, p.owner, p.controller) && !areAllied(state, p.owner, p.controller)) {
      setController(state, p, p.owner);
    }
  }
  evictUnits(state);
  const na = state.nations[a];
  const nb = state.nations[b];
  logEvent(state, `🕊️ Peace between ${na?.name ?? a} and ${nb?.name ?? b}: ${PEACE_TERM_LABELS[term]}.`, 'peace', [a, b]);
}

/** Would `receiver` accept these terms from `proposer`? */
export function acceptsPeace(state: GameState, offer: PeaceOffer): boolean {
  const loser = offer.winner === offer.from ? offer.to : offer.winner === offer.to ? offer.from : null;
  if (loser && isFullyOccupied(state, loser)) return true;
  const receiverScore = warScore(state, offer.to, offer.from);
  switch (offer.term) {
    case 'white_peace':
      return receiverScore < 15;
    case 'take_occupied':
      return offer.winner === offer.to || receiverScore <= -30;
    case 'puppet':
      return offer.winner === offer.to || receiverScore <= -70;
    case 'annex':
      return offer.winner === offer.to;
  }
}

export function proposeAlliance(state: GameState, from: string, to: string): boolean {
  const a = state.nations[from];
  const b = state.nations[to];
  if (!a || !b || atWar(state, from, to) || opinionOf(state, to, from) < 40) return false;
  if (b.alliance && a.alliance && a.alliance !== b.alliance) return false;
  const name = b.alliance ?? a.alliance ?? `${a.name}–${b.name} Pact`;
  a.alliance = name;
  b.alliance = name;
  logEvent(state, `🤝 ${a.name} and ${b.name} formed an alliance (${name}).`, 'good', [from, to]);
  return true;
}

/** Weekly AI-vs-AI peace resolution and AI peace offers to the player. */
export function weeklyDiplomacy(state: GameState) {
  for (const key of [...state.wars]) {
    const [a, b] = key.split('|');
    const playerSide = a === state.player ? a : b === state.player ? b : null;
    for (const [winner, loser] of [[a, b], [b, a]] as const) {
      if (!state.wars.has(key) || !isFullyOccupied(state, loser)) continue;
      if (loser === state.player) {
        makePeace(state, a, b, 'puppet', winner);
        logEvent(state, `Your nation capitulated and became a puppet of ${state.nations[winner]?.name}.`, 'danger', [loser]);
      } else if (winner !== playerSide) {
        const strong = state.nations[winner].stats.gdp > state.nations[loser].stats.gdp * 1.5;
        makePeace(state, a, b, strong ? 'annex' : 'puppet', winner);
      } else if (chance(state.rng, 0.25)) {
        logEvent(state, `${state.nations[loser].name} is fully occupied! Dictate peace from the Diplomacy tab.`, 'good', [winner, loser]);
      }
    }
    if (!state.wars.has(key)) continue;
    const score = warScore(state, a, b);
    if (playerSide) {
      const ai = playerSide === a ? b : a;
      const aiScore = playerSide === a ? -score : score;
      if (state.peaceOffers.some((o) => o.from === ai)) continue;
      if (aiScore <= -35 && chance(state.rng, 0.15)) {
        state.peaceOffers.push({ id: state.nextId++, from: ai, to: playerSide, winner: playerSide, term: 'take_occupied', day: state.day });
      } else if (aiScore >= 40 && chance(state.rng, 0.1)) {
        state.peaceOffers.push({ id: state.nextId++, from: ai, to: playerSide, winner: ai, term: 'take_occupied', day: state.day });
      }
    } else if (Math.abs(score) >= 45 && chance(state.rng, 0.06)) {
      makePeace(state, a, b, 'take_occupied', score > 0 ? a : b);
    } else if (Math.abs(score) < 5 && chance(state.rng, 0.004)) {
      makePeace(state, a, b, 'white_peace', null);
    }
  }
}

export function monthlyOpinionDrift(state: GameState) {
  for (const n of aliveNations(state)) {
    for (const tag of Object.keys(n.opinion)) {
      const allied = areAllied(state, n.tag, tag);
      const target = allied ? 60 : atWar(state, n.tag, tag) ? -80 : 0;
      n.opinion[tag] += (target - n.opinion[tag]) * 0.05;
    }
  }
}

import { clamp } from '../core/math';
import { BALANCE } from '../data/balance';
import { BUILDINGS, type BuildingId } from '../data/buildings';
import { DECISION_BY_ID } from '../data/decisions';
import { DIFFICULTIES } from '../data/difficulty';
import { FORMABLES } from '../data/formables';
import { GOVERNMENTS } from '../data/governments';
import { DISLIKED_LAW_SHOCK, LAWS, LAW_CHANGE_STABILITY_COST, type LawId } from '../data/laws';
import { TECH_BY_ID, type TechId } from '../data/technologies';
import type { GovernmentId } from '../data/types';
import { UNITS, type UnitTypeId } from '../data/units';
import { buildingCost, normalizedGdp, nukeCost, tierUpgradeCost, unitCost } from './costs';
import { logEvent } from './events';
import { recomputeModifiers } from './modifiers';
import { cityController, cityDisplayName, hasTech } from './queries';
import { areAllied, atWar, changeOpinion } from './relations';
import { unitBlockReason } from './systems/army';
import { applyDecision, decisionBlockReason, formableProgress, formNation } from './systems/decisions';
import { acceptsPeace, declareWar, hasWarJustification, justifyWarGoal, makePeace, PEACE_TERM_LABELS, proposeAlliance } from './systems/diplomacy';
import { relieveDisaster } from './systems/disasters';
import { findPath } from './systems/pathfinding';
import { buildingBlockReason, buildingBuildDays, enqueue, unitBuildDays } from './systems/production';
import { canResearch, startResearch } from './systems/research';
import { refreshAllStats } from './systems/stats';
import { annexNation, isFullyOccupied } from './systems/territory';
import { launchStrike, strikeBlockReason, type StrikeSource } from './systems/weapons';
import { missileCost } from './costs';
import type { GameState, Nation, PeaceTerm } from './types';

export type CommandResult = { ok: boolean; message?: string };
const ok = (message?: string): CommandResult => ({ ok: true, message });
const fail = (message: string): CommandResult => ({ ok: false, message });

/** Every command needs a living player nation. */
function withPlayer(state: GameState, fn: (n: Nation) => CommandResult): CommandResult {
  const n = state.player ? state.nations[state.player] : undefined;
  if (!n || !n.alive) return fail('No nation selected');
  return fn(n);
}

function pay(n: Nation, cost: number): boolean {
  if (n.money < cost) return false;
  n.money -= cost;
  return true;
}

export const choosePlayer = (state: GameState, tag: string, party?: GovernmentId): CommandResult => {
  const n = state.nations[tag];
  if (!n?.alive) return fail('That nation does not exist');
  state.player = tag;
  state.gameOver = false;
  if (party && party !== n.government) {
    n.government = party;
    recomputeModifiers(n);
  }
  const diff = DIFFICULTIES[state.difficulty];
  n.money *= diff.playerStartMoney;
  n.stability = clamp(n.stability + diff.playerStability, 5, 98);
  refreshAllStats(state);
  return ok(`You now lead ${n.name} (${GOVERNMENTS[n.government].name})`);
};

export const choosePoliticalParty = (state: GameState, government: GovernmentId): CommandResult =>
  withPlayer(state, (n) => {
    if (n.government === government) return fail(`Already ruled by ${GOVERNMENTS[government].name}`);
    if (n.politicalPower < BALANCE.partySwitchPpCost) return fail(`Need ${BALANCE.partySwitchPpCost} Political Power`);
    n.politicalPower -= BALANCE.partySwitchPpCost;
    n.government = government;
    n.stability = clamp(n.stability - BALANCE.partySwitchStabilityCost, 0, 100);
    recomputeModifiers(n);
    refreshAllStats(state);
    logEvent(state, `${GOVERNMENTS[government].icon} ${n.name} shifted ruling party to ${GOVERNMENTS[government].name}.`, 'info', [n.tag]);
    return ok(`Ruling party is now ${GOVERNMENTS[government].name}`);
  });

export const orderMove = (state: GameState, unitIds: number[], target: number): CommandResult =>
  withPlayer(state, (n) => {
    let moved = 0;
    for (const unit of state.units) {
      if (!unitIds.includes(unit.id) || unit.owner !== n.tag) continue;
      const path = findPath(state, unit, target);
      if (path) {
        unit.path = path;
        unit.progress = 0;
        moved++;
      }
    }
    return moved ? ok() : fail('No route to that location');
  });

export const recruitUnit = (state: GameState, cityId: number, type: UnitTypeId): CommandResult =>
  withPlayer(state, (n) => {
    const city = state.cities[cityId];
    if (!city || cityController(state, city) !== n.tag) return fail('You do not control this city');
    const reason = unitBlockReason(n, city, type);
    if (reason) return fail(reason);
    const def = UNITS[type];
    if (n.manpower < def.manpower) return fail('Not enough manpower');
    const cost = unitCost(state, n, type);
    if (!pay(n, cost)) return fail('Not enough money');
    n.manpower -= def.manpower;
    enqueue(city, 'unit', type, unitBuildDays(type), cost);
    return ok(`${def.name} queued in ${cityDisplayName(state, city.defId)}`);
  });

export const constructBuilding = (state: GameState, cityId: number, id: BuildingId): CommandResult =>
  withPlayer(state, (n) => {
    const city = state.cities[cityId];
    if (!city || cityController(state, city) !== n.tag) return fail('You do not control this city');
    const reason = buildingBlockReason(city, id);
    if (reason) return fail(reason);
    const cost = buildingCost(state, city, id);
    if (!pay(n, cost)) return fail('Not enough money');
    enqueue(city, 'building', id, buildingBuildDays(id), cost);
    return ok(`${BUILDINGS[id].name} under construction`);
  });

export const upgradeCityTier = (state: GameState, cityId: number): CommandResult =>
  withPlayer(state, (n) => {
    const city = state.cities[cityId];
    if (!city || cityController(state, city) !== n.tag) return fail('You do not control this city');
    if (city.tier + city.queue.filter((q) => q.kind === 'tier').length >= BALANCE.maxCityTier) return fail('Already at maximum tier');
    const cost = tierUpgradeCost(state, city);
    if (!pay(n, cost)) return fail('Not enough money');
    enqueue(city, 'tier', 'tier', BALANCE.tierUpgradeDays * city.tier, cost);
    return ok('City expansion started');
  });

export const cancelQueueItem = (state: GameState, cityId: number, index: number): CommandResult =>
  withPlayer(state, (n) => {
    const city = state.cities[cityId];
    const item = city?.queue[index];
    if (!item || cityController(state, city) !== n.tag) return fail('Nothing to cancel');
    city.queue.splice(index, 1);
    n.money += item.paid;
    if (item.kind === 'unit') n.manpower += UNITS[item.id as UnitTypeId].manpower;
    return ok('Cancelled and refunded');
  });

export const setTaxRate = (state: GameState, rate: number): CommandResult =>
  withPlayer(state, (n) => {
    n.taxRate = clamp(rate, 0.05, 0.6);
    refreshAllStats(state);
    return ok();
  });

export const enactLaw = (state: GameState, lawId: LawId): CommandResult =>
  withPlayer(state, (n) => {
    const law = LAWS[lawId];
    if (n.laws[law.group] === lawId) return fail('Already enacted');
    const shock = LAW_CHANGE_STABILITY_COST + (law.disliked?.includes(n.government) ? DISLIKED_LAW_SHOCK : 0);
    n.laws[law.group] = lawId;
    n.stability = clamp(n.stability - shock, 0, 100);
    recomputeModifiers(n);
    refreshAllStats(state);
    return ok(`${law.name} enacted (-${shock} stability)`);
  });

export const takeDecision = (state: GameState, id: string): CommandResult =>
  withPlayer(state, (n) => {
    const def = DECISION_BY_ID[id];
    const reason = def ? decisionBlockReason(state, n, def) : 'Unknown decision';
    if (reason) return fail(reason);
    applyDecision(state, n, def);
    refreshAllStats(state);
    return ok(def.name);
  });

export const researchTech = (state: GameState, techId: TechId): CommandResult =>
  withPlayer(state, (n) => {
    const tech = TECH_BY_ID[techId];
    if (!canResearch(n, tech)) return fail('Prerequisites missing');
    startResearch(n, techId);
    return ok(`Researching ${tech.name}`);
  });

export const justifyWar = (state: GameState, target: string): CommandResult =>
  withPlayer(state, (n) => {
    if (target === n.tag || !state.nations[target]?.alive) return fail('Invalid target');
    if (atWar(state, n.tag, target)) return fail('Already at war');
    if (state.nations[target].overlord === n.tag) return fail('Release your puppet first');
    if (hasWarJustification(state, n.tag, target)) return fail('War goal already justified');
    if (n.politicalPower < BALANCE.justifyWarCost) return fail(`Need ${BALANCE.justifyWarCost} Political Power`);
    n.politicalPower -= BALANCE.justifyWarCost;
    justifyWarGoal(state, n.tag, target);
    return ok(`War goal justified against ${state.nations[target].name} (-${BALANCE.justifyWarCost} PP)`);
  });

export const declareWarOn = (state: GameState, target: string): CommandResult =>
  withPlayer(state, (n) => {
    if (target === n.tag || !state.nations[target]?.alive) return fail('Invalid target');
    if (atWar(state, n.tag, target)) return fail('Already at war');
    if (state.nations[target].overlord === n.tag) return fail('Release your puppet first');
    if (n.politicalPower < BALANCE.declareWarCost) return fail(`Need ${BALANCE.declareWarCost} Political Power`);
    n.politicalPower -= BALANCE.declareWarCost;
    declareWar(state, n.tag, target);
    refreshAllStats(state);
    return ok(`War declared (-${BALANCE.declareWarCost} PP)`);
  });

export const sendDisasterRelief = (state: GameState, disasterId: number): CommandResult =>
  withPlayer(state, (n) => {
    const disaster = state.disasters.find((d) => d.id === disasterId && d.nationTag === n.tag);
    if (!disaster) return fail('No active disaster');
    if (disaster.relieved) return fail('Relief already deployed');
    if (n.politicalPower < BALANCE.disasterReliefPpCost) return fail(`Need ${BALANCE.disasterReliefPpCost} Political Power`);
    const cost = n.stats.gdp * BALANCE.disasterReliefGdpShare;
    if (!pay(n, cost)) return fail('Not enough money');
    n.politicalPower -= BALANCE.disasterReliefPpCost;
    relieveDisaster(state, disaster, n);
    refreshAllStats(state);
    return ok('Disaster relief deployed');
  });

export const offerPeace = (state: GameState, target: string, term: PeaceTerm): CommandResult =>
  withPlayer(state, (n) => {
    if (!atWar(state, n.tag, target)) return fail('Not at war');
    const winner = term === 'white_peace' ? null : n.tag;
    const offer = { id: 0, from: n.tag, to: target, winner, term, day: state.day };
    if (!acceptsPeace(state, offer)) return fail(`${state.nations[target].name} refuses ${PEACE_TERM_LABELS[term]}`);
    makePeace(state, n.tag, target, term, winner);
    refreshAllStats(state);
    return ok('Peace signed');
  });

export const respondToPeaceOffer = (state: GameState, offerId: number, accept: boolean): CommandResult =>
  withPlayer(state, () => {
    const offer = state.peaceOffers.find((o) => o.id === offerId);
    if (!offer) return fail('Offer expired');
    state.peaceOffers = state.peaceOffers.filter((o) => o.id !== offerId);
    if (!accept) return ok('Offer rejected');
    makePeace(state, offer.from, offer.to, offer.term, offer.winner);
    refreshAllStats(state);
    return ok('Peace signed');
  });

export const requestAlliance = (state: GameState, target: string): CommandResult =>
  withPlayer(state, (n) => (proposeAlliance(state, n.tag, target) ? ok('Alliance formed!') : fail(`${state.nations[target]?.name} declined`)));

export const improveRelations = (state: GameState, target: string): CommandResult =>
  withPlayer(state, (n) => {
    const cost = n.stats.gdp * 0.002;
    if (!pay(n, cost)) return fail('Not enough money');
    changeOpinion(state, target, n.tag, 15);
    return ok('Relations improved');
  });

export const buildNuke = (state: GameState): CommandResult =>
  withPlayer(state, (n) => {
    if (!hasTech(n, 'atomic_bomb')) return fail('Research the Atomic Bomb first');
    if (n.nukeBuildDays > 0) return fail('A warhead is already in production');
    if (!pay(n, nukeCost(state))) return fail('Not enough money');
    n.nukeBuildDays = BALANCE.nukeBuildDays;
    return ok('Warhead production started');
  });

export const launchMissile = (state: GameState, source: StrikeSource, target: number, nuclear: boolean): CommandResult =>
  withPlayer(state, () => {
    const cost = missileCost(state);
    const reason = strikeBlockReason(state, source, target, nuclear, cost);
    if (reason) return fail(reason);
    launchStrike(state, source, target, nuclear, cost);
    return ok(nuclear ? 'Nuclear missile launched' : 'Missile launched');
  });

export const proclaimNation = (state: GameState, formableId: string): CommandResult =>
  withPlayer(state, (n) => {
    const progress = formableProgress(state, n).find((f) => f.def.id === formableId);
    if (!progress?.canForm) return fail('Requirements not met');
    formNation(state, n, FORMABLES.find((f) => f.id === formableId)!);
    return ok(`Long live the ${n.name}!`);
  });

export const disbandUnits = (state: GameState, unitIds: number[]): CommandResult =>
  withPlayer(state, (n) => {
    const before = state.units.length;
    state.units = state.units.filter((u) => !(unitIds.includes(u.id) && u.owner === n.tag));
    return ok(`${before - state.units.length} unit(s) disbanded`);
  });

export const annexPuppet = (state: GameState, tag: string): CommandResult =>
  withPlayer(state, (n) => {
    const puppet = state.nations[tag];
    if (puppet?.overlord !== n.tag) return fail('Not your puppet');
    const cost = puppet.stats.gdp * 0.1;
    if (!pay(n, cost)) return fail('Not enough money');
    annexNation(state, n.tag, tag);
    n.stability = clamp(n.stability - 5, 0, 100);
    refreshAllStats(state);
    return ok(`${puppet.name} integrated`);
  });

export const releasePuppet = (state: GameState, tag: string): CommandResult =>
  withPlayer(state, (n) => {
    const puppet = state.nations[tag];
    if (puppet?.overlord !== n.tag) return fail('Not your puppet');
    puppet.overlord = null;
    changeOpinion(state, tag, n.tag, 30);
    logEvent(state, `${puppet.name} was released.`, 'peace', [n.tag, tag]);
    return ok();
  });

/** Helpers the UI uses to describe options without duplicating rules. */
export const peaceAvailability = (state: GameState, target: string) => ({
  fullyOccupied: isFullyOccupied(state, target),
  allied: state.player ? areAllied(state, state.player, target) : false,
  atWar: state.player ? atWar(state, state.player, target) : false,
});

export const relativePower = (state: GameState, tag: string) => normalizedGdp(state, state.nations[tag]?.stats.gdp ?? 0);

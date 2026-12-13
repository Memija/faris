import { neighbors8, tileDistance, tilesInRadius } from '../../core/grid';
import { pick, randRange } from '../../core/random';
import { BALANCE } from '../../data/balance';
import { BIOMES, BIOME_ORDER } from '../../data/biomes';
import { DIFFICULTIES } from '../../data/difficulty';
import { UNITS, type Domain } from '../../data/units';
import { logEvent } from '../events';
import { sumModifiers } from '../modifiers';
import { cityEffect, cityOfProvince, provinceAt } from '../queries';
import { areAllied, atWar } from '../relations';
import type { GameState, Unit } from '../types';
import { isEmbarked, rebuildUnitIndex } from './movement';
import { isSnowy } from './seasons';

const targetDomain = (state: GameState, u: Unit): Domain => (isEmbarked(state, u) ? 'sea' : UNITS[u.type].domain);

const difficultyCombat = (state: GameState, owner: string) =>
  owner === state.player ? DIFFICULTIES[state.difficulty].playerCombat : DIFFICULTIES[state.difficulty].aiCombat;

function defenseOf(state: GameState, target: Unit): number {
  const def = UNITS[target.type];
  const nation = state.nations[target.owner];
  let value = def.defense * (1 + (nation ? sumModifiers(nation, def.defenseModifiers) : 0)) * difficultyCombat(state, target.owner);
  if (isEmbarked(state, target)) return value * BALANCE.embarkedDefenseFactor;
  if (def.domain === 'land') {
    value *= 1 + BIOMES[BIOME_ORDER[state.world.biome[target.tile]]].defense;
    const province = provinceAt(state, target.tile);
    const city = cityOfProvince(state, province);
    if (city && province?.controller === target.owner) value *= 1 + (city.buildings.bunker ?? 0) * BALANCE.bunkerDefensePerLevel;
  }
  return value;
}

function attackOf(state: GameState, attacker: Unit): number {
  const def = UNITS[attacker.type];
  const nation = state.nations[attacker.owner];
  return (
    def.attack *
    (1 + (nation ? sumModifiers(nation, def.attackModifiers) : 0)) *
    difficultyCombat(state, attacker.owner) *
    (0.5 + attacker.hp / 200) *
    (1 + attacker.experience / 200)
  );
}

function tilesInRange(tile: number, range: number): number[] {
  return range <= 1 ? [tile, ...neighbors8(tile)] : tilesInRadius(tile, range);
}

export interface AirbaseSite {
  tile: number;
  rangeBonus: number;
}

/** Tiles of friendly airports and carriers per nation (for aircraft range). */
function airbaseTiles(state: GameState): Map<string, AirbaseSite[]> {
  const result = new Map<string, AirbaseSite[]>();
  const add = (tag: string, tile: number, rangeBonus: number) => {
    const list = result.get(tag) ?? [];
    list.push({ tile, rangeBonus });
    result.set(tag, list);
  };
  for (const city of state.cities) {
    const controller = state.provinces[city.province].controller;
    if (controller && (city.buildings.airbase ?? 0) > 0) add(controller, city.tile, cityEffect(city, 'airRange'));
  }
  for (const u of state.units) if (UNITS[u.type].isAirbase) add(u.owner, u.tile, 2);
  return result;
}

export function inAirRange(state: GameState, unit: Unit, bases: Map<string, AirbaseSite[]>, tile = unit.tile): boolean {
  const range = UNITS[unit.type].airRange ?? Infinity;
  for (const [tag, sites] of bases) {
    if (!areAllied(state, tag, unit.owner)) continue;
    if (sites.some((s) => tileDistance(s.tile, tile) <= range + s.rangeBonus)) return true;
  }
  return false;
}

export const computeAirbases = airbaseTiles;

/** Daily combat, attrition and healing. */
export function resolveCombat(state: GameState) {
  rebuildUnitIndex(state);
  const warring = new Set<string>();
  for (const key of state.wars) for (const tag of key.split('|')) warring.add(tag);
  const damage = new Map<Unit, number>();
  const engaged = new Set<Unit>();

  for (const unit of state.units) {
    const def = UNITS[unit.type];
    if (def.targets.length === 0 || !warring.has(unit.owner) || isEmbarked(state, unit)) continue;
    const candidates: Unit[] = [];
    for (const tile of tilesInRange(unit.tile, def.attackRange)) {
      for (const other of state.unitsByTile.get(tile) ?? []) {
        if (atWar(state, unit.owner, other.owner) && def.targets.includes(targetDomain(state, other))) candidates.push(other);
      }
    }
    if (candidates.length === 0) continue;
    const target = pick(state.rng, candidates);
    const dmg = (BALANCE.baseDamage * attackOf(state, unit)) / Math.max(1, defenseOf(state, target)) * randRange(state.rng, 0.6, 1.4);
    damage.set(target, (damage.get(target) ?? 0) + dmg);
    engaged.add(unit).add(target);
    unit.experience = Math.min(100, unit.experience + 0.3);
  }

  const bases = airbaseTiles(state);
  for (const unit of state.units) {
    let hp = unit.hp - (damage.get(unit) ?? 0);
    const def = UNITS[unit.type];
    const controller = provinceAt(state, unit.tile)?.controller ?? null;
    const friendlyGround = controller !== null && areAllied(state, controller, unit.owner);
    if (def.domain === 'land' && !friendlyGround && isSnowy(state, unit.tile)) hp -= BALANCE.winterAttrition;
    if (def.domain === 'air' && !inAirRange(state, unit, bases)) hp -= BALANCE.outOfRangeAirAttrition;
    if ((state.fallout.get(unit.tile) ?? 0) > state.day) hp -= 4;
    if (!engaged.has(unit) && (friendlyGround || def.domain !== 'land')) hp += BALANCE.healPerDay;
    unit.hp = Math.min(100, hp);
  }

  const dead = state.units.filter((u) => u.hp <= 0);
  if (dead.length === 0) return;
  const deadSet = new Set(dead);
  state.units = state.units.filter((u) => !deadSet.has(u));
  for (const u of dead) {
    const nation = state.nations[u.owner];
    if (nation) nation.warExhaustion = Math.min(35, nation.warExhaustion + 0.25);
    if (u.owner === state.player) logEvent(state, `Your ${UNITS[u.type].name} was destroyed.`, 'danger', [u.owner], u.tile);
  }
  rebuildUnitIndex(state);
}

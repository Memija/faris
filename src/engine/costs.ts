import { BALANCE } from '../data/balance';
import { BUILDINGS, type BuildingId } from '../data/buildings';
import { DIFFICULTIES } from '../data/difficulty';
import { UNITS, type UnitTypeId } from '../data/units';
import { getModifier } from './modifiers';
import type { City, GameState, Nation } from './types';

/** All prices are defined in modern billions and scaled to the scenario's economy. */
const scaled = (state: GameState, modernBillions: number) => modernBillions * state.costScale;
const playerCostScale = (state: GameState, tag?: string | null) =>
  tag && tag === state.player ? DIFFICULTIES[state.difficulty].playerCost : 1;

export const unitCost = (state: GameState, nation: Nation, type: UnitTypeId) =>
  scaled(state, UNITS[type].cost) * Math.max(0.3, 1 + getModifier(nation, 'unitCost')) * playerCostScale(state, nation.tag);

export const unitUpkeep = (state: GameState, type: UnitTypeId) => scaled(state, UNITS[type].upkeep);

export const buildingCost = (state: GameState, city: City, building: BuildingId) =>
  scaled(state, BUILDINGS[building].cost) * (1 + (city.buildings[building] ?? 0) * 0.5) * playerCostScale(state, state.provinces[city.province]?.controller);

export const tierUpgradeCost = (state: GameState, city: City) =>
  scaled(state, BALANCE.tierUpgradeBaseCostModern) * city.tier * city.tier * playerCostScale(state, state.provinces[city.province]?.controller);

export const nukeCost = (state: GameState) => scaled(state, BALANCE.nukeCostModern) * DIFFICULTIES[state.difficulty].playerCost;
export const missileCost = (state: GameState) => scaled(state, BALANCE.missileCostModern) * DIFFICULTIES[state.difficulty].playerCost;

/** Normalises an era GDP back to modern-equivalent billions (used for scale-free formulas). */
export const normalizedGdp = (state: GameState, gdp: number) => gdp / state.costScale;

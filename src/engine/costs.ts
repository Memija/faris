import { BALANCE } from '../data/balance';
import { BUILDINGS, type BuildingId } from '../data/buildings';
import { UNITS, type UnitTypeId } from '../data/units';
import { getModifier } from './modifiers';
import type { City, GameState, Nation } from './types';

/** All prices are defined in modern billions and scaled to the scenario's economy. */
const scaled = (state: GameState, modernBillions: number) => modernBillions * state.costScale;

export const unitCost = (state: GameState, nation: Nation, type: UnitTypeId) =>
  scaled(state, UNITS[type].cost) * Math.max(0.3, 1 + getModifier(nation, 'unitCost'));

export const unitUpkeep = (state: GameState, type: UnitTypeId) => scaled(state, UNITS[type].upkeep);

export const buildingCost = (state: GameState, city: City, building: BuildingId) =>
  scaled(state, BUILDINGS[building].cost) * (1 + (city.buildings[building] ?? 0) * 0.5);

export const tierUpgradeCost = (state: GameState, city: City) =>
  scaled(state, BALANCE.tierUpgradeBaseCostModern) * city.tier * city.tier;

export const nukeCost = (state: GameState) => scaled(state, BALANCE.nukeCostModern);
export const missileCost = (state: GameState) => scaled(state, BALANCE.missileCostModern);

/** Normalises an era GDP back to modern-equivalent billions (used for scale-free formulas). */
export const normalizedGdp = (state: GameState, gdp: number) => gdp / state.costScale;

import { BALANCE } from '../data/balance';
import { defaultLaws } from '../data/laws';
import type { GovernmentId } from '../data/types';
import { recomputeModifiers } from './modifiers';
import type { Nation, NationStats } from './types';

export const emptyStats = (): NationStats => ({
  gdp: 0, population: 0, provinces: 0, ownedProvinces: 0, occupiedProvinces: 0, cities: 0, gdpGrowth: 0, income: 0,
  civilianSpending: 0, militaryUpkeep: 0, interest: 0, tribute: 0, researchPerDay: 0, politicalPowerPerDay: BALANCE.politicalPowerBasePerDay, manpowerCap: 0, stabilityTarget: 50,
  unitCount: 0, avgCrime: 0,
});

export interface NewNationParams {
  tag: string;
  name: string;
  color: string;
  government: GovernmentId;
  techs: Nation['techs'];
  stability: number;
  nukes?: number;
  overlord?: string | null;
  aggressive?: boolean;
  rebelOf?: string | null;
}

/** Single factory for Nation objects (scenario setup, rebels, releases). */
export function newNation(p: NewNationParams): Nation {
  const nation: Nation = {
    tag: p.tag,
    name: p.name,
    color: p.color,
    government: p.government,
    alive: true,
    money: 0,
    debt: 0,
    politicalPower: BALANCE.startingPoliticalPower,
    manpower: 0,
    stability: p.stability,
    warSupport: 50,
    warExhaustion: 0,
    inflation: BALANCE.baseInflation,
    unemployment: 5,
    gdpBoosts: [],
    taxRate: BALANCE.neutralTaxRate,
    laws: defaultLaws(p.government),
    techs: [...p.techs],
    researching: null,
    researchProgress: 0,
    nukes: p.nukes ?? 0,
    nukeBuildDays: 0,
    overlord: p.overlord ?? null,
    alliance: null,
    opinion: {},
    justifications: {},
    decisionCooldowns: {},
    capitalCity: null,
    formable: null,
    aggressive: p.aggressive ?? false,
    rebelOf: p.rebelOf ?? null,
    mods: {},
    stats: emptyStats(),
  };
  recomputeModifiers(nation);
  return nation;
}

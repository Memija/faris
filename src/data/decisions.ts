import { GOVERNMENT_LIST } from './governments';
import type { GovernmentId } from './types';

/**
 * Decisions are declarative: the engine applies the listed effects generically
 * (see engine/systems/decisions.ts). Money/debt values are shares of yearly GDP.
 */
export interface DecisionEffects {
  money?: number;
  debt?: number;
  stability?: number;
  /** Random stability change [min, max]. */
  stabilityRange?: readonly [number, number];
  /** Overrides `stability` for specific governments ("wrong decisions"). */
  stabilityByGovernment?: Partial<Record<GovernmentId, number>>;
  inflation?: number;
  warSupport?: number;
  /** Multiplies crime in all cities. */
  crimeMultiplier?: number;
  /** Temporary GDP growth change in percentage points. */
  gdpBoost?: { value: number; days: number };
  setGovernment?: GovernmentId;
}

export interface DecisionRequirements {
  governments?: readonly GovernmentId[];
  notGovernment?: GovernmentId;
  minDebt?: number;
  atWar?: boolean;
}

export interface DecisionDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  cooldownDays: number;
  effects: DecisionEffects;
  requires?: DecisionRequirements;
  category: 'economy' | 'society' | 'government';
}

const BASE_DECISIONS: readonly DecisionDef[] = [
  { id: 'print_money', name: 'Print Money', icon: '💵', category: 'economy', cooldownDays: 90, description: 'Instant cash. Causes inflation.', effects: { money: 0.04, inflation: 4, stability: -2 } },
  { id: 'take_loan', name: 'Take International Loan', icon: '🏦', category: 'economy', cooldownDays: 180, description: 'Borrow 10% of GDP.', effects: { money: 0.1, debt: 0.1 } },
  { id: 'repay_debt', name: 'Repay Debt', icon: '📉', category: 'economy', cooldownDays: 30, description: 'Pay back 5% of GDP in debt.', effects: { money: -0.05, debt: -0.05 }, requires: { minDebt: 0.05 } },
  { id: 'austerity', name: 'Austerity Measures', icon: '✂️', category: 'economy', cooldownDays: 365, description: 'Cut spending. People hate it.', effects: { money: 0.03, stability: -8, gdpBoost: { value: -0.6, days: 365 } } },
  { id: 'stimulus', name: 'Economic Stimulus', icon: '📈', category: 'economy', cooldownDays: 365, description: 'Spend 4% of GDP to boost growth.', effects: { money: -0.04, stability: 3, gdpBoost: { value: 1.2, days: 365 } } },
  { id: 'propaganda_campaign', name: 'Propaganda Campaign', icon: '📣', category: 'society', cooldownDays: 120, description: 'Rally the people.', effects: { money: -0.004, stability: 5, warSupport: 10 } },
  { id: 'crime_crackdown', name: 'Crime Crackdown', icon: '🚨', category: 'society', cooldownDays: 180, description: 'Police sweeps in every city.', effects: { money: -0.006, crimeMultiplier: 0.6, stability: -2 } },
  { id: 'amnesty', name: 'General Amnesty', icon: '🕊️', category: 'society', cooldownDays: 365, description: 'Release prisoners. Popular, but crime rises.', effects: { crimeMultiplier: 1.4, stability: 6 } },
  { id: 'martial_law', name: 'Declare Martial Law', icon: '🪖', category: 'government', cooldownDays: 365, description: 'Army in the streets. Democracies revolt against it.', effects: { stability: 10, stabilityByGovernment: { democracy: -14, constitutional_monarchy: -10 }, crimeMultiplier: 0.5, gdpBoost: { value: -1, days: 180 } } },
  { id: 'hold_elections', name: 'Hold Elections', icon: '🗳️', category: 'government', cooldownDays: 730, description: 'Let the people decide. Results vary.', effects: { stabilityRange: [-6, 12] }, requires: { governments: ['democracy', 'constitutional_monarchy'] } },
];

/** Regime change decisions are generated from the government list (DRY). */
const REGIME_CHANGES: readonly DecisionDef[] = GOVERNMENT_LIST.map((gov) => ({
  id: `become_${gov.id}`,
  name: `Become: ${gov.name}`,
  icon: gov.icon,
  category: 'government',
  cooldownDays: 1825,
  description: 'Overthrow the current system. Massive instability – may cause civil war!',
  effects: { setGovernment: gov.id, stability: -28 },
  requires: { notGovernment: gov.id },
}));

export const DECISIONS: readonly DecisionDef[] = [...BASE_DECISIONS, ...REGIME_CHANGES];
export const DECISION_BY_ID = Object.fromEntries(DECISIONS.map((d) => [d.id, d])) as Record<string, DecisionDef>;

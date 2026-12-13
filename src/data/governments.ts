import type { GovernmentId, Modifiers } from './types';

export interface GovernmentDef {
  id: GovernmentId;
  name: string;
  icon: string;
  baseStability: number;
  /** One-off stability loss when declaring a war without a justification. */
  warDeclarationPenalty: number;
  canHoldElections: boolean;
  modifiers: Modifiers;
  /** AI eagerness to start wars (0..1). */
  aggression: number;
}

export const GOVERNMENTS: Record<GovernmentId, GovernmentDef> = {
  democracy: { id: 'democracy', name: 'Democracy', icon: '🗳️', baseStability: 62, warDeclarationPenalty: 15, canHoldElections: true, modifiers: { research: 0.1, gdpGrowth: 0.3 }, aggression: 0.05 },
  constitutional_monarchy: { id: 'constitutional_monarchy', name: 'Constitutional Monarchy', icon: '👑', baseStability: 65, warDeclarationPenalty: 12, canHoldElections: true, modifiers: { research: 0.05, gdpGrowth: 0.2 }, aggression: 0.08 },
  absolute_monarchy: { id: 'absolute_monarchy', name: 'Absolute Monarchy', icon: '🏰', baseStability: 55, warDeclarationPenalty: 4, canHoldElections: false, modifiers: { policeEfficiency: 0.1 }, aggression: 0.3 },
  authoritarian: { id: 'authoritarian', name: 'Authoritarian Regime', icon: '🦅', baseStability: 52, warDeclarationPenalty: 3, canHoldElections: false, modifiers: { productionSpeed: 0.1, policeEfficiency: 0.15 }, aggression: 0.35 },
  communist: { id: 'communist', name: 'Communist State', icon: '☭', baseStability: 55, warDeclarationPenalty: 5, canHoldElections: false, modifiers: { productionSpeed: 0.15, gdpGrowth: -0.3, manpowerRate: 0.005 }, aggression: 0.3 },
  fascist: { id: 'fascist', name: 'Fascist Dictatorship', icon: '⚔️', baseStability: 50, warDeclarationPenalty: 0, canHoldElections: false, modifiers: { landAttack: 0.1, productionSpeed: 0.1, manpowerRate: 0.01 }, aggression: 0.7 },
  theocracy: { id: 'theocracy', name: 'Theocracy', icon: '🕌', baseStability: 55, warDeclarationPenalty: 5, canHoldElections: false, modifiers: { stability: 5, research: -0.1 }, aggression: 0.25 },
};

export const GOVERNMENT_LIST = Object.values(GOVERNMENTS);

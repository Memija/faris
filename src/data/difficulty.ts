export type DifficultyId = 'easy' | 'medium' | 'hard' | 'impossible';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  icon: string;
  color: string;
  description: string;
  /** Player combat strength multiplier. */
  playerCombat: number;
  /** AI combat strength multiplier. */
  aiCombat: number;
  /** Player tax income multiplier. */
  playerIncome: number;
  /** AI tax income multiplier. */
  aiIncome: number;
  /** Player purchase cost multiplier (lower = cheaper). */
  playerCost: number;
  /** Player starting treasury multiplier when choosing a nation. */
  playerStartMoney: number;
  /** Player political power gain multiplier. */
  playerPp: number;
  /** Player research speed multiplier. */
  playerResearch: number;
  /** Flat stability target bonus/penalty for the player. */
  playerStability: number;
  /** AI war declaration eagerness multiplier. */
  aiAggression: number;
  /** Multiplier on how often disasters hit the player. */
  playerDisasterRate: number;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  easy: {
    id: 'easy', name: 'Easy', icon: '🟢', color: '#5bd28a',
    description: 'Stronger troops, cheaper armies, faster income & political power, calmer AI.',
    playerCombat: 1.4, aiCombat: 0.78, playerIncome: 1.5, aiIncome: 0.9, playerCost: 0.72,
    playerStartMoney: 2.2, playerPp: 1.5, playerResearch: 1.4, playerStability: 12,
    aiAggression: 0.45, playerDisasterRate: 0.55,
  },
  medium: {
    id: 'medium', name: 'Medium', icon: '🟡', color: '#f0b84a',
    description: 'Balanced strategy with a slight player edge and fair AI.',
    playerCombat: 1.15, aiCombat: 1.0, playerIncome: 1.2, aiIncome: 1.0, playerCost: 0.88,
    playerStartMoney: 1.4, playerPp: 1.2, playerResearch: 1.15, playerStability: 5,
    aiAggression: 0.8, playerDisasterRate: 0.9,
  },
  hard: {
    id: 'hard', name: 'Hard', icon: '🟠', color: '#f07c3e',
    description: 'Aggressive AI, stronger enemy armies, tighter budget.',
    playerCombat: 1.0, aiCombat: 1.22, playerIncome: 1.0, aiIncome: 1.25, playerCost: 1.05,
    playerStartMoney: 1.0, playerPp: 1.0, playerResearch: 1.0, playerStability: -3,
    aiAggression: 1.35, playerDisasterRate: 1.2,
  },
  impossible: {
    id: 'impossible', name: 'Impossible', icon: '💀', color: '#ef5d4f',
    description: 'Relentless AI superpowers, brutal combat, scarce resources, frequent crises.',
    playerCombat: 0.85, aiCombat: 1.48, playerIncome: 0.85, aiIncome: 1.55, playerCost: 1.25,
    playerStartMoney: 0.75, playerPp: 0.8, playerResearch: 0.85, playerStability: -10,
    aiAggression: 2.1, playerDisasterRate: 1.6,
  },
};

export const DIFFICULTY_LIST: readonly DifficultyDef[] = [
  DIFFICULTIES.easy,
  DIFFICULTIES.medium,
  DIFFICULTIES.hard,
  DIFFICULTIES.impossible,
];

import type { GovernmentId, Modifiers } from './types';

export type LawGroupId = 'conscription' | 'economy' | 'press' | 'policing';

export type LawId =
  | 'volunteer_army'
  | 'limited_conscription'
  | 'extensive_conscription'
  | 'total_mobilization'
  | 'civilian_economy'
  | 'partial_mobilization'
  | 'war_economy'
  | 'free_press'
  | 'state_media'
  | 'censorship'
  | 'community_policing'
  | 'standard_policing'
  | 'militarized_police';

export interface LawDef {
  id: LawId;
  group: LawGroupId;
  name: string;
  description: string;
  modifiers: Modifiers;
  /** Governments whose people hate this law: extra one-off and permanent stability loss. */
  disliked?: readonly GovernmentId[];
}

export interface LawGroupDef {
  id: LawGroupId;
  name: string;
  laws: readonly LawId[];
  defaultLaw: LawId;
}

/** One-off stability cost of changing any law. */
export const LAW_CHANGE_STABILITY_COST = 3;
/** Extra stability penalties when a government dislikes a law. */
export const DISLIKED_LAW_SHOCK = 12;
export const DISLIKED_LAW_PERMANENT = -6;

export const LAWS: Record<LawId, LawDef> = {
  volunteer_army: { id: 'volunteer_army', group: 'conscription', name: 'Volunteer Army', description: '1% of the population can serve.', modifiers: { manpowerRate: 0.01, stability: 2 } },
  limited_conscription: { id: 'limited_conscription', group: 'conscription', name: 'Limited Conscription', description: '2.5% of the population can serve.', modifiers: { manpowerRate: 0.025 } },
  extensive_conscription: { id: 'extensive_conscription', group: 'conscription', name: 'Extensive Conscription', description: '5% can serve. Unpopular.', modifiers: { manpowerRate: 0.05, stability: -6, gdpGrowth: -0.3 }, disliked: ['democracy'] },
  total_mobilization: { id: 'total_mobilization', group: 'conscription', name: 'Total Mobilization', description: '10% can serve. Crushes the economy and morale.', modifiers: { manpowerRate: 0.1, stability: -15, gdpGrowth: -1.5 }, disliked: ['democracy', 'constitutional_monarchy'] },
  civilian_economy: { id: 'civilian_economy', group: 'economy', name: 'Civilian Economy', description: 'Growth first. Slow military production.', modifiers: { gdpGrowth: 0.5, productionSpeed: -0.3, stability: 2 } },
  partial_mobilization: { id: 'partial_mobilization', group: 'economy', name: 'Partial Mobilization', description: 'Balanced economy.', modifiers: {} },
  war_economy: { id: 'war_economy', group: 'economy', name: 'War Economy', description: 'Factories build weapons. Civilian budget is cut.', modifiers: { productionSpeed: 0.5, gdpGrowth: -1, stability: -5, unitCost: -0.1, civilianSpending: -0.06 } },
  free_press: { id: 'free_press', group: 'press', name: 'Free Press', description: 'Ideas flow freely.', modifiers: { research: 0.1, stability: -2 } },
  state_media: { id: 'state_media', group: 'press', name: 'State Media', description: 'The state shapes the news.', modifiers: { stability: 4, research: -0.05 } },
  censorship: { id: 'censorship', group: 'press', name: 'Censorship', description: 'Silence critics.', modifiers: { stability: 8, research: -0.15 }, disliked: ['democracy', 'constitutional_monarchy'] },
  community_policing: { id: 'community_policing', group: 'policing', name: 'Community Policing', description: 'Trust over force.', modifiers: { crime: 0.15, stability: 3 } },
  standard_policing: { id: 'standard_policing', group: 'policing', name: 'Standard Policing', description: 'Normal police work.', modifiers: {} },
  militarized_police: { id: 'militarized_police', group: 'policing', name: 'Militarized Police', description: 'Crime drops, freedoms too.', modifiers: { crime: -0.35, stability: -6, policeEfficiency: 0.2 }, disliked: ['democracy'] },
};

export const LAW_GROUPS: readonly LawGroupDef[] = [
  { id: 'conscription', name: 'Conscription', laws: ['volunteer_army', 'limited_conscription', 'extensive_conscription', 'total_mobilization'], defaultLaw: 'limited_conscription' },
  { id: 'economy', name: 'Economy', laws: ['civilian_economy', 'partial_mobilization', 'war_economy'], defaultLaw: 'partial_mobilization' },
  { id: 'press', name: 'Press', laws: ['free_press', 'state_media', 'censorship'], defaultLaw: 'free_press' },
  { id: 'policing', name: 'Policing', laws: ['community_policing', 'standard_policing', 'militarized_police'], defaultLaw: 'standard_policing' },
];

export type NationLaws = Record<LawGroupId, LawId>;

/** Sensible default laws per government. */
export function defaultLaws(government: GovernmentId): NationLaws {
  const authoritarian = !['democracy', 'constitutional_monarchy'].includes(government);
  return {
    conscription: government === 'fascist' ? 'extensive_conscription' : 'limited_conscription',
    economy: 'partial_mobilization',
    press: authoritarian ? (government === 'fascist' || government === 'communist' ? 'censorship' : 'state_media') : 'free_press',
    policing: 'standard_policing',
  };
}

import type { Modifiers } from './types';

export type TechCategory = 'industry' | 'infantry' | 'armor' | 'air' | 'naval' | 'rocketry' | 'nuclear' | 'society';

export type TechId =
  | 'industrialization' | 'electrification' | 'assembly_line' | 'electronics' | 'computing' | 'internet' | 'automation' | 'artificial_intelligence' | 'quantum_computing' | 'fusion_power'
  | 'rifles' | 'field_artillery' | 'machine_guns' | 'semi_auto_rifles' | 'assault_rifles' | 'night_vision' | 'combat_drones' | 'exoskeletons'
  | 'tanks' | 'medium_tanks' | 'main_battle_tanks' | 'composite_armor' | 'active_protection' | 'autonomous_tanks'
  | 'aviation' | 'strategic_bombing' | 'jet_engines' | 'supersonic_flight' | 'stealth' | 'sixth_gen_fighters'
  | 'submarines' | 'dreadnought' | 'carriers' | 'naval_radar' | 'aegis_systems' | 'railgun_warships'
  | 'rocketry' | 'ballistic_missiles' | 'guided_missiles' | 'hypersonic_missiles' | 'orbital_defense'
  | 'nuclear_physics' | 'atomic_bomb' | 'hydrogen_bomb'
  | 'policing' | 'propaganda' | 'social_welfare' | 'mass_media' | 'modern_medicine' | 'swat_tactics' | 'surveillance' | 'biotech_medicine';

export type TechSpecial = 'nukes' | 'icbm';

export interface TechDef {
  id: TechId;
  name: string;
  category: TechCategory;
  /** Historical year the technology became available. */
  year: number;
  /** Research points needed. */
  cost: number;
  requires: readonly TechId[];
  modifiers?: Modifiers;
  special?: TechSpecial;
  description: string;
}

export const TECH_CATEGORIES: Record<TechCategory, { name: string; icon: string }> = {
  industry: { name: 'Industry', icon: '🏭' },
  infantry: { name: 'Infantry', icon: '🪖' },
  armor: { name: 'Armor', icon: '🛡️' },
  air: { name: 'Air Force', icon: '✈️' },
  naval: { name: 'Navy', icon: '⚓' },
  rocketry: { name: 'Rocketry', icon: '🚀' },
  nuclear: { name: 'Nuclear', icon: '☢️' },
  society: { name: 'Society', icon: '🏛️' },
};

const t = (def: TechDef) => def;

export const TECHNOLOGIES: readonly TechDef[] = [
  // Industry
  t({ id: 'industrialization', name: 'Industrialization', category: 'industry', year: 1880, cost: 80, requires: [], modifiers: { gdpGrowth: 0.3 }, description: 'Steam power and heavy industry.' }),
  t({ id: 'electrification', name: 'Electrification', category: 'industry', year: 1910, cost: 120, requires: ['industrialization'], modifiers: { gdpGrowth: 0.3, research: 0.05 }, description: 'Power grids reach the cities.' }),
  t({ id: 'assembly_line', name: 'Assembly Line', category: 'industry', year: 1925, cost: 160, requires: ['electrification'], modifiers: { productionSpeed: 0.1, gdpGrowth: 0.3 }, description: 'Mass production of goods and weapons.' }),
  t({ id: 'electronics', name: 'Electronics', category: 'industry', year: 1950, cost: 220, requires: ['assembly_line'], modifiers: { research: 0.1 }, description: 'Transistors and radio technology.' }),
  t({ id: 'computing', name: 'Computing', category: 'industry', year: 1975, cost: 280, requires: ['electronics'], modifiers: { research: 0.15, gdpGrowth: 0.3 }, description: 'Personal computers transform work.' }),
  t({ id: 'internet', name: 'The Internet', category: 'industry', year: 1995, cost: 320, requires: ['computing'], modifiers: { research: 0.1, gdpGrowth: 0.4 }, description: 'A global network of information.' }),
  t({ id: 'automation', name: 'Automation', category: 'industry', year: 2005, cost: 360, requires: ['internet'], modifiers: { productionSpeed: 0.15, gdpGrowth: 0.3 }, description: 'Robots run the factories.' }),
  t({ id: 'artificial_intelligence', name: 'Artificial Intelligence', category: 'industry', year: 2024, cost: 450, requires: ['automation'], modifiers: { research: 0.2, gdpGrowth: 0.5 }, description: 'AI accelerates every field.' }),
  t({ id: 'quantum_computing', name: 'Quantum Computing', category: 'industry', year: 2028, cost: 600, requires: ['artificial_intelligence'], modifiers: { research: 0.25, gdpGrowth: 0.4 }, description: 'Next-generation computing breakthroughs.' }),
  t({ id: 'fusion_power', name: 'Nuclear Fusion', category: 'industry', year: 2034, cost: 850, requires: ['quantum_computing', 'nuclear_physics'], modifiers: { gdpGrowth: 0.8, productionSpeed: 0.2 }, description: 'Abundant clean energy transforms the economy.' }),
  // Infantry
  t({ id: 'rifles', name: 'Bolt-Action Rifles', category: 'infantry', year: 1885, cost: 60, requires: [], description: 'Unlocks infantry divisions.' }),
  t({ id: 'field_artillery', name: 'Field Artillery', category: 'infantry', year: 1897, cost: 90, requires: ['rifles'], description: 'Unlocks artillery.' }),
  t({ id: 'machine_guns', name: 'Machine Guns', category: 'infantry', year: 1910, cost: 110, requires: ['rifles'], modifiers: { landAttack: 0.1 }, description: '+10% land attack.' }),
  t({ id: 'semi_auto_rifles', name: 'Semi-Automatic Rifles', category: 'infantry', year: 1938, cost: 170, requires: ['machine_guns'], modifiers: { landAttack: 0.1 }, description: '+10% land attack.' }),
  t({ id: 'assault_rifles', name: 'Assault Rifles', category: 'infantry', year: 1955, cost: 220, requires: ['semi_auto_rifles'], modifiers: { landAttack: 0.1, landDefense: 0.05 }, description: '+10% land attack, +5% defense.' }),
  t({ id: 'night_vision', name: 'Night Vision', category: 'infantry', year: 1985, cost: 280, requires: ['assault_rifles', 'electronics'], modifiers: { landDefense: 0.1 }, description: '+10% land defense.' }),
  t({ id: 'combat_drones', name: 'Combat Drones', category: 'infantry', year: 2015, cost: 380, requires: ['night_vision', 'computing'], modifiers: { landAttack: 0.15 }, description: '+15% land attack.' }),
  t({ id: 'exoskeletons', name: 'Powered Exoskeletons', category: 'infantry', year: 2030, cost: 600, requires: ['combat_drones', 'artificial_intelligence'], modifiers: { landAttack: 0.15, landDefense: 0.15 }, description: '+15% land attack and defense.' }),
  // Armor
  t({ id: 'tanks', name: 'Tanks', category: 'armor', year: 1916, cost: 140, requires: ['machine_guns'], description: 'Unlocks tank divisions.' }),
  t({ id: 'medium_tanks', name: 'Medium Tanks', category: 'armor', year: 1936, cost: 190, requires: ['tanks'], modifiers: { armorAttack: 0.15 }, description: '+15% armor attack.' }),
  t({ id: 'main_battle_tanks', name: 'Main Battle Tanks', category: 'armor', year: 1960, cost: 250, requires: ['medium_tanks'], modifiers: { armorAttack: 0.2 }, description: '+20% armor attack.' }),
  t({ id: 'composite_armor', name: 'Composite Armor', category: 'armor', year: 1985, cost: 320, requires: ['main_battle_tanks'], modifiers: { armorAttack: 0.1, landDefense: 0.1 }, description: '+10% armor attack and defense.' }),
  t({ id: 'active_protection', name: 'Active Protection Systems', category: 'armor', year: 2027, cost: 480, requires: ['composite_armor', 'combat_drones'], modifiers: { armorAttack: 0.15, landDefense: 0.1 }, description: 'Intercepts incoming rockets and drones.' }),
  t({ id: 'autonomous_tanks', name: 'Autonomous Armor', category: 'armor', year: 2032, cost: 680, requires: ['active_protection', 'artificial_intelligence'], modifiers: { armorAttack: 0.25 }, description: '+25% armor attack.' }),
  // Air
  t({ id: 'aviation', name: 'Military Aviation', category: 'air', year: 1912, cost: 120, requires: ['industrialization'], description: 'Unlocks fighter wings.' }),
  t({ id: 'strategic_bombing', name: 'Strategic Bombing', category: 'air', year: 1935, cost: 180, requires: ['aviation'], description: 'Unlocks bombers.' }),
  t({ id: 'jet_engines', name: 'Jet Engines', category: 'air', year: 1944, cost: 220, requires: ['strategic_bombing'], modifiers: { airAttack: 0.25 }, description: '+25% air attack.' }),
  t({ id: 'supersonic_flight', name: 'Supersonic Flight', category: 'air', year: 1958, cost: 260, requires: ['jet_engines'], modifiers: { airAttack: 0.15 }, description: '+15% air attack.' }),
  t({ id: 'stealth', name: 'Stealth Aircraft', category: 'air', year: 1990, cost: 340, requires: ['supersonic_flight', 'computing'], modifiers: { airAttack: 0.25 }, description: '+25% air attack.' }),
  t({ id: 'sixth_gen_fighters', name: 'Sixth-Gen Fighters', category: 'air', year: 2029, cost: 620, requires: ['stealth', 'artificial_intelligence'], modifiers: { airAttack: 0.3 }, description: 'AI-teamed stealth air dominance.' }),
  // Naval
  t({ id: 'submarines', name: 'Submarines', category: 'naval', year: 1905, cost: 110, requires: ['industrialization'], description: 'Unlocks submarines.' }),
  t({ id: 'dreadnought', name: 'Dreadnoughts', category: 'naval', year: 1906, cost: 120, requires: ['industrialization'], description: 'Unlocks destroyers and battleships.' }),
  t({ id: 'carriers', name: 'Aircraft Carriers', category: 'naval', year: 1922, cost: 200, requires: ['dreadnought', 'aviation'], description: 'Unlocks aircraft carriers (mobile airbases).' }),
  t({ id: 'naval_radar', name: 'Naval Radar', category: 'naval', year: 1940, cost: 200, requires: ['dreadnought', 'electrification'], modifiers: { navalAttack: 0.15 }, description: '+15% naval attack.' }),
  t({ id: 'aegis_systems', name: 'Aegis Combat Systems', category: 'naval', year: 1983, cost: 300, requires: ['naval_radar', 'computing'], modifiers: { navalAttack: 0.2 }, description: '+20% naval attack.' }),
  t({ id: 'railgun_warships', name: 'Electromagnetic Railguns', category: 'naval', year: 2031, cost: 620, requires: ['aegis_systems', 'automation'], modifiers: { navalAttack: 0.3 }, description: 'Hypersonic naval bombardment.' }),
  // Rocketry
  t({ id: 'rocketry', name: 'Rocketry', category: 'rocketry', year: 1944, cost: 200, requires: ['assembly_line'], description: 'Unlocks missile launchers.' }),
  t({ id: 'ballistic_missiles', name: 'Intercontinental Ballistic Missiles', category: 'rocketry', year: 1957, cost: 280, requires: ['rocketry'], special: 'icbm', description: 'Missile silos can strike anywhere on Earth.' }),
  t({ id: 'guided_missiles', name: 'Guided Missiles', category: 'rocketry', year: 1960, cost: 250, requires: ['rocketry', 'electronics'], modifiers: { missileRange: 3 }, description: '+3 tiles missile range.' }),
  t({ id: 'hypersonic_missiles', name: 'Hypersonic Missiles', category: 'rocketry', year: 2019, cost: 400, requires: ['guided_missiles', 'computing'], modifiers: { missileRange: 5 }, description: '+5 tiles missile range.' }),
  t({ id: 'orbital_defense', name: 'Orbital Strike Network', category: 'rocketry', year: 2033, cost: 720, requires: ['hypersonic_missiles', 'quantum_computing'], modifiers: { missileRange: 10 }, description: '+10 tiles missile range.' }),
  // Nuclear
  t({ id: 'nuclear_physics', name: 'Nuclear Physics', category: 'nuclear', year: 1938, cost: 180, requires: ['electrification'], modifiers: { research: 0.05 }, description: 'Splitting the atom.' }),
  t({ id: 'atomic_bomb', name: 'Atomic Bomb', category: 'nuclear', year: 1945, cost: 1000, requires: ['nuclear_physics', 'rocketry'], special: 'nukes', description: 'Allows building nuclear warheads.' }),
  t({ id: 'hydrogen_bomb', name: 'Hydrogen Bomb', category: 'nuclear', year: 1952, cost: 900, requires: ['atomic_bomb'], modifiers: { nukeYield: 1.5 }, description: 'Thermonuclear weapons: much larger blast radius.' }),
  // Society
  t({ id: 'policing', name: 'Modern Policing', category: 'society', year: 1880, cost: 60, requires: [], description: 'Unlocks police units.' }),
  t({ id: 'propaganda', name: 'Propaganda', category: 'society', year: 1925, cost: 130, requires: ['policing'], modifiers: { stability: 5 }, description: '+5 stability.' }),
  t({ id: 'social_welfare', name: 'Social Welfare', category: 'society', year: 1945, cost: 180, requires: ['propaganda'], modifiers: { stability: 5, populationGrowth: 0.2 }, description: '+5 stability.' }),
  t({ id: 'mass_media', name: 'Mass Media', category: 'society', year: 1955, cost: 200, requires: ['propaganda', 'electronics'], modifiers: { stability: 3 }, description: '+3 stability.' }),
  t({ id: 'modern_medicine', name: 'Modern Medicine', category: 'society', year: 1960, cost: 220, requires: ['social_welfare'], modifiers: { populationGrowth: 0.3 }, description: 'Faster population growth.' }),
  t({ id: 'swat_tactics', name: 'SWAT Tactics', category: 'society', year: 1968, cost: 180, requires: ['policing'], modifiers: { policeEfficiency: 0.1 }, description: 'Unlocks SWAT teams.' }),
  t({ id: 'surveillance', name: 'Mass Surveillance', category: 'society', year: 2005, cost: 300, requires: ['swat_tactics', 'internet'], modifiers: { crime: -0.15 }, description: '-15% crime.' }),
  t({ id: 'biotech_medicine', name: 'Biotech Medicine', category: 'society', year: 2028, cost: 550, requires: ['modern_medicine', 'artificial_intelligence'], modifiers: { populationGrowth: 0.3, stability: 4 }, description: 'Longer lifespans and healthier cities.' }),
];

export const TECH_BY_ID = Object.fromEntries(TECHNOLOGIES.map((tech) => [tech.id, tech])) as Record<TechId, TechDef>;

/** Techs that are only given at game start to the scenario's nuclear powers. */
export const RESTRICTED_START_TECHS: readonly TechId[] = ['atomic_bomb', 'hydrogen_bomb'];

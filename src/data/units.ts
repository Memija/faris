import type { BuildingId } from './buildings';
import type { TechId } from './technologies';
import type { ModifierKey } from './types';

export type Domain = 'land' | 'air' | 'sea';

export type UnitTypeId =
  | 'infantry'
  | 'artillery'
  | 'tank'
  | 'missile_launcher'
  | 'police'
  | 'swat'
  | 'fighter'
  | 'bomber'
  | 'destroyer'
  | 'submarine'
  | 'battleship'
  | 'carrier';

export interface UnitDef {
  id: UnitTypeId;
  name: string;
  icon: string;
  domain: Domain;
  attack: number;
  defense: number;
  /** Tiles per day. */
  speed: number;
  /** Purchase cost in modern billions USD (scaled by the scenario's cost scale). */
  cost: number;
  /** Yearly upkeep in modern billions USD. */
  upkeep: number;
  manpower: number;
  buildDays: number;
  /** Which domains this unit can damage. Empty = non-combat. */
  targets: readonly Domain[];
  /** Range in tiles at which it engages enemies. */
  attackRange: number;
  attackModifiers: readonly ModifierKey[];
  defenseModifiers: readonly ModifierKey[];
  requiresTech: TechId;
  requiresBuilding?: BuildingId;
  /** Land units that can occupy enemy provinces. */
  canCapture?: boolean;
  /** Internal security forces: crime reduction per unit in its province. */
  crimeReduction?: number;
  /** Aircraft: max tiles away from a friendly airbase / carrier before suffering attrition. */
  airRange?: number;
  /** Carriers act as a mobile airbase. */
  isAirbase?: boolean;
  /** Can fire conventional missiles / nuclear warheads. */
  canLaunchMissiles?: boolean;
  description: string;
}

const LAND_ATTACK: readonly ModifierKey[] = ['landAttack'];
const LAND_DEFENSE: readonly ModifierKey[] = ['landDefense'];
const NONE: readonly ModifierKey[] = [];

export const UNITS: Record<UnitTypeId, UnitDef> = {
  infantry: { id: 'infantry', name: 'Infantry Division', icon: '🪖', domain: 'land', attack: 10, defense: 16, speed: 0.5, cost: 2, upkeep: 0.9, manpower: 10000, buildDays: 30, targets: ['land'], attackRange: 1, attackModifiers: LAND_ATTACK, defenseModifiers: LAND_DEFENSE, requiresTech: 'rifles', canCapture: true, description: 'Backbone of every army. Captures territory.' },
  artillery: { id: 'artillery', name: 'Artillery Brigade', icon: '💥', domain: 'land', attack: 18, defense: 6, speed: 0.4, cost: 3, upkeep: 1, manpower: 5000, buildDays: 35, targets: ['land', 'sea'], attackRange: 2, attackModifiers: LAND_ATTACK, defenseModifiers: LAND_DEFENSE, requiresTech: 'field_artillery', requiresBuilding: 'military_factory', canCapture: true, description: 'Long range bombardment (2 tiles).' },
  tank: { id: 'tank', name: 'Armored Division', icon: '🛡️', domain: 'land', attack: 26, defense: 18, speed: 1, cost: 6, upkeep: 2, manpower: 6000, buildDays: 50, targets: ['land'], attackRange: 1, attackModifiers: ['landAttack', 'armorAttack'], defenseModifiers: LAND_DEFENSE, requiresTech: 'tanks', requiresBuilding: 'military_factory', canCapture: true, description: 'Fast and powerful breakthrough unit.' },
  missile_launcher: { id: 'missile_launcher', name: 'Missile Launcher', icon: '🚀', domain: 'land', attack: 10, defense: 6, speed: 0.6, cost: 3, upkeep: 0.8, manpower: 2000, buildDays: 40, targets: ['air', 'land'], attackRange: 2, attackModifiers: LAND_ATTACK, defenseModifiers: LAND_DEFENSE, requiresTech: 'rocketry', requiresBuilding: 'military_factory', canLaunchMissiles: true, description: 'Shoots down aircraft. Fires missiles and nuclear warheads.' },
  police: { id: 'police', name: 'Police', icon: '👮', domain: 'land', attack: 2, defense: 5, speed: 0.7, cost: 0.05, upkeep: 0.02, manpower: 500, buildDays: 6, targets: [], attackRange: 0, attackModifiers: NONE, defenseModifiers: LAND_DEFENSE, requiresTech: 'policing', crimeReduction: 0.08, description: 'Fights crime in its province.' },
  swat: { id: 'swat', name: 'SWAT Team', icon: '🚓', domain: 'land', attack: 6, defense: 9, speed: 0.9, cost: 0.15, upkeep: 0.05, manpower: 300, buildDays: 10, targets: [], attackRange: 0, attackModifiers: NONE, defenseModifiers: LAND_DEFENSE, requiresTech: 'swat_tactics', requiresBuilding: 'police_station', crimeReduction: 0.2, description: 'Elite police. Crushes organised crime and riots.' },
  fighter: { id: 'fighter', name: 'Fighter Wing', icon: '✈️', domain: 'air', attack: 20, defense: 14, speed: 8, cost: 5, upkeep: 1.5, manpower: 400, buildDays: 45, targets: ['air', 'land', 'sea'], attackRange: 1, attackModifiers: ['airAttack'], defenseModifiers: NONE, requiresTech: 'aviation', requiresBuilding: 'airbase', airRange: 14, description: 'Air superiority and ground support.' },
  bomber: { id: 'bomber', name: 'Bomber Wing', icon: '🛩️', domain: 'air', attack: 32, defense: 8, speed: 6, cost: 8, upkeep: 2.5, manpower: 600, buildDays: 55, targets: ['land', 'sea'], attackRange: 1, attackModifiers: ['airAttack'], defenseModifiers: NONE, requiresTech: 'strategic_bombing', requiresBuilding: 'airbase', airRange: 24, description: 'Devastating strikes on ground and naval targets.' },
  destroyer: { id: 'destroyer', name: 'Destroyer Flotilla', icon: '🚢', domain: 'sea', attack: 16, defense: 14, speed: 2.6, cost: 2, upkeep: 0.4, manpower: 300, buildDays: 60, targets: ['sea', 'air'], attackRange: 1, attackModifiers: ['navalAttack'], defenseModifiers: NONE, requiresTech: 'dreadnought', requiresBuilding: 'port', description: 'Escorts convoys, hunts submarines.' },
  submarine: { id: 'submarine', name: 'Submarine Pack', icon: '🐟', domain: 'sea', attack: 22, defense: 8, speed: 2, cost: 3, upkeep: 0.5, manpower: 100, buildDays: 60, targets: ['sea'], attackRange: 1, attackModifiers: ['navalAttack'], defenseModifiers: NONE, requiresTech: 'submarines', requiresBuilding: 'port', description: 'Silent hunter of ships and transports.' },
  battleship: { id: 'battleship', name: 'Battleship', icon: '⛴️', domain: 'sea', attack: 34, defense: 30, speed: 1.8, cost: 5, upkeep: 1, manpower: 1500, buildDays: 120, targets: ['sea', 'land'], attackRange: 2, attackModifiers: ['navalAttack'], defenseModifiers: NONE, requiresTech: 'dreadnought', requiresBuilding: 'port', description: 'Heavy guns. Bombards the coast.' },
  carrier: { id: 'carrier', name: 'Aircraft Carrier', icon: '🛳️', domain: 'sea', attack: 12, defense: 22, speed: 2, cost: 13, upkeep: 1.5, manpower: 5000, buildDays: 180, targets: ['sea', 'air'], attackRange: 1, attackModifiers: ['navalAttack'], defenseModifiers: NONE, requiresTech: 'carriers', requiresBuilding: 'port', isAirbase: true, description: 'Floating airbase: extends aircraft range anywhere.' },
};

export const UNIT_LIST: readonly UnitDef[] = Object.values(UNITS);

/** Icon used for land units while they are at sea. */
export const TRANSPORT_ICON = '🚤';

/** Named balance constants. Never put magic numbers in systems – add them here. */
export const BALANCE = {
  /** Simulation */
  ticksPerSecondBySpeed: [0, 1, 3, 6, 12, 24] as const,
  aiThinkIntervalDays: 4,

  /** Economy */
  baseGdpGrowth: 2.0,
  baseCivilianSpending: 0.2,
  baseInflation: 2.0,
  interestRateBase: 0.035,
  startingMoneyShareOfGdp: 0.03,
  occupiedGdpShareForController: 0.3,
  puppetTributeShare: 0.15,
  warGdpGrowthPenalty: 0.8,
  basePopulationGrowth: 0.9,
  cityTierGdpBonus: 0.12,
  factoryGdpBonus: 0.06,

  /** Manpower */
  manpowerRegenPerMonth: 0.08,
  barracksManpowerBonus: 0.1,
  housingManpowerBonus: 0.05,

  /** Research */
  researchBase: 0.6,
  researchGdpFactor: 0.045,
  researchPerLab: 0.8,
  aheadOfTimePenaltyPerYear: 0.08,

  /** Stability */
  stabilityDriftPerDay: 0.08,
  neutralTaxRate: 0.25,
  taxStabilityPenalty: 110,
  lowTaxStabilityBonus: 40,
  civilWarThreshold: 22,
  civilWarChancePerPoint: 0.012,
  riotThreshold: 35,
  capitalLostPenalty: 20,
  occupationPenalty: 30,

  /** Crime */
  crimeDriftPerDay: 0.05,
  policeStationCrimeReduction: 0.12,

  /** Combat */
  baseDamage: 10,
  embarkedDefenseFactor: 0.3,
  bunkerDefensePerLevel: 0.25,
  healPerDay: 1.2,
  winterAttrition: 0.35,
  outOfRangeAirAttrition: 3,
  transportSpeed: 2.2,

  /** Weapons */
  missileBaseRange: 7,
  siloRangeWithoutIcbm: 30,
  missileCostModern: 0.05,
  missileCooldownDays: 3,
  missileSpeedTilesPerDay: 40,
  conventionalBlastDamage: 45,
  nukeBaseRadius: 2.5,
  nukeCostModern: 4,
  nukeBuildDays: 90,
  falloutDays: 540,

  /** Political Power & Diplomacy */
  startingPoliticalPower: 100,
  politicalPowerBasePerDay: 4.5,
  maxPoliticalPower: 2000,
  justifyWarCost: 50,
  justifyWarValidDays: 365,
  declareWarCost: 25,
  partySwitchPpCost: 35,
  partySwitchStabilityCost: 6,

  /** Disasters */
  disasterCheckChancePerDay: 0.055,
  playerDisasterCooldownDays: 75,
  disasterReliefPpCost: 15,
  disasterReliefGdpShare: 0.004,

  /** City */
  maxCityTier: 5,
  tierUpgradeBaseCostModern: 4,
  tierUpgradeDays: 120,
  buildingSlotsPerTier: 4,
} as const;

export const CITY_TIER_NAMES = ['', 'Town', 'City', 'Large City', 'Metropolis', 'Megacity'] as const;

/** City metro population thresholds (millions) for initial tier 2..5. */
export const CITY_TIER_POPULATION = [0, 0, 0.4, 1.5, 4, 10] as const;

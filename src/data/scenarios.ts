import type { Box } from './biomes';
import type { GovernmentId, ScenarioId } from './types';

/**
 * A nation in a scenario. When `tag` equals a modern ISO code, every omitted field
 * is inherited from MODERN_NATIONS (so scenarios only list what differs).
 */
export interface ScenarioNationDef {
  tag: string;
  name?: string;
  color?: string;
  government?: GovernmentId;
  /** Geo region codes owned. Defaults to [tag] for modern codes. */
  regions?: readonly string[];
  /** City id; defaults to the modern capital or the largest owned city. */
  capital?: string;
  /** Total population in millions (otherwise modern × popScale). */
  population?: number;
  /** Total GDP in billions USD of the era (otherwise modern × gdpScale). */
  gdp?: number;
  overlord?: string;
  aggressive?: boolean;
}

/** Provinces of region `from` whose centre lies inside `box` change owner (or only controller). */
export interface RegionOverride {
  to: string;
  from: string;
  box: Box;
  occupyOnly?: boolean;
}

export interface ScenarioDef {
  id: ScenarioId;
  name: string;
  subtitle: string;
  year: number;
  startDate: string;
  description: string;
  icon: string;
  popScale: number;
  gdpScale: number;
  nations: readonly ScenarioNationDef[];
  overrides: readonly RegionOverride[];
  alliances: Record<string, readonly string[]>;
  /** Each entry: every nation of side A is at war with every nation of side B. */
  wars: readonly (readonly [readonly string[], readonly string[]])[];
  /** Nations that start with nuclear weapons and how many warheads. */
  nuclearArsenals: Record<string, number>;
}

const BRITISH_COLONIES_1914 = ['IRL', 'IND', 'PAK', 'BGD', 'MMR', 'LKA', 'EGY', 'SDN', 'SSD', 'KEN', 'UGA', 'ZMB', 'MWI', 'ZWE', 'BWA', 'LSO', 'SWZ', 'NGA', 'GHA', 'SLE', 'GMB', 'SOL', 'CYP', 'NCY', 'MLT', 'MYS', 'SGP', 'BRN', 'HKG', 'GUY', 'BLZ', 'JAM', 'TTO', 'BHS', 'FJI', 'SLB', 'VUT', 'ARE', 'QAT', 'BHR', 'KWT', 'MUS', 'MDV'];
const FRENCH_COLONIES_1914 = ['DZA', 'TUN', 'MAR', 'SEN', 'MLI', 'MRT', 'NER', 'GIN', 'CIV', 'BFA', 'BEN', 'TCD', 'CAF', 'COG', 'GAB', 'MDG', 'COM', 'DJI', 'VNM', 'LAO', 'KHM'];
const SOVIET_REPUBLICS = ['RUS', 'UKR', 'BLR', 'GEO', 'ARM', 'AZE', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK'];
const YUGOSLAV_LANDS = ['SRB', 'HRV', 'BIH', 'SVN', 'MNE', 'MKD', 'XKX'];

export const SCENARIOS: readonly ScenarioDef[] = [
  {
    id: 'modern',
    name: 'Modern Day',
    subtitle: '2026',
    year: 2026,
    startDate: '2026-01-01',
    icon: '🌐',
    description: 'Today\'s world: nuclear powers, drones, stealth fighters and a fragile global economy.',
    popScale: 1,
    gdpScale: 1,
    nations: [],
    overrides: [],
    alliances: {
      NATO: ['USA', 'CAN', 'GBR', 'FRA', 'DEU', 'ITA', 'ESP', 'PRT', 'NLD', 'BEL', 'LUX', 'NOR', 'DNK', 'ISL', 'POL', 'CZE', 'SVK', 'HUN', 'ROU', 'BGR', 'GRC', 'TUR', 'EST', 'LVA', 'LTU', 'SVN', 'HRV', 'ALB', 'MNE', 'MKD', 'FIN', 'SWE'],
      CSTO: ['RUS', 'BLR', 'KAZ', 'KGZ', 'TJK'],
    },
    wars: [],
    nuclearArsenals: { USA: 40, RUS: 45, CHN: 12, FRA: 6, GBR: 5, IND: 4, PAK: 4, ISR: 3, PRK: 2 },
  },
  {
    id: 'coldwar',
    name: 'Cold War',
    subtitle: '1962 – Cuban Missile Crisis',
    year: 1962,
    startDate: '1962-10-16',
    icon: '☢️',
    description: 'NATO versus the Warsaw Pact. Soviet missiles in Cuba. The world holds its breath.',
    popScale: 0.4,
    gdpScale: 0.013,
    nations: [
      { tag: 'SOV', name: 'Soviet Union', color: '#a01818', government: 'communist', regions: [...SOVIET_REPUBLICS, 'EST', 'LVA', 'LTU', 'MDA'], capital: 'moscow', population: 222, gdp: 350, aggressive: true },
      { tag: 'DDR', name: 'East Germany', color: '#8a3b3b', government: 'communist', regions: [], capital: 'berlin', population: 17, gdp: 30 },
      { tag: 'FRG', name: 'West Germany', color: '#5c5c5c', government: 'democracy', regions: ['DEU'], capital: 'cologne', population: 56, gdp: 100 },
      { tag: 'CSK', name: 'Czechoslovakia', color: '#4f8fa8', government: 'communist', regions: ['CZE', 'SVK'], capital: 'prague', population: 14, gdp: 22 },
      { tag: 'YUG', name: 'Yugoslavia', color: '#4a5d9c', government: 'communist', regions: YUGOSLAV_LANDS, capital: 'belgrade', population: 19, gdp: 14 },
      { tag: 'VDR', name: 'North Vietnam', color: '#b33a3a', government: 'communist', regions: [], capital: 'hanoi', population: 17, gdp: 3 },
      { tag: 'VNM', name: 'South Vietnam', government: 'authoritarian', capital: 'ho_chi_minh_city', population: 15, gdp: 3 },
      { tag: 'USA', population: 187, gdp: 605 },
      { tag: 'CHN', name: "People's Republic of China", government: 'communist', population: 670, gdp: 60 },
      { tag: 'TWN', name: 'Republic of China', government: 'authoritarian' },
      { tag: 'IND', population: 460, gdp: 42 },
      { tag: 'JPN', population: 95, gdp: 60 },
      { tag: 'GBR', regions: ['GBR', 'HKG', 'KEN', 'ZMB', 'MWI', 'ZWE', 'BWA', 'LSO', 'SWZ', 'GUY', 'BLZ', 'BHS', 'SGP', 'BRN', 'GMB', 'MUS', 'ARE', 'QAT', 'BHR', 'FJI', 'SLB', 'VUT', 'MDV'], population: 80, gdp: 82 },
      { tag: 'FRA', regions: ['FRA', 'DJI', 'COM'], population: 47, gdp: 76 },
      { tag: 'PRT', government: 'authoritarian', regions: ['PRT', 'AGO', 'MOZ', 'GNB', 'CPV', 'TLS', 'MAC'] },
      { tag: 'ESP', government: 'fascist', regions: ['ESP', 'ESH', 'GNQ'] },
      { tag: 'NLD', regions: ['NLD', 'SUR'] },
      { tag: 'PAK', regions: ['PAK', 'BGD'], government: 'authoritarian' },
      { tag: 'ZAF', regions: ['ZAF', 'NAM'], government: 'authoritarian' },
      { tag: 'ETH', name: 'Ethiopian Empire', government: 'absolute_monarchy', regions: ['ETH', 'ERI'] },
      { tag: 'SDN', regions: ['SDN', 'SSD'], government: 'authoritarian' },
      { tag: 'JOR', regions: ['JOR', 'PSE'] },
      { tag: 'AUS', regions: ['AUS', 'PNG'] },
      { tag: 'EGY', name: 'United Arab Republic', government: 'authoritarian' },
      { tag: 'IRN', name: 'Imperial State of Iran', government: 'absolute_monarchy' },
      { tag: 'LBY', name: 'Kingdom of Libya', government: 'absolute_monarchy' },
      { tag: 'AFG', name: 'Kingdom of Afghanistan', government: 'absolute_monarchy' },
      { tag: 'LKA', name: 'Ceylon' },
      { tag: 'MMR', name: 'Burma', government: 'authoritarian' },
      { tag: 'COD', name: 'Congo-Léopoldville', government: 'authoritarian' },
      { tag: 'KOR', government: 'authoritarian' },
      { tag: 'CUB', government: 'communist', aggressive: true },
      { tag: 'POL', government: 'communist' },
      { tag: 'HUN', government: 'communist' },
      { tag: 'ROU', government: 'communist' },
      { tag: 'BGR', government: 'communist' },
      { tag: 'ALB', government: 'communist' },
      { tag: 'MNG', government: 'communist' },
      { tag: 'GRC', government: 'constitutional_monarchy' },
      { tag: 'TZA', name: 'Tanganyika' },
    ],
    overrides: [
      { to: 'DDR', from: 'DEU', box: [10.5, 50.2, 15.1, 54.8] },
      { to: 'VDR', from: 'VNM', box: [100, 17, 110, 24] },
    ],
    alliances: {
      NATO: ['USA', 'CAN', 'GBR', 'FRA', 'FRG', 'ITA', 'BEL', 'NLD', 'LUX', 'NOR', 'DNK', 'ISL', 'PRT', 'GRC', 'TUR'],
      'Warsaw Pact': ['SOV', 'POL', 'DDR', 'CSK', 'HUN', 'ROU', 'BGR', 'ALB'],
    },
    wars: [],
    nuclearArsenals: { USA: 30, SOV: 14, GBR: 3, FRA: 1 },
  },
  {
    id: 'ww2',
    name: 'World War II',
    subtitle: '1939 – Invasion of Poland',
    year: 1939,
    startDate: '1939-09-01',
    icon: '⚔️',
    description: 'Germany invades Poland. Britain and France declare war. Japan fights in China.',
    popScale: 0.29,
    gdpScale: 0.005,
    nations: [
      { tag: 'GER', name: 'German Reich', color: '#4a4a4a', government: 'fascist', regions: ['DEU', 'AUT', 'CZE'], capital: 'berlin', population: 88, gdp: 48, aggressive: true },
      { tag: 'SLK', name: 'Slovak Republic', color: '#6b7fa3', government: 'fascist', regions: ['SVK'], capital: 'bratislava', overlord: 'GER' },
      { tag: 'ITA', name: 'Kingdom of Italy', color: '#4f8f4f', government: 'fascist', regions: ['ITA', 'LBY', 'ERI', 'ETH', 'SOM', 'ALB'], capital: 'rome', population: 55, gdp: 15, aggressive: true },
      { tag: 'JPN', name: 'Empire of Japan', government: 'fascist', regions: ['JPN', 'KOR', 'PRK', 'TWN'], capital: 'tokyo', population: 100, gdp: 25, aggressive: true },
      { tag: 'MAN', name: 'Manchukuo', color: '#b39b4a', government: 'authoritarian', regions: [], overlord: 'JPN', population: 40, gdp: 3 },
      { tag: 'SOV', name: 'Soviet Union', color: '#a01818', government: 'communist', regions: SOVIET_REPUBLICS, capital: 'moscow', population: 170, gdp: 60, aggressive: true },
      { tag: 'POL', name: 'Poland', government: 'authoritarian', population: 35, gdp: 7 },
      { tag: 'GBR', name: 'United Kingdom', regions: ['GBR', ...BRITISH_COLONIES_1914.filter((c) => c !== 'IRL' && c !== 'EGY'), 'ISR', 'PSE', 'JOR', 'TZA'], population: 530, gdp: 45 },
      { tag: 'FRA', name: 'French Republic', regions: ['FRA', ...FRENCH_COLONIES_1914, 'TGO', 'CMR', 'SYR', 'LBN'], population: 110, gdp: 22 },
      { tag: 'USA', regions: ['USA', 'PHL'], population: 147, gdp: 92 },
      { tag: 'CHN', name: 'Republic of China', government: 'authoritarian', population: 520, gdp: 16 },
      { tag: 'CAN', population: 11, gdp: 6 },
      { tag: 'AUS', regions: ['AUS', 'PNG'], population: 7, gdp: 5 },
      { tag: 'ZAF', name: 'Union of South Africa', regions: ['ZAF', 'NAM'] },
      { tag: 'NLD', regions: ['NLD', 'IDN', 'SUR'], population: 70, gdp: 6 },
      { tag: 'BEL', regions: ['BEL', 'COD', 'RWA', 'BDI'] },
      { tag: 'PRT', government: 'authoritarian', regions: ['PRT', 'AGO', 'MOZ', 'GNB', 'CPV', 'TLS', 'MAC'] },
      { tag: 'ESP', name: 'Spanish State', government: 'fascist', regions: ['ESP', 'ESH', 'GNQ'] },
      { tag: 'DNK', regions: ['DNK', 'ISL'] },
      { tag: 'ROU', name: 'Kingdom of Romania', government: 'authoritarian', regions: ['ROU', 'MDA'] },
      { tag: 'HUN', name: 'Kingdom of Hungary', government: 'authoritarian' },
      { tag: 'BGR', name: 'Tsardom of Bulgaria', government: 'authoritarian' },
      { tag: 'YUG', name: 'Kingdom of Yugoslavia', color: '#4a5d9c', government: 'absolute_monarchy', regions: YUGOSLAV_LANDS, capital: 'belgrade' },
      { tag: 'GRC', name: 'Kingdom of Greece', government: 'authoritarian' },
      { tag: 'TUR', government: 'authoritarian' },
      { tag: 'IRN', name: 'Imperial State of Iran', government: 'absolute_monarchy' },
      { tag: 'IRQ', name: 'Kingdom of Iraq', government: 'constitutional_monarchy' },
      { tag: 'EGY', name: 'Kingdom of Egypt', government: 'constitutional_monarchy' },
      { tag: 'SAU', government: 'absolute_monarchy' },
      { tag: 'AFG', name: 'Kingdom of Afghanistan', government: 'absolute_monarchy' },
      { tag: 'THA', name: 'Thailand', government: 'authoritarian' },
      { tag: 'BRA', government: 'authoritarian' },
      { tag: 'EST', government: 'authoritarian' },
      { tag: 'LVA', government: 'authoritarian' },
      { tag: 'LTU', government: 'authoritarian' },
      { tag: 'MNG', name: "Mongolian People's Republic", government: 'communist' },
    ],
    overrides: [
      { to: 'GER', from: 'POL', box: [14, 50.0, 16.8, 54.6] },
      { to: 'GER', from: 'POL', box: [16.8, 50.0, 18.2, 51.4] },
      { to: 'GER', from: 'POL', box: [19.3, 53.3, 22.9, 54.5] },
      { to: 'GER', from: 'POL', box: [18.4, 54.2, 19.0, 54.5] },
      { to: 'GER', from: 'RUS', box: [19.5, 54.2, 23, 55.5] },
      { to: 'POL', from: 'BLR', box: [23, 51.2, 27.3, 56] },
      { to: 'POL', from: 'UKR', box: [22, 47.8, 26.6, 52] },
      { to: 'POL', from: 'LTU', box: [24.5, 54, 26.9, 55.6] },
      { to: 'MAN', from: 'CHN', box: [119, 40.5, 135, 53.6] },
      { to: 'JPN', from: 'CHN', box: [111, 21.5, 123, 40.6], occupyOnly: true },
    ],
    alliances: {
      Axis: ['GER', 'ITA', 'SLK'],
      Allies: ['GBR', 'FRA', 'POL', 'CAN', 'AUS', 'NZL', 'ZAF'],
      Comintern: ['SOV', 'MNG'],
    },
    wars: [
      [['GER', 'SLK'], ['POL', 'GBR', 'FRA', 'CAN', 'AUS', 'NZL', 'ZAF']],
      [['JPN', 'MAN'], ['CHN']],
    ],
    nuclearArsenals: {},
  },
  {
    id: 'ww1',
    name: 'World War I',
    subtitle: '1914 – The Great War',
    year: 1914,
    startDate: '1914-08-04',
    icon: '🪖',
    description: 'The guns of August. Empires collide from the Marne to the Masurian Lakes.',
    popScale: 0.22,
    gdpScale: 0.0025,
    nations: [
      { tag: 'GER', name: 'German Empire', color: '#5d5d5d', government: 'absolute_monarchy', regions: ['DEU', 'NAM', 'TZA', 'RWA', 'BDI', 'CMR', 'TGO', 'PNG'], capital: 'berlin', population: 78, gdp: 12, aggressive: true },
      { tag: 'AUH', name: 'Austria-Hungary', color: '#e3c88f', government: 'absolute_monarchy', regions: ['AUT', 'HUN', 'CZE', 'SVK', 'SVN', 'HRV', 'BIH'], capital: 'vienna', population: 52, gdp: 5, aggressive: true },
      { tag: 'RUE', name: 'Russian Empire', color: '#3f6f3a', government: 'absolute_monarchy', regions: [...SOVIET_REPUBLICS, 'POL', 'FIN', 'EST', 'LVA', 'LTU', 'MDA'], capital: 'saint_petersburg', population: 170, gdp: 10 },
      { tag: 'OTT', name: 'Ottoman Empire', color: '#9b3b3b', government: 'absolute_monarchy', regions: ['TUR', 'SYR', 'LBN', 'ISR', 'PSE', 'JOR', 'IRQ', 'YEM'], capital: 'istanbul', population: 21, gdp: 1.6 },
      { tag: 'GBR', name: 'United Kingdom', regions: ['GBR', ...BRITISH_COLONIES_1914], population: 420, gdp: 14 },
      { tag: 'FRA', name: 'French Republic', regions: ['FRA', ...FRENCH_COLONIES_1914], population: 90, gdp: 7 },
      { tag: 'ITA', name: 'Kingdom of Italy', color: '#4f8f4f', government: 'constitutional_monarchy', regions: ['ITA', 'LBY', 'ERI', 'SOM'], population: 37, gdp: 4 },
      { tag: 'SRB', name: 'Kingdom of Serbia', government: 'constitutional_monarchy', regions: ['SRB', 'MKD', 'XKX'], population: 4.5, gdp: 0.3 },
      { tag: 'MNE', name: 'Kingdom of Montenegro', government: 'absolute_monarchy' },
      { tag: 'ALB', name: 'Principality of Albania', government: 'absolute_monarchy' },
      { tag: 'GRC', name: 'Kingdom of Greece', government: 'constitutional_monarchy' },
      { tag: 'BGR', name: 'Tsardom of Bulgaria', government: 'absolute_monarchy' },
      { tag: 'ROU', name: 'Kingdom of Romania', government: 'constitutional_monarchy' },
      { tag: 'JPN', name: 'Empire of Japan', government: 'constitutional_monarchy', regions: ['JPN', 'KOR', 'PRK', 'TWN'], population: 70, gdp: 3 },
      { tag: 'CHN', name: 'Republic of China', government: 'authoritarian', population: 430, gdp: 4 },
      { tag: 'MNG', name: 'Bogd Khanate of Mongolia', government: 'theocracy' },
      { tag: 'USA', regions: ['USA', 'PHL'], population: 108, gdp: 37 },
      { tag: 'CAN', name: 'Dominion of Canada', population: 8, gdp: 2.5 },
      { tag: 'AUS', population: 5, gdp: 1.5 },
      { tag: 'NZL', name: 'Dominion of New Zealand' },
      { tag: 'ZAF', name: 'Union of South Africa' },
      { tag: 'NLD', regions: ['NLD', 'IDN', 'SUR'] },
      { tag: 'BEL', regions: ['BEL', 'COD'] },
      { tag: 'PRT', regions: ['PRT', 'AGO', 'MOZ', 'GNB', 'CPV', 'TLS', 'MAC'] },
      { tag: 'ESP', regions: ['ESP', 'ESH', 'GNQ'] },
      { tag: 'DNK', regions: ['DNK', 'ISL'] },
      { tag: 'IRN', name: 'Persia', government: 'constitutional_monarchy' },
      { tag: 'AFG', name: 'Emirate of Afghanistan', government: 'absolute_monarchy' },
      { tag: 'SAU', name: 'Emirate of Nejd', government: 'absolute_monarchy' },
      { tag: 'OMN', name: 'Muscat and Oman', government: 'absolute_monarchy' },
      { tag: 'ETH', name: 'Ethiopian Empire', government: 'absolute_monarchy', regions: ['ETH'] },
      { tag: 'THA', name: 'Siam', government: 'absolute_monarchy' },
      { tag: 'NPL', name: 'Kingdom of Nepal', government: 'absolute_monarchy' },
      { tag: 'MEX', government: 'authoritarian' },
    ],
    overrides: [
      { to: 'GER', from: 'POL', box: [14, 49.9, 18.9, 55] },
      { to: 'GER', from: 'POL', box: [18.9, 53.1, 23, 55] },
      { to: 'GER', from: 'RUS', box: [19.5, 54.2, 23, 55.5] },
      { to: 'GER', from: 'LTU', box: [20.9, 55.2, 22, 56] },
      { to: 'GER', from: 'FRA', box: [5.8, 47.4, 8.3, 49.6] },
      { to: 'AUH', from: 'POL', box: [18.9, 49, 24.2, 50.6] },
      { to: 'AUH', from: 'UKR', box: [22, 47.6, 26.6, 50.4] },
      { to: 'AUH', from: 'ROU', box: [21, 45.3, 25.8, 48.2] },
      { to: 'AUH', from: 'SRB', box: [18.8, 44.9, 21.5, 46.2] },
      { to: 'AUH', from: 'ITA', box: [10.4, 45.6, 14, 47.1] },
      { to: 'OTT', from: 'SAU', box: [34, 16, 42, 29.5] },
      { to: 'AUS', from: 'PNG', box: [140, -11, 151, -7.5] },
    ],
    alliances: {
      'Triple Entente': ['FRA', 'GBR', 'RUE', 'SRB', 'MNE', 'BEL', 'CAN', 'AUS', 'NZL', 'ZAF'],
      'Central Powers': ['GER', 'AUH'],
    },
    wars: [[['GER', 'AUH'], ['SRB', 'RUE', 'FRA', 'GBR', 'BEL', 'MNE', 'CAN', 'AUS', 'NZL', 'ZAF']]],
    nuclearArsenals: {},
  },
];

export const SCENARIO_BY_ID = Object.fromEntries(SCENARIOS.map((s) => [s.id, s])) as Record<ScenarioId, ScenarioDef>;

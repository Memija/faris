import type { GovernmentId, Modifiers } from './types';

/**
 * Formable nations: a nation listed in `from` that controls enough of the
 * `requiredCities` can transform into this historic state.
 */
export interface FormableDef {
  id: string;
  name: string;
  color: string;
  /** Nation tags (modern ISO codes or scenario tags) allowed to form it. */
  from: readonly string[];
  requiredCities: readonly string[];
  /** Defaults to all required cities. */
  minCities?: number;
  government?: GovernmentId;
  modifiers: Modifiers;
  description: string;
}

export const FORMABLES: readonly FormableDef[] = [
  { id: 'german_empire', name: 'German Empire', color: '#4b4b4b', from: ['DEU', 'FRG', 'DDR', 'GER'], requiredCities: ['berlin', 'munich', 'hamburg', 'kaliningrad', 'wroclaw', 'gdansk', 'strasbourg', 'poznan'], minCities: 6, government: 'constitutional_monarchy', modifiers: { productionSpeed: 0.1, landAttack: 0.05, stability: 5 }, description: 'Reunite the lands of the Kaiserreich.' },
  { id: 'prussia', name: 'Kingdom of Prussia', color: '#2f3f5f', from: ['DEU', 'FRG', 'DDR', 'GER', 'POL'], requiredCities: ['berlin', 'kaliningrad', 'gdansk', 'wroclaw', 'cologne'], minCities: 4, government: 'absolute_monarchy', modifiers: { landAttack: 0.1, manpowerRate: 0.005 }, description: 'Revive the Prussian military state.' },
  { id: 'austria_hungary', name: 'Austria-Hungary', color: '#e3c88f', from: ['AUT', 'HUN'], requiredCities: ['vienna', 'budapest', 'prague', 'krakow', 'lviv', 'zagreb', 'ljubljana', 'sarajevo', 'bratislava', 'trieste'], minCities: 7, government: 'constitutional_monarchy', modifiers: { stability: 5, manpowerRate: 0.005 }, description: 'Restore the Danube Monarchy.' },
  { id: 'russian_empire', name: 'Russian Empire', color: '#3f6f3a', from: ['RUS', 'SOV'], requiredCities: ['moscow', 'saint_petersburg', 'kyiv', 'minsk', 'warsaw', 'helsinki', 'tbilisi', 'riga', 'vilnius', 'tashkent'], minCities: 8, government: 'absolute_monarchy', modifiers: { manpowerRate: 0.01, stability: 5 }, description: 'The Tsar returns.' },
  { id: 'soviet_union', name: 'Soviet Union', color: '#a01818', from: ['RUS', 'BLR', 'UKR', 'KAZ', 'RUE'], requiredCities: ['moscow', 'kyiv', 'minsk', 'tbilisi', 'baku', 'tashkent', 'almaty', 'yerevan', 'riga', 'vilnius', 'tallinn', 'chisinau'], minCities: 9, government: 'communist', modifiers: { productionSpeed: 0.15, manpowerRate: 0.01 }, description: 'Reunite the fifteen republics.' },
  { id: 'ottoman_empire', name: 'Ottoman Empire', color: '#9b3b3b', from: ['TUR'], requiredCities: ['istanbul', 'ankara', 'cairo', 'baghdad', 'damascus', 'jerusalem', 'mecca', 'beirut', 'sofia', 'belgrade', 'tripoli'], minCities: 7, government: 'absolute_monarchy', modifiers: { stability: 8, taxEfficiency: 0.1 }, description: 'The Sublime Porte rises again.' },
  { id: 'roman_empire', name: 'Roman Empire', color: '#7b2d8b', from: ['ITA', 'GRC', 'TUR'], requiredCities: ['rome', 'milan', 'istanbul', 'athens', 'alexandria', 'tunis', 'marseille', 'barcelona', 'jerusalem'], minCities: 9, government: 'absolute_monarchy', modifiers: { stability: 10, landAttack: 0.1, taxEfficiency: 0.1 }, description: 'SPQR. Restore the Mare Nostrum.' },
  { id: 'byzantine_empire', name: 'Byzantine Empire', color: '#6a2c70', from: ['GRC'], requiredCities: ['athens', 'istanbul', 'thessaloniki', 'izmir', 'ankara'], minCities: 4, government: 'absolute_monarchy', modifiers: { stability: 6, research: 0.05 }, description: 'Constantinople returns to Greek hands.' },
  { id: 'british_empire', name: 'British Empire', color: '#b5121b', from: ['GBR'], requiredCities: ['london', 'new_delhi', 'cairo', 'cape_town', 'sydney', 'ottawa', 'singapore', 'hong_kong', 'lagos', 'nairobi'], minCities: 7, government: 'constitutional_monarchy', modifiers: { navalAttack: 0.15, taxEfficiency: 0.1 }, description: 'The empire on which the sun never sets.' },
  { id: 'french_empire', name: 'French Colonial Empire', color: '#1f4e9c', from: ['FRA'], requiredCities: ['paris', 'algiers', 'dakar', 'hanoi', 'tunis', 'casablanca'], minCities: 5, modifiers: { taxEfficiency: 0.1, stability: 4 }, description: 'La plus grande France.' },
  { id: 'spanish_empire', name: 'Spanish Empire', color: '#d8a31a', from: ['ESP'], requiredCities: ['madrid', 'lisbon', 'mexico_city', 'lima', 'bogota', 'buenos_aires', 'manila', 'havana'], minCities: 6, government: 'absolute_monarchy', modifiers: { taxEfficiency: 0.15, navalAttack: 0.1 }, description: 'Plus Ultra.' },
  { id: 'polish_lithuanian_commonwealth', name: 'Polish–Lithuanian Commonwealth', color: '#c55a6a', from: ['POL', 'LTU'], requiredCities: ['warsaw', 'vilnius', 'krakow', 'kyiv', 'minsk', 'riga', 'lviv'], minCities: 6, modifiers: { stability: 6, landAttack: 0.05 }, description: 'From sea to sea.' },
  { id: 'yugoslavia', name: 'Yugoslavia', color: '#4a5d9c', from: ['SRB', 'HRV', 'SVN', 'BIH', 'MNE', 'MKD'], requiredCities: ['belgrade', 'zagreb', 'ljubljana', 'sarajevo', 'podgorica', 'skopje'], government: 'communist', modifiers: { stability: 5, manpowerRate: 0.005 }, description: 'Brotherhood and unity.' },
  { id: 'czechoslovakia', name: 'Czechoslovakia', color: '#4f8fa8', from: ['CZE', 'SVK'], requiredCities: ['prague', 'bratislava'], modifiers: { productionSpeed: 0.05 }, description: 'Reunite Czechs and Slovaks.' },
  { id: 'gran_colombia', name: 'Gran Colombia', color: '#e0c341', from: ['COL', 'VEN', 'ECU', 'PAN'], requiredCities: ['bogota', 'caracas', 'quito', 'panama_city'], modifiers: { stability: 6 }, description: "Bolívar's dream fulfilled." },
  { id: 'empire_of_japan', name: 'Empire of Japan', color: '#e6e1d3', from: ['JPN'], requiredCities: ['tokyo', 'seoul', 'taipei', 'shanghai', 'beijing', 'manila', 'singapore', 'jakarta'], minCities: 6, government: 'absolute_monarchy', modifiers: { navalAttack: 0.15, productionSpeed: 0.1 }, description: 'The Greater East Asia sphere.' },
  { id: 'qing_empire', name: 'Qing Empire', color: '#e3b23c', from: ['CHN', 'TWN'], requiredCities: ['beijing', 'shanghai', 'ulaanbaatar', 'taipei', 'lhasa', 'urumqi', 'vladivostok'], minCities: 6, government: 'absolute_monarchy', modifiers: { stability: 8, manpowerRate: 0.005 }, description: 'The Mandate of Heaven restored.' },
  { id: 'mongol_empire', name: 'Mongol Empire', color: '#5e8c61', from: ['MNG'], requiredCities: ['ulaanbaatar', 'beijing', 'moscow', 'baghdad', 'samarkand', 'kyiv', 'tehran'], minCities: 5, government: 'absolute_monarchy', modifiers: { landAttack: 0.15, armorAttack: 0.1 }, description: 'The largest contiguous empire in history.' },
  { id: 'persian_empire', name: 'Persian Empire', color: '#3c8d7a', from: ['IRN'], requiredCities: ['tehran', 'baghdad', 'kabul', 'baku', 'ashgabat', 'damascus'], minCities: 5, government: 'absolute_monarchy', modifiers: { stability: 6, taxEfficiency: 0.1 }, description: 'King of Kings.' },
  { id: 'mughal_empire', name: 'Mughal Empire', color: '#2e8b57', from: ['IND', 'PAK', 'BGD'], requiredCities: ['new_delhi', 'mumbai', 'dhaka', 'lahore', 'kabul', 'karachi'], minCities: 5, modifiers: { taxEfficiency: 0.1, manpowerRate: 0.005 }, description: 'Unite the subcontinent.' },
  { id: 'kalmar_union', name: 'Kalmar Union', color: '#7aa5c9', from: ['DNK', 'NOR', 'SWE'], requiredCities: ['copenhagen', 'oslo', 'stockholm', 'helsinki', 'reykjavik'], minCities: 4, government: 'constitutional_monarchy', modifiers: { research: 0.05, navalAttack: 0.1 }, description: 'One crown for the North.' },
  { id: 'inca_empire', name: 'Inca Empire', color: '#b5651d', from: ['PER', 'BOL', 'ECU'], requiredCities: ['lima', 'quito', 'la_paz', 'santiago'], government: 'absolute_monarchy', modifiers: { stability: 6 }, description: 'Tawantinsuyu reborn.' },
  { id: 'united_arab_republic', name: 'United Arab Republic', color: '#6b8e23', from: ['EGY', 'SYR', 'IRQ'], requiredCities: ['cairo', 'damascus', 'baghdad'], government: 'authoritarian', modifiers: { stability: 5, manpowerRate: 0.005 }, description: 'Pan-Arab unity.' },
];

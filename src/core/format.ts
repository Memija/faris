const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Money is stored in billions of USD. */
export function formatMoney(billions: number): string {
  const sign = billions < 0 ? '-' : '';
  const v = Math.abs(billions);
  if (v >= 1000) return `${sign}$${(v / 1000).toFixed(2)}T`;
  if (v >= 1) return `${sign}$${v.toFixed(1)}B`;
  return `${sign}$${(v * 1000).toFixed(0)}M`;
}

/** Formats a count of people. */
export function formatPeople(people: number): string {
  const v = Math.abs(people);
  if (v >= 1e9) return `${(people / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(people / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(people / 1e3).toFixed(0)}K`;
  return `${Math.round(people)}`;
}

export const formatPercent = (value: number, digits = 1) => `${value.toFixed(digits)}%`;
export const formatSigned = (value: number, digits = 1) => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;

export const formatDate = (date: Date) => `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;

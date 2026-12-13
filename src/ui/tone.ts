export type Tone = 'good' | 'bad' | 'warn' | undefined;

/** good when value is at least `goodAbove`, bad below `badBelow`. */
export const toneFor = (value: number, goodAbove: number, badBelow: number): Tone =>
  value >= goodAbove ? 'good' : value < badBelow ? 'bad' : undefined;

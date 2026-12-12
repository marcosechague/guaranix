/**
 * How full a class gets in the demo history: evenings packed, mid-morning
 * quiet, Fridays and Saturdays lighter, and the first program the favorite.
 * Deterministic, so every reseed tells the same story.
 */
const HOUR_DEMAND: Record<number, number> = {
  5: 0.45,
  6: 0.62,
  7: 0.55,
  8: 0.4,
  9: 0.3,
  10: 0.26,
  11: 0.22,
  12: 0.3,
  13: 0.2,
  14: 0.2,
  15: 0.24,
  16: 0.36,
  17: 0.62,
  18: 0.9,
  19: 0.96,
  20: 0.74,
  21: 0.45,
};
const WEEKDAY_DEMAND = [0.5, 1.05, 1, 1.02, 0.95, 0.78, 0.7];
const PROGRAM_DEMAND = [1.06, 0.88, 0.72, 0.6, 0.55];

/** A tiny seeded generator (mulberry32): the same seed always gives the same numbers. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Share of the capacity booked for a class, between 5% and 100%. */
export function demandFor(
  slot: { hour: number; weekday: number; programRank: number },
  random: () => number,
): number {
  const base =
    (HOUR_DEMAND[slot.hour] ?? 0.3) *
    (WEEKDAY_DEMAND[slot.weekday] ?? 1) *
    (PROGRAM_DEMAND[slot.programRank] ?? 0.5);
  const noise = 0.88 + random() * 0.24;
  return Math.min(1, Math.max(0.05, base * noise));
}

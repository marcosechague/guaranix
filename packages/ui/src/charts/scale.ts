/** Rounds an axis maximum up to a round step (1, 1.5, 2, 2.5, 3, 4, 5, 6, 8) times a power of ten, so ticks read clean. */
export function niceMaximum(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step =
    [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((candidate) => candidate * power >= value) ?? 10;
  return step * power;
}

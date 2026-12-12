/**
 * What a mark means, not which color it is: `primary` is the main series (the
 * center's accent), `warning` is money or people that need attention, `muted`
 * is context. Text never takes these colors; it stays in the text inks.
 */
export type ChartTone = 'primary' | 'warning' | 'muted';

export const toneFill: Record<ChartTone, string> = {
  primary: 'bg-accent-strong',
  warning: 'bg-warning',
  muted: 'bg-border',
};

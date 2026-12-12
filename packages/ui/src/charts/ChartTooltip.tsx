import type { ReactNode } from 'react';

export interface ChartTooltipProps {
  /** Horizontal anchor, 0 to 100, as a share of the plot's width. */
  left: number;
  /** Vertical anchor, 0 to 100, from the top of the plot. */
  top: number;
  children: ReactNode;
}

/**
 * The floating label over the mark under the pointer or keyboard focus. It is
 * clamped inside the plot so it never pushes the page sideways on a phone.
 */
export function ChartTooltip({ left, top, children }: ChartTooltipProps) {
  return (
    <div
      role="status"
      className="gx-glass pointer-events-none absolute z-10 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-md border border-border px-2.5 py-1.5 text-xs leading-snug font-semibold text-text shadow-lg"
      style={{
        left: `clamp(5.5rem, ${left}%, calc(100% - 5.5rem))`,
        top: `calc(${top}% - 0.5rem)`,
      }}
    >
      {children}
    </div>
  );
}

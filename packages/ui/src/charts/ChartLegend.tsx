import { classNames } from '../lib/class-names';
import { toneFill, type ChartTone } from './chart-tones';

export interface ChartLegendProps {
  items: readonly { label: string; tone: ChartTone }[];
  className?: string | undefined;
}

/** Names each series next to its swatch, so color is never the only cue. */
export function ChartLegend({ items, className }: ChartLegendProps) {
  return (
    <ul
      className={classNames(
        'flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary',
        className,
      )}
    >
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={classNames('size-2.5 rounded-xs', toneFill[item.tone])}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

import { classNames } from '../lib/class-names';
import { toneFill, type ChartTone } from './chart-tones';

export interface RankedBar {
  key: string;
  label: string;
  /** Second line: the figures behind the bar. */
  detail: string;
  /** The number shown at the right, already formatted. */
  value: string;
  /** 0 to 1: how much of the track the bar fills. */
  ratio: number;
  tone?: ChartTone;
  /** The program's own color, as a dot next to the name. */
  dotColor?: string | null;
}

export interface RankedBarListProps {
  items: readonly RankedBar[];
  label: string;
  className?: string | undefined;
}

/** A ranked list where each row carries a horizontal bar: easy to compare, easy to read on a phone. */
export function RankedBarList({ items, label, className }: RankedBarListProps) {
  return (
    <ol aria-label={label} className={classNames('flex flex-col gap-3.5', className)}>
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-text">
              {item.dotColor ? (
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.dotColor }}
                />
              ) : null}
              <span className="truncate">{item.label}</span>
            </span>
            <span className="font-display text-base font-bold text-text tabular-nums">
              {item.value}
            </span>
          </div>
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-surface-sunken">
            <div
              className={classNames(
                'gx-grow-right h-full rounded-full',
                toneFill[item.tone ?? 'primary'],
              )}
              style={{ width: `${Math.max(2, Math.min(item.ratio, 1) * 100)}%` }}
            />
          </div>
          <span className="text-xs text-text-secondary">{item.detail}</span>
        </li>
      ))}
    </ol>
  );
}

import { useState } from 'react';
import { classNames } from '../lib/class-names';
import { ChartTooltip } from './ChartTooltip';
import { niceMaximum } from './scale';
import { toneFill, type ChartTone } from './chart-tones';

export interface ColumnDatum {
  key: string;
  /** Under the column; leave empty to skip a label in a crowded axis. */
  label: string;
  /** Stacked from the baseline up, in this order. */
  segments: readonly { value: number; tone: ChartTone }[];
  /** What the tooltip and screen readers say about this column. */
  description: string;
}

export interface ColumnChartProps {
  data: readonly ColumnDatum[];
  /** Formats the axis ticks (`₲ 2 M`, `40`). */
  formatTick: (value: number) => string;
  /** Short name of the whole chart for screen readers. */
  label: string;
  className?: string | undefined;
}

const TICKS = [1, 0.5, 0] as const;

/**
 * Vertical columns, single or stacked, on one recessive axis. Thin marks with
 * rounded tops, a 2 px gap between columns and between stacked segments.
 */
export function ColumnChart({ data, formatTick, label, className }: ColumnChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const maximum = niceMaximum(
    Math.max(0, ...data.map((datum) => datum.segments.reduce((sum, part) => sum + part.value, 0))),
  );
  const activeDatum = active === null ? undefined : data[active];
  const activeTotal = activeDatum?.segments.reduce((sum, part) => sum + part.value, 0) ?? 0;
  return (
    <figure className={classNames('flex flex-col gap-2', className)} aria-label={label}>
      <div className="flex h-48 gap-2 sm:h-56">
        <div
          aria-hidden="true"
          className="flex flex-col justify-between pb-6 text-right text-[11px] text-text-secondary tabular-nums"
        >
          {TICKS.map((tick) => (
            <span key={tick} className="-translate-y-1/2 first:translate-y-0 last:translate-y-1/2">
              {formatTick(maximum * tick)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between"
          >
            {TICKS.map((tick) => (
              <span
                key={tick}
                className={classNames(
                  'border-t',
                  tick === 0 ? 'border-border' : 'border-dashed border-divider',
                )}
              />
            ))}
          </div>
          <ol
            className="relative flex h-full items-stretch gap-0.5"
            onMouseLeave={() => setActive(null)}
          >
            {data.map((datum, index) => (
              <li
                key={datum.key}
                tabIndex={0}
                aria-label={datum.description}
                className="group flex min-w-0 flex-1 cursor-default flex-col outline-none"
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
              >
                <div className="relative flex flex-1 flex-col justify-end">
                  <div
                    className="gx-grow-up flex flex-col-reverse gap-0.5"
                    style={{
                      height: `${(datum.segments.reduce((sum, part) => sum + part.value, 0) / maximum) * 100}%`,
                    }}
                  >
                    {datum.segments.map((segment, part) =>
                      segment.value > 0 ? (
                        <span
                          key={part}
                          className={classNames(
                            'mx-auto w-full max-w-9 min-h-0.5 last:rounded-t-[4px]',
                            toneFill[segment.tone],
                            active !== null && active !== index ? 'opacity-45' : null,
                            'transition-opacity group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent-strong',
                          )}
                          style={{ flexGrow: segment.value }}
                        />
                      ) : null,
                    )}
                  </div>
                </div>
                <span aria-hidden="true" className="relative h-6">
                  <span className="absolute top-1.5 left-1/2 -translate-x-1/2 text-[11px] whitespace-nowrap text-text-secondary">
                    {datum.label}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {activeDatum && active !== null ? (
            <ChartTooltip
              left={((active + 0.5) / data.length) * 100}
              top={Math.max(8, 100 - (activeTotal / maximum) * 100) * 0.85}
            >
              {activeDatum.description}
            </ChartTooltip>
          ) : null}
        </div>
      </div>
    </figure>
  );
}

import type { CSSProperties } from 'react';
import { useState } from 'react';
import { classNames } from '../lib/class-names';
import { ChartTooltip } from './ChartTooltip';

export interface HeatmapCell {
  row: number;
  column: number;
  /** 0 to 1; drives the shade. */
  value: number;
  description: string;
}

export interface HeatmapGridProps {
  rows: readonly { key: number; label: string }[];
  columns: readonly { key: number; label: string }[];
  cells: readonly HeatmapCell[];
  label: string;
  emptyLabel: string;
  legend: { less: string; more: string };
  className?: string | undefined;
}

/** The darkest step still leaves the cell lighter than plain accent text needs. */
const SHADE_FLOOR = 12;

/**
 * A weekday × hour grid shaded on one hue (sequential): the darker, the fuller.
 * Empty slots stay as a dashed outline, so "no class" never reads as "empty class".
 */
export function HeatmapGrid({
  rows,
  columns,
  cells,
  label,
  emptyLabel,
  legend,
  className,
}: HeatmapGridProps) {
  const [active, setActive] = useState<HeatmapCell | null>(null);
  const byKey = new Map(cells.map((cell) => [`${cell.row}|${cell.column}`, cell]));
  const template = { gridTemplateColumns: `2.5rem repeat(${columns.length}, minmax(0, 1fr))` };
  return (
    <figure aria-label={label} className={classNames('flex flex-col gap-3', className)}>
      <div className="relative" onMouseLeave={() => setActive(null)}>
        <div className="grid gap-1" style={template}>
          <span aria-hidden="true" />
          {columns.map((column) => (
            <span
              key={column.key}
              aria-hidden="true"
              className="truncate text-center text-[11px] text-text-secondary tabular-nums"
            >
              {column.label}
            </span>
          ))}
          {rows.map((row) => (
            <div key={row.key} className="contents">
              <span className="self-center text-xs font-semibold text-text-secondary">
                {row.label}
              </span>
              {columns.map((column) => {
                const cell = byKey.get(`${row.key}|${column.key}`);
                return cell ? (
                  <span
                    key={column.key}
                    tabIndex={0}
                    aria-label={cell.description}
                    className={classNames(
                      'gx-heat h-8 sm:h-9 rounded-[4px] outline-none transition-transform',
                      'hover:scale-110 focus-visible:scale-110 focus-visible:ring-2 focus-visible:ring-text',
                      active === cell ? 'ring-2 ring-text' : null,
                    )}
                    style={
                      {
                        '--gx-heat': `${SHADE_FLOOR + Math.round(cell.value * (100 - SHADE_FLOOR))}%`,
                      } as CSSProperties
                    }
                    onMouseEnter={() => setActive(cell)}
                    onFocus={() => setActive(cell)}
                    onBlur={() => setActive(null)}
                  />
                ) : (
                  <span
                    key={column.key}
                    title={emptyLabel}
                    aria-hidden="true"
                    className="h-8 sm:h-9 rounded-[4px] border border-dashed border-divider"
                  />
                );
              })}
            </div>
          ))}
        </div>
        {active ? (
          <ChartTooltip
            left={
              ((columns.findIndex((column) => column.key === active.column) + 0.5) /
                columns.length) *
                92 +
              8
            }
            top={((rows.findIndex((row) => row.key === active.row) + 1) / (rows.length + 1)) * 100}
          >
            {active.description}
          </ChartTooltip>
        ) : null}
      </div>
      <div
        aria-hidden="true"
        className="flex items-center justify-end gap-2 text-[11px] text-text-secondary"
      >
        {legend.less}
        {[0, 0.25, 0.5, 0.75, 1].map((step) => (
          <span
            key={step}
            className="gx-heat size-3 rounded-xs"
            style={{ '--gx-heat': `${SHADE_FLOOR + step * (100 - SHADE_FLOOR)}%` } as CSSProperties}
          />
        ))}
        {legend.more}
      </div>
    </figure>
  );
}

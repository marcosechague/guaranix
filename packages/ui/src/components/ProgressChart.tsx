import { useId } from 'react';
import { classNames } from '../lib/class-names';

export interface ProgressPoint {
  /** Calendar date, shown under the first and last points. */
  dateLabel: string;
  /** Higher is better, already comparable across entries (see `progressScore`). */
  score: number;
  /** What the entry was, as the person reads it ("72,5 kg × 5"). */
  valueLabel: string;
}

export interface ProgressChartProps {
  points: readonly ProgressPoint[];
  /** Names the chart for screen readers ("Evolución de Dominadas"). */
  label: string;
  className?: string;
}

const WIDTH = 320;
const HEIGHT = 120;
const PAD_X = 10;
const PAD_TOP = 22;
const PAD_BOTTOM = 22;

/**
 * One line, oldest to newest, with the best attempt marked and labelled. The
 * history list next to it is the table view, so values are never chart-only.
 */
export function ProgressChart({ points, label, className }: ProgressChartProps) {
  const titleId = useId();
  if (points.length < 2) return null;
  const scores = points.map((point) => point.score);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const span = max - min || 1;
  const step = (WIDTH - PAD_X * 2) / (points.length - 1);
  const coordinates = points.map((point, index) => ({
    ...point,
    x: PAD_X + index * step,
    y: PAD_TOP + (1 - (point.score - min) / span) * (HEIGHT - PAD_TOP - PAD_BOTTOM),
  }));
  const bestIndex = scores.lastIndexOf(max);
  const best = coordinates[bestIndex];
  const first = coordinates[0];
  const last = coordinates.at(-1);
  const path = coordinates
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-labelledby={titleId}
      className={classNames('h-auto w-full overflow-visible text-accent-text', className)}
    >
      <title id={titleId}>{label}</title>
      <line
        x1={PAD_X}
        x2={WIDTH - PAD_X}
        y1={HEIGHT - PAD_BOTTOM + 6}
        y2={HEIGHT - PAD_BOTTOM + 6}
        className="stroke-border"
        strokeWidth={1}
      />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {coordinates.map((point, index) => (
        <g key={index}>
          {/* A bigger invisible target so hovering or tapping near a point shows its value. */}
          <circle cx={point.x} cy={point.y} r={12} fill="transparent">
            <title>{`${point.dateLabel}: ${point.valueLabel}`}</title>
          </circle>
          <circle
            cx={point.x}
            cy={point.y}
            r={index === bestIndex ? 5 : 4}
            fill="currentColor"
            className="stroke-surface"
            strokeWidth={2}
            pointerEvents="none"
          />
        </g>
      ))}
      {best ? (
        <text
          x={best.x}
          y={best.y - 10}
          textAnchor={anchorFor(best.x)}
          className="fill-text text-micro font-semibold tabular-nums"
        >
          {best.valueLabel}
        </text>
      ) : null}
      {first && last ? (
        <>
          <text
            x={first.x}
            y={HEIGHT - 2}
            textAnchor="start"
            className="fill-text-secondary text-tiny"
          >
            {first.dateLabel}
          </text>
          <text
            x={last.x}
            y={HEIGHT - 2}
            textAnchor="end"
            className="fill-text-secondary text-tiny"
          >
            {last.dateLabel}
          </text>
        </>
      ) : null}
    </svg>
  );
}

/** Keeps the best's label inside the frame when it sits at an edge. */
function anchorFor(x: number): 'start' | 'middle' | 'end' {
  if (x < WIDTH * 0.2) return 'start';
  if (x > WIDTH * 0.8) return 'end';
  return 'middle';
}

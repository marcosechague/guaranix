import type { LucideIcon } from 'lucide-react';
import { Card } from '../components/Card';
import { classNames } from '../lib/class-names';

export type InsightTileTone = 'good' | 'warning' | 'info';

const toneClasses: Record<InsightTileTone, string> = {
  good: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-accent-soft text-accent-text',
};

export interface InsightTileProps {
  tone: InsightTileTone;
  icon: LucideIcon;
  title: string;
  detail: string;
}

/** One takeaway from a report: an icon that carries the tone, a short headline and why. */
export function InsightTile({ tone, icon: Icon, title, detail }: InsightTileProps) {
  return (
    <Card as="li" variant="nested" className="bg-surface-sunken/60">
      <div className="flex gap-3">
        <span
          className={classNames(
            'flex size-9 shrink-0 items-center justify-center rounded-pill',
            toneClasses[tone],
          )}
        >
          <Icon aria-hidden="true" size={18} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm font-semibold text-text">{title}</p>
          <p className="text-sm text-text-secondary">{detail}</p>
        </div>
      </div>
    </Card>
  );
}

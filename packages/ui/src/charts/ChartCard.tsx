import type { ReactNode } from 'react';
import { Card } from '../components/Card';
import { classNames } from '../lib/class-names';

export interface ChartCardProps {
  title: string;
  hint?: string;
  /** Next to the title: a legend or a headline figure. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
}

/** A card holding one chart: title and one line of help on top, the plot under it. */
export function ChartCard({ title, hint, aside, children, className }: ChartCardProps) {
  return (
    <Card className={classNames('min-w-0', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          {hint ? <p className="text-sm text-text-secondary">{hint}</p> : null}
        </div>
        {aside}
      </div>
      {children}
    </Card>
  );
}

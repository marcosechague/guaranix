import { reportInsights, t, type InsightTone } from '@guaranix/shared';
import type { ClassReport, EntryReport } from '@guaranix/shared/api';
import { Brodi, Card, InsightTile } from '@guaranix/ui';
import { Clock3, TrendingUp, TriangleAlert, type LucideIcon } from 'lucide-react';

const toneIcon: Record<InsightTone, LucideIcon> = {
  good: TrendingUp,
  warning: TriangleAlert,
  info: Clock3,
};

/** The report in plain words: what works, what to move and when people come. */
export function InsightsCard({
  classes,
  entries,
}: {
  classes: ClassReport | undefined;
  entries: EntryReport | undefined;
}) {
  const insights = reportInsights(classes, entries);
  return (
    <Card>
      <div className="flex items-center gap-3">
        <Brodi alt="" size={40} />
        <h2 className="font-display text-lg font-bold">{t('admin.reports.insightsTitle')}</h2>
      </div>
      {insights.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.reports.insightsEmpty')}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {insights.map((insight) => (
            <InsightTile key={insight.title} icon={toneIcon[insight.tone]} {...insight} />
          ))}
        </ul>
      )}
    </Card>
  );
}

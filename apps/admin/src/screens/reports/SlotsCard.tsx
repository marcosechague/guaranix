import { WEAK_SLOT_RATE, t, weekdayName } from '@guaranix/shared';
import type { ClassReport, ClassSlotFigures } from '@guaranix/shared/api';
import { ChartCard, RankedBarList, type ChartTone } from '@guaranix/ui';
import { percent } from './report-period';

const LISTED = 5;

const decimal = (value: number) => String(value).replace('.', ',');

function slotItems(
  slots: readonly ClassSlotFigures[],
  tone: (slot: ClassSlotFigures) => ChartTone,
) {
  return slots.map((slot) => ({
    key: `${slot.programName}-${slot.weekday}-${slot.time}`,
    label: `${weekdayName(slot.weekday)} ${slot.time} · ${slot.programName}`,
    dotColor: slot.programColor,
    value: percent(slot.occupancyRate),
    ratio: slot.occupancyRate,
    tone: tone(slot),
    detail: t('admin.reports.slots.row', {
      taken: decimal(slot.averageTaken),
      capacity: decimal(slot.averageCapacity),
      classes: slot.classes,
    }),
  }));
}

/** The five fullest and the five emptiest weekly slots, next to each other. */
export function SlotsCard({ report }: { report: ClassReport }) {
  const fullest = report.slots.slice(0, LISTED);
  const rest = report.slots.slice(LISTED);
  const weakest = rest.slice(-LISTED).reverse();
  return (
    <ChartCard title={t('admin.reports.slots.title')} hint={t('admin.reports.slots.hint')}>
      {report.slots.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.reports.slots.empty')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold tracking-widest text-text-secondary uppercase">
              {t('admin.reports.slots.fullest')}
            </h3>
            <RankedBarList
              label={t('admin.reports.slots.fullest')}
              items={slotItems(fullest, () => 'primary')}
            />
          </section>
          {weakest.length > 0 ? (
            <section className="flex flex-col gap-3">
              <h3 className="text-xs font-semibold tracking-widest text-text-secondary uppercase">
                {t('admin.reports.slots.weakest')}
              </h3>
              <RankedBarList
                label={t('admin.reports.slots.weakest')}
                items={slotItems(weakest, (slot) =>
                  slot.occupancyRate < WEAK_SLOT_RATE ? 'warning' : 'muted',
                )}
              />
            </section>
          ) : null}
        </div>
      )}
    </ChartCard>
  );
}

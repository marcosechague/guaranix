import { addDays, formatGuarani, reportInsights, weekdayName } from '@guaranix/shared';
import type { ClassSlotFigures } from '@guaranix/shared';
import type { ServiceContext } from '../context';
import { classReport, collectionReport, entryReport } from '../reports';

/** Four weeks: long enough for each weekly slot to have a few classes. */
const REPORT_DAYS = 28;
const LISTED_SLOTS = 5;
const COLLECTION_MONTHS = 6;

const percent = (rate: number | null) => (rate === null ? null : Math.round(rate * 100));

function slot(row: ClassSlotFigures) {
  return {
    when: `${weekdayName(row.weekday)} ${row.time}`,
    program: row.programName,
    occupancyPercent: percent(row.occupancyRate),
    averagePeople: row.averageTaken,
    capacity: row.averageCapacity,
    classes: row.classes,
  };
}

/**
 * The Reportes screen, condensed for Brodi: which disciplines and slots fill
 * up or stay empty, when people come in and how the fees are being paid.
 */
export async function reportSnapshot(context: ServiceContext, today: string) {
  const range = { from: addDays(today, -(REPORT_DAYS - 1)), to: today };
  const classes = await classReport(context, range);
  const entries = await entryReport(context, range);
  const collections = await collectionReport(context, { months: COLLECTION_MONTHS });
  const busiestHours = [...entries.byHour]
    .sort((first, second) => second.entries - first.entries)
    .slice(0, 3)
    .filter((row) => row.entries > 0)
    .map((row) => ({ hour: `${String(row.hour).padStart(2, '0')}:00`, entries: row.entries }));
  return {
    period: range,
    takeaways: reportInsights(classes, entries).map(
      (insight) => `${insight.title}. ${insight.detail}`,
    ),
    classes: {
      held: classes.classes,
      occupancyPercent: percent(classes.occupancyRate),
      attended: classes.attended,
      byDiscipline: classes.programs.map((program) => ({
        program: program.programName,
        classes: program.classes,
        attended: program.attended,
        averagePerClass: program.averageAttended,
        occupancyPercent: percent(program.occupancyRate),
      })),
      fullestSlots: classes.slots.slice(0, LISTED_SLOTS).map(slot),
      emptiestSlots: classes.slots.slice(-LISTED_SLOTS).reverse().map(slot),
    },
    entries: {
      countedFrom: entries.source === 'turnstile' ? 'turnstile' : 'class check-ins',
      total: entries.entries,
      refusedAtTurnstile: entries.denied,
      busiestHours,
    },
    feesByMonth: collections.months.map((month) => ({
      month: month.month,
      collected: formatGuarani(month.collectedGs),
      feesDue: formatGuarani(month.billedGs),
      feesPaid: formatGuarani(month.billedPaidGs),
      feesStillOwed: formatGuarani(month.billedOwedGs),
    })),
    paymentMethods: collections.byMethod.map((method) => ({
      method: method.method,
      amount: formatGuarani(method.amountGs),
      payments: method.payments,
    })),
  };
}

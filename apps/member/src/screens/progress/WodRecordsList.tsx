import { formatDuration, formatKilograms, formatShortDate, t } from '@guaranix/shared';
import type { PersonalRecord } from '@guaranix/shared/api';
import { Badge, MarkRow } from '@guaranix/ui';
import { Trophy } from 'lucide-react';

function recordValue(record: PersonalRecord): string {
  if (record.loadGrams !== null) return formatKilograms(record.loadGrams);
  if (record.timeSeconds !== null) return formatDuration(record.timeSeconds);
  return String(record.reps ?? 0);
}

/** Best mark per movement and rep max; the API returns them newest first. */
function bestPerMovement(records: readonly PersonalRecord[]): PersonalRecord[] {
  const seen = new Set<string>();
  return records.filter((record) => {
    const key = `${record.movementId}-${record.repMax ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export interface WodRecordsListProps {
  records: readonly PersonalRecord[];
  movementName: (movementId: string) => string;
  /** `YYYY-MM` of today, to tag the marks of this month. */
  month: string;
}

/** The marks that come out of WOD results (CrossFit boxes). */
export function WodRecordsList({ records, movementName, month }: WodRecordsListProps) {
  return (
    <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3">
      {bestPerMovement(records).map((record) => (
        <li key={record.id}>
          <MarkRow
            icon={Trophy}
            title={movementName(record.movementId)}
            value={recordValue(record)}
            meta={
              <>
                {record.repMax ? (
                  <Badge tone="outline" className="px-2 py-0.5 text-tiny">
                    {t('member.progress.repMax', { count: record.repMax })}
                  </Badge>
                ) : null}
                {formatShortDate(record.achievedOn)}
                {record.achievedOn.startsWith(month) ? (
                  <Badge tone="accent" className="px-2 py-0.5 text-tiny">
                    {t('member.progress.newThisMonth')}
                  </Badge>
                ) : null}
              </>
            }
          />
        </li>
      ))}
    </ul>
  );
}

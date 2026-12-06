import { t } from '@guaranix/shared';
import { Skeleton, StatTile } from '@guaranix/ui';
import { useMyBookings, useMyPlans, useMyRecords } from '../../api/queries';
import { currentPlanHealth } from '../../lib/plan-status';
import { useBoxClock } from '@guaranix/ui/data';

export function StatsRow() {
  const { today, workoutsEnabled } = useBoxClock();
  const showPrs = workoutsEnabled !== false;
  const records = useMyRecords({ enabled: showPrs });
  const bookings = useMyBookings();
  const plans = useMyPlans();
  const grid = showPrs ? 'grid grid-cols-3 gap-3' : 'grid grid-cols-2 gap-3';
  if ((showPrs && records.isPending) || bookings.isPending || plans.isPending) {
    return (
      <div aria-busy="true" className={grid}>
        {showPrs ? <Skeleton className="h-22 rounded-xl" /> : null}
        <Skeleton className="h-22 rounded-xl" />
        <Skeleton className="h-22 rounded-xl" />
      </div>
    );
  }
  const month = today.slice(0, 7);
  const prsThisMonth = (records.data ?? []).filter((record) =>
    record.achievedOn.startsWith(month),
  ).length;
  const booked = (bookings.data ?? []).filter((item) => item.booking.status === 'booked').length;
  const health = currentPlanHealth(plans.data ?? [], today);
  return (
    <div className={grid}>
      {showPrs ? <StatTile value={prsThisMonth} label={t('member.home.statPrs')} /> : null}
      <StatTile value={booked} label={t('member.home.statBooked')} />
      <StatTile
        value={health.kind === 'missing' ? 0 : health.daysLeft}
        label={t('member.home.statPlanDays')}
      />
    </div>
  );
}

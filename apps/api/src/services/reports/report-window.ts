import { addDays, daysBetween, zonedInstant } from '@guaranix/shared';
import { currentBox } from '../box-calendar';
import { MANAGER_ROLES, assertRole, type ServiceContext } from '../context';
import { unprocessable } from '../errors';

const MAX_REPORT_DAYS = 92;

export interface ReportRange {
  from: string;
  to: string;
}

/**
 * Checks the caller may read reports and turns box-local dates (both included)
 * into instants. Reports show the box's money, so only owners and admins.
 */
export async function reportWindow(context: ServiceContext, range: ReportRange) {
  assertRole(context.auth.role, MANAGER_ROLES);
  const days = daysBetween(range.from, range.to) + 1;
  if (days < 1 || days > MAX_REPORT_DAYS) throw unprocessable('date_range_invalid');
  const box = await currentBox(context);
  return {
    range,
    timeZone: box.timezone,
    from: zonedInstant(range.from, '00:00', box.timezone),
    to: zonedInstant(addDays(range.to, 1), '00:00', box.timezone),
  };
}

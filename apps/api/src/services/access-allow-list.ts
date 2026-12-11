import {
  accessCredentials,
  memberPlans,
  members,
  planLocations,
  planPauses,
} from '@guaranix/db/schema';
import { and, eq, inArray } from 'drizzle-orm';
import { overdueByMember } from './charges';
import type { ServiceContext } from './context';
import { memberPlanStateOn } from './member-plan-state';

type MemberPlanRow = typeof memberPlans.$inferSelect;

/** Someone a door lets through by themselves, and until when. */
export interface AllowedMember {
  memberId: string;
  firstName: string;
  lastName: string;
  pin: number;
  cardNumber: string | null;
  /** Last day of the plan that lets them in: a ZKTeco device enforces it with its own clock. */
  validUntil: string;
}

async function plansByMember(context: ServiceContext, memberIds: string[]) {
  if (memberIds.length === 0) return new Map<string, MemberPlanRow[]>();
  const plans = await context.transaction
    .select()
    .from(memberPlans)
    .where(and(inArray(memberPlans.memberId, memberIds), eq(memberPlans.status, 'active')));
  const byMember = new Map<string, MemberPlanRow[]>();
  for (const plan of plans)
    byMember.set(plan.memberId, [...(byMember.get(plan.memberId) ?? []), plan]);
  return byMember;
}

async function pausesByPlan(context: ServiceContext, memberPlanIds: string[]) {
  if (memberPlanIds.length === 0) return new Map<string, { startsOn: string; endsOn: string }[]>();
  const rows = await context.transaction
    .select()
    .from(planPauses)
    .where(inArray(planPauses.memberPlanId, memberPlanIds));
  const byPlan = new Map<string, { startsOn: string; endsOn: string }[]>();
  for (const row of rows)
    byPlan.set(row.memberPlanId, [...(byPlan.get(row.memberPlanId) ?? []), row]);
  return byPlan;
}

/** Plans limited to some locations; a plan with no rows works at all of them. */
async function locationsByPlan(context: ServiceContext, planIds: string[]) {
  if (planIds.length === 0) return new Map<string, string[]>();
  const rows = await context.transaction
    .select()
    .from(planLocations)
    .where(inArray(planLocations.planId, planIds));
  const byPlan = new Map<string, string[]>();
  for (const row of rows)
    byPlan.set(row.planId, [...(byPlan.get(row.planId) ?? []), row.locationId]);
  return byPlan;
}

/**
 * The last day each member's plans let them in at `locationId`, for members
 * whose plan is running today (not paused), works at that location and still
 * has classes left. Members without such a plan are left out.
 */
export async function planValidUntilAt(
  context: ServiceContext,
  memberIds: string[],
  locationId: string,
  today: string,
): Promise<Map<string, string>> {
  const plans = await plansByMember(context, memberIds);
  const allPlans = [...plans.values()].flat();
  const pauses = await pausesByPlan(
    context,
    allPlans.map((plan) => plan.id),
  );
  const places = await locationsByPlan(context, [...new Set(allPlans.map((plan) => plan.planId))]);
  const worksHere = (plan: MemberPlanRow) => {
    const limited = places.get(plan.planId) ?? [];
    return limited.length === 0 || limited.includes(locationId);
  };
  const validUntil = new Map<string, string>();
  for (const [memberId, memberPlanRows] of plans) {
    const lastDay = memberPlanRows
      .filter(
        (plan) =>
          memberPlanStateOn(plan, pauses.get(plan.id) ?? [], today) === 'active' &&
          (plan.classesRemaining === null || plan.classesRemaining > 0) &&
          worksHere(plan),
      )
      .map((plan) => plan.endsOn)
      .sort()
      .at(-1);
    if (lastDay) validUntil.set(memberId, lastDay);
  }
  return validUntil;
}

/**
 * Who may walk through a door at `locationId` today without asking anyone:
 * active, fee up to date (the same "cuota al día" as the entrance) and with a
 * plan valid there (`planValidUntilAt`). Only members with an access
 * credential count: the others have nothing to show the turnstile.
 */
export async function allowedMembersAt(
  context: ServiceContext,
  locationId: string,
  today: string,
): Promise<Map<string, AllowedMember>> {
  const candidates = await context.transaction
    .select({
      memberId: members.id,
      firstName: members.firstName,
      lastName: members.lastName,
      pin: accessCredentials.pin,
      cardNumber: accessCredentials.cardNumber,
    })
    .from(accessCredentials)
    .innerJoin(members, eq(members.id, accessCredentials.memberId))
    .where(eq(members.status, 'active'));
  const owed = await overdueByMember(context, today);
  const upToDate = candidates.filter((candidate) => !owed.has(candidate.memberId));
  const validUntil = await planValidUntilAt(
    context,
    upToDate.map((candidate) => candidate.memberId),
    locationId,
    today,
  );
  const allowed = new Map<string, AllowedMember>();
  for (const candidate of upToDate) {
    const lastDay = validUntil.get(candidate.memberId);
    if (lastDay) allowed.set(candidate.memberId, { ...candidate, validUntil: lastDay });
  }
  return allowed;
}

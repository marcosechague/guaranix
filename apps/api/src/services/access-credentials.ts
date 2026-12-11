import { accessCredentials } from '@guaranix/db/schema';
import type { AccessCredentialInput, MemberAccessView } from '@guaranix/shared/schemas';
import { eq, max } from 'drizzle-orm';
import { recordAudit } from './audit';
import { FRONT_DESK_ROLES, assertRole, type ServiceContext } from './context';
import { conflict, isUniqueViolation } from './errors';
import { getMember } from './members';
import { requestResyncOfAllDoors } from './zkteco-sync';

/** Low PINs are left for staff created by hand on the device. */
const FIRST_MEMBER_PIN = 1001;

async function credentialOf(context: ServiceContext, memberId: string) {
  const [row] = await context.transaction
    .select()
    .from(accessCredentials)
    .where(eq(accessCredentials.memberId, memberId));
  return row ?? null;
}

export async function getMemberAccess(
  context: ServiceContext,
  memberId: string,
): Promise<MemberAccessView> {
  assertRole(context.auth.role, FRONT_DESK_ROLES);
  await getMember(context, memberId);
  const row = await credentialOf(context, memberId);
  return { pin: row?.pin ?? null, cardNumber: row?.cardNumber ?? null };
}

async function nextPin(context: ServiceContext): Promise<number> {
  const [row] = await context.transaction
    .select({ highest: max(accessCredentials.pin) })
    .from(accessCredentials);
  return Math.max((row?.highest ?? 0) + 1, FIRST_MEMBER_PIN);
}

/**
 * Gives the member a PIN on the box's turnstiles (once, it never changes) and
 * sets or clears their card. A PIN alone is enough to enroll a fingerprint or
 * face on the device itself. Every ZKTeco door gets the change on its next poll.
 */
export async function setMemberAccess(
  context: ServiceContext,
  memberId: string,
  input: AccessCredentialInput,
): Promise<MemberAccessView> {
  assertRole(context.auth.role, FRONT_DESK_ROLES);
  await getMember(context, memberId);
  const before = await credentialOf(context, memberId);
  const saved = await context.transaction
    .insert(accessCredentials)
    .values({
      boxId: context.auth.boxId,
      memberId,
      pin: before?.pin ?? (await nextPin(context)),
      cardNumber: input.cardNumber,
    })
    .onConflictDoUpdate({
      target: [accessCredentials.boxId, accessCredentials.memberId],
      set: { cardNumber: input.cardNumber },
    })
    .returning()
    .catch((error: unknown) => {
      if (isUniqueViolation(error) && String(error).includes('card_number')) {
        throw conflict('access_card_taken');
      }
      throw error;
    });
  const row = saved[0];
  if (!row) throw new Error('Access credential upsert returned no row');
  if (before?.cardNumber !== row.cardNumber || !before) {
    await recordAudit(context, {
      action: 'member.access_updated',
      entityType: 'member',
      entityId: memberId,
      // The card number itself stays out of the log: whoever reads it could clone the card.
      changes: { card: row.cardNumber ? 'assigned' : 'none', pin: row.pin },
    });
    await requestResyncOfAllDoors(context);
  }
  return { pin: row.pin, cardNumber: row.cardNumber };
}

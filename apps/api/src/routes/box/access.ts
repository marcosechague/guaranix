import {
  accessCredentialSchema,
  accessEventsQuerySchema,
  createAccessDoorSchema,
  updateAccessDoorSchema,
} from '@guaranix/shared';
import type { Context } from 'hono';
import { type BoxEnv, createBoxRouter } from '../../middleware/box-scope';
import { idParam, parseBody, parseQuery, respond } from '../../lib/service-route';
import { getMemberAccess, setMemberAccess } from '../../services/access-credentials';
import {
  createAccessDoor,
  listAccessDoors,
  resyncAccessDoor,
  updateAccessDoor,
} from '../../services/access-doors';
import { listAccessActivity, listUnknownCards } from '../../services/access-events';
import { type DoorDeps, openDoorManually } from '../../services/door-access';
import { FRONT_DESK, MANAGERS, STAFF } from './roles';

/** Turnstiles and doors per location, and who passed them (decision 0019). */
const access = createBoxRouter();

const doorIdOf = (context: Context<BoxEnv>) => idParam(context, 'doorId', 'access_door');
const depsOf = (context: Context<BoxEnv>): DoorDeps => ({
  relay: context.var.services.doorRelay,
  authSecret: context.env.AUTH_SECRET,
});

access.get('/doors', STAFF, (context) =>
  respond(context, async (service) => ({ doors: await listAccessDoors(service) })),
);

access.post('/doors', MANAGERS, (context) =>
  respond(
    context,
    async (service) => ({
      door: await createAccessDoor(
        service,
        context.env.AUTH_SECRET,
        await parseBody(context, createAccessDoorSchema),
      ),
    }),
    201,
  ),
);

access.patch('/doors/:doorId', MANAGERS, (context) =>
  respond(context, async (service) => ({
    door: await updateAccessDoor(
      service,
      context.env.AUTH_SECRET,
      doorIdOf(context),
      await parseBody(context, updateAccessDoorSchema),
    ),
  })),
);

access.post('/doors/:doorId/open', STAFF, (context) =>
  respond(context, async (service) => ({
    door: await openDoorManually(service, depsOf(context), doorIdOf(context)),
  })),
);

/** Sends the whole member list to a ZKTeco device again on its next poll. */
access.post('/doors/:doorId/resync', MANAGERS, (context) =>
  respond(context, async (service) => {
    await resyncAccessDoor(service, doorIdOf(context));
    return { ok: true };
  }),
);

access.get('/events', FRONT_DESK, (context) =>
  respond(context, async (service) => ({
    activity: await listAccessActivity(service, parseQuery(context, accessEventsQuerySchema)),
  })),
);

access.get('/unknown-cards', STAFF, (context) =>
  respond(context, async (service) => ({ cards: await listUnknownCards(service) })),
);

access.get('/members/:memberId', FRONT_DESK, (context) =>
  respond(context, async (service) => ({
    access: await getMemberAccess(service, idParam(context, 'memberId', 'member')),
  })),
);

access.put('/members/:memberId', FRONT_DESK, (context) =>
  respond(context, async (service) => ({
    access: await setMemberAccess(
      service,
      idParam(context, 'memberId', 'member'),
      await parseBody(context, accessCredentialSchema),
    ),
  })),
);

export const accessRoutes = access.router;

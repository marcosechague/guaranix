import { checkInSchema, staffArrivalsQuerySchema } from '@guaranix/shared';
import { createBoxRouter } from '../../middleware/box-scope';
import { parseBody, parseQuery, respond } from '../../lib/service-route';
import { checkInAtEntrance } from '../../services/door-access';
import { issueOwnStaffPass, listStaffArrivals } from '../../services/staff-arrivals';
import { MANAGERS, STAFF } from './roles';

/**
 * The entrance device (signed in as staff) sends each QR it reads here:
 * a member's entry or, with the staff mode on, a coach or receptionist arriving.
 * With a door chosen, a yes also opens it (decision 0019).
 */
const checkIns = createBoxRouter();

checkIns.post('/', STAFF, (context) =>
  respond(context, async (service) =>
    checkInAtEntrance(
      service,
      { relay: context.var.services.doorRelay, authSecret: context.env.AUTH_SECRET },
      await parseBody(context, checkInSchema),
    ),
  ),
);

checkIns.get('/staff-pass', STAFF, (context) =>
  respond(context, async (service) => ({
    pass: await issueOwnStaffPass(service, context.env.AUTH_SECRET),
  })),
);

checkIns.get('/staff-arrivals', MANAGERS, (context) =>
  respond(context, async (service) => {
    const { date } = parseQuery(context, staffArrivalsQuerySchema);
    return { arrivals: await listStaffArrivals(service, date) };
  }),
);

export const checkInRoutes = checkIns.router;

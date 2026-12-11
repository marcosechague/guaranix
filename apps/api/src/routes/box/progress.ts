import { progressEntrySchema, progressExerciseSchema } from '@guaranix/shared';
import { createBoxRouter } from '../../middleware/box-scope';
import { idParam, parseBody, respond } from '../../lib/service-route';
import {
  deleteProgressEntry,
  listOwnProgressEntries,
  listProgressEntries,
  logMemberProgress,
  logOwnProgress,
} from '../../services/progress-entries';
import {
  addSuggestedProgressExercises,
  archiveProgressExercise,
  createProgressExercise,
  listProgressExercises,
  updateProgressExercise,
} from '../../services/progress-exercises';
import { ANY_ROLE, COACHING, MEMBERS_ONLY, STAFF } from './roles';

/** Exercise progress for gyms (decision 0020): the exercise list and each member's history. */
const progress = createBoxRouter();

progress.get('/exercises', ANY_ROLE, (context) =>
  respond(context, async (service) => ({ exercises: await listProgressExercises(service) })),
);

progress.post('/exercises', COACHING, (context) =>
  respond(
    context,
    async (service) => ({
      exercise: await createProgressExercise(
        service,
        await parseBody(context, progressExerciseSchema),
      ),
    }),
    201,
  ),
);

progress.post('/exercises/suggested', COACHING, (context) =>
  respond(
    context,
    async (service) => ({ exercises: await addSuggestedProgressExercises(service) }),
    201,
  ),
);

progress.patch('/exercises/:exerciseId', COACHING, (context) =>
  respond(context, async (service) => ({
    exercise: await updateProgressExercise(
      service,
      idParam(context, 'exerciseId', 'progress_exercise'),
      await parseBody(context, progressExerciseSchema),
    ),
  })),
);

progress.delete('/exercises/:exerciseId', COACHING, (context) =>
  respond(context, async (service) => {
    await archiveProgressExercise(service, idParam(context, 'exerciseId', 'progress_exercise'));
    return { archived: true };
  }),
);

progress.get('/me', MEMBERS_ONLY, (context) =>
  respond(context, async (service) => ({ entries: await listOwnProgressEntries(service) })),
);

progress.post('/me', MEMBERS_ONLY, (context) =>
  respond(
    context,
    async (service) => logOwnProgress(service, await parseBody(context, progressEntrySchema)),
    201,
  ),
);

progress.get('/members/:memberId', STAFF, (context) =>
  respond(context, async (service) => ({
    entries: await listProgressEntries(service, idParam(context, 'memberId', 'member')),
  })),
);

progress.post('/members/:memberId', COACHING, (context) =>
  respond(
    context,
    async (service) =>
      logMemberProgress(
        service,
        idParam(context, 'memberId', 'member'),
        await parseBody(context, progressEntrySchema),
      ),
    201,
  ),
);

progress.delete('/entries/:entryId', [...COACHING, ...MEMBERS_ONLY], (context) =>
  respond(context, async (service) => {
    await deleteProgressEntry(service, idParam(context, 'entryId', 'progress_entry'));
    return { deleted: true };
  }),
);

export const progressRoutes = progress.router;

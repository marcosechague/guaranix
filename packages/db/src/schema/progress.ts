import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { programs } from './classes';
import { progressMeasureEnum } from './enums';
import { boxUsers, members } from './people';
import { sameBoxReference, tenantColumns, tenantIsolationPolicy, tenantKey } from './tenant';

/**
 * An exercise a gym follows over time (decision 0020): a lift, a calisthenics
 * skill or a boxing test. Archived exercises keep their history but leave the list.
 */
export const progressExercises = pgTable(
  'progress_exercises',
  {
    ...tenantColumns(),
    name: text().notNull(),
    /** Discipline it belongs to (Calistenia, Boxeo…); null is "general". */
    programId: uuid(),
    measure: progressMeasureEnum().notNull(),
    /** Steps of a `level` progression, easiest first; empty for other measures. */
    levels: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    archivedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    tenantKey('progress_exercises', table.boxId, table.id),
    sameBoxReference(
      'progress_exercises_program_fk',
      [table.boxId, table.programId],
      [programs.boxId, programs.id],
    ),
    index('progress_exercises_box_id_idx').on(table.boxId),
    check(
      'progress_exercises_levels',
      sql`(${table.measure} = 'level') = (cardinality(${table.levels}) >= 2)`,
    ),
    tenantIsolationPolicy(table.boxId),
  ],
);

/**
 * One logged attempt: every entry is kept, so the member sees the whole
 * history; the best one is computed, not stored. Loads in grams like WOD results.
 */
export const progressEntries = pgTable(
  'progress_entries',
  {
    ...tenantColumns(),
    exerciseId: uuid().notNull(),
    memberId: uuid().notNull(),
    performedOn: date().notNull(),
    loadGrams: integer(),
    reps: integer(),
    seconds: integer(),
    level: smallint(),
    notes: text(),
    /** Staff who logged it for the member; null when the member logged it. */
    loggedByUserId: uuid(),
  },
  (table) => [
    tenantKey('progress_entries', table.boxId, table.id),
    sameBoxReference(
      'progress_entries_exercise_fk',
      [table.boxId, table.exerciseId],
      [progressExercises.boxId, progressExercises.id],
    ),
    sameBoxReference(
      'progress_entries_member_fk',
      [table.boxId, table.memberId],
      [members.boxId, members.id],
    ),
    sameBoxReference(
      'progress_entries_logged_by_fk',
      [table.boxId, table.loggedByUserId],
      [boxUsers.boxId, boxUsers.userId],
    ),
    index('progress_entries_box_member_exercise_idx').on(
      table.boxId,
      table.memberId,
      table.exerciseId,
    ),
    check(
      'progress_entries_has_value',
      sql`${table.loadGrams} is not null or ${table.reps} is not null or ${table.seconds} is not null or ${table.level} is not null`,
    ),
    tenantIsolationPolicy(table.boxId),
  ],
);

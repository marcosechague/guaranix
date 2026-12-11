import { z } from 'zod';
import { PROGRESS_MEASURES, type ProgressMeasure } from '../domain/enums';
import { calendarDateSchema, idSchema, nameSchema } from './common';

export const PROGRESS_LEVELS = { min: 2, max: 10 } as const;

const levelNameSchema = z.string().trim().min(1).max(60);

/**
 * An exercise a gym follows over time (pull-ups, front lever, bench press).
 * `programId` is its discipline (Calistenia, Boxeo…); null means "general".
 * A `level` exercise lists its progression steps, easiest first.
 */
export const progressExerciseSchema = z
  .object({
    name: nameSchema,
    programId: idSchema.nullable().default(null),
    measure: z.enum(PROGRESS_MEASURES),
    levels: z.array(levelNameSchema).max(PROGRESS_LEVELS.max).default([]),
  })
  .superRefine((exercise, context) => {
    const isLevel = exercise.measure === 'level';
    if (isLevel && exercise.levels.length < PROGRESS_LEVELS.min) {
      context.addIssue({
        code: 'custom',
        message: 'A progression needs at least two levels',
        path: ['levels'],
      });
    }
    if (!isLevel && exercise.levels.length > 0) {
      context.addIssue({
        code: 'custom',
        message: 'Only progressions have levels',
        path: ['levels'],
      });
    }
  });

export type ProgressExerciseInput = z.input<typeof progressExerciseSchema>;
export type ProgressExerciseValues = z.output<typeof progressExerciseSchema>;

const MAX_SECONDS = 24 * 60 * 60;
const MAX_LOAD_GRAMS = 1_000_000;

/** One logged attempt. Which values it needs depends on the exercise's measure. */
export const progressEntrySchema = z.object({
  exerciseId: idSchema,
  performedOn: calendarDateSchema,
  loadGrams: z.number().int().min(0).max(MAX_LOAD_GRAMS).nullable().default(null),
  reps: z.number().int().min(1).max(10_000).nullable().default(null),
  seconds: z.number().int().min(1).max(MAX_SECONDS).nullable().default(null),
  /** Index into the exercise's `levels`, easiest = 0. */
  level: z
    .number()
    .int()
    .min(0)
    .max(PROGRESS_LEVELS.max - 1)
    .nullable()
    .default(null),
  notes: z.string().trim().max(500).nullable().default(null),
});

export type ProgressEntryInput = z.input<typeof progressEntrySchema>;
export type ProgressEntryValues = z.output<typeof progressEntrySchema>;

export type ProgressValueField = 'loadGrams' | 'reps' | 'seconds' | 'level';

const REQUIRED_FIELDS: Record<ProgressMeasure, readonly ProgressValueField[]> = {
  load: ['loadGrams', 'reps'],
  reps: ['reps'],
  duration: ['seconds'],
  time: ['seconds'],
  level: ['level'],
};

const ALLOWED_FIELDS: Record<ProgressMeasure, readonly ProgressValueField[]> = {
  load: ['loadGrams', 'reps'],
  reps: ['reps'],
  duration: ['seconds'],
  time: ['seconds'],
  // A level can carry how long it was held or how many reps were done at it.
  level: ['level', 'seconds', 'reps'],
};

/** Fields an entry is missing for its exercise; the API loads the exercise to check. */
export function missingProgressFields(
  measure: ProgressMeasure,
  entry: Pick<ProgressEntryValues, ProgressValueField>,
): ProgressValueField[] {
  return REQUIRED_FIELDS[measure].filter((field) => entry[field] === null);
}

/** Fields that don't belong to the measure (a load on a pull-up count). */
export function extraProgressFields(
  measure: ProgressMeasure,
  entry: Pick<ProgressEntryValues, ProgressValueField>,
): ProgressValueField[] {
  const allowed = ALLOWED_FIELDS[measure];
  return (['loadGrams', 'reps', 'seconds', 'level'] as const).filter(
    (field) => entry[field] !== null && !allowed.includes(field),
  );
}

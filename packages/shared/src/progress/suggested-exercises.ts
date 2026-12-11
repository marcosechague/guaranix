import type { ProgressExerciseValues } from '../schemas/progress';

type SuggestedExercise = Omit<ProgressExerciseValues, 'programId'>;

export interface SuggestedExerciseGroup {
  /** Class types this group belongs to, matched by name without accents or case. */
  programNames: readonly string[];
  exercises: readonly SuggestedExercise[];
}

const reps = (name: string): SuggestedExercise => ({ name, measure: 'reps', levels: [] });
const load = (name: string): SuggestedExercise => ({ name, measure: 'load', levels: [] });
const duration = (name: string): SuggestedExercise => ({ name, measure: 'duration', levels: [] });

/**
 * Starting list for gyms, by discipline. Names are data the gym edits
 * afterwards, not interface text. Progressions follow the usual calisthenics
 * steps, easiest first.
 */
export const SUGGESTED_PROGRESS_EXERCISES: readonly SuggestedExerciseGroup[] = [
  {
    programNames: ['calistenia', 'calisthenics', 'street workout'],
    exercises: [
      reps('Dominadas'),
      reps('Fondos en paralelas'),
      reps('Flexiones'),
      reps('Muscle-up'),
      reps('Pistol squat'),
      duration('Handstand'),
      duration('L-sit'),
      {
        name: 'Front lever',
        measure: 'level',
        levels: ['Recogido', 'Recogido avanzado', 'Una pierna', 'Straddle', 'Completo'],
      },
      {
        name: 'Planche',
        measure: 'level',
        levels: ['Inclinación', 'Recogida', 'Recogida avanzada', 'Straddle', 'Completa'],
      },
    ],
  },
  {
    programNames: ['musculacion', 'funcional', 'pesas', 'sala', 'gimnasio', 'fuerza'],
    exercises: [
      load('Sentadilla'),
      load('Press de banca'),
      load('Peso muerto'),
      load('Press militar'),
      load('Remo con barra'),
    ],
  },
  {
    programNames: ['boxeo', 'kickboxing', 'muay thai', 'mma'],
    exercises: [
      reps('Rounds en bolsa'),
      duration('Soga sin parar'),
      { name: 'Correr 3 km', measure: 'time', levels: [] },
    ],
  },
];

export function normalizeProgramName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

export interface ProgramRef {
  id: string;
  name: string;
}

/**
 * Suggested exercises for a gym's class types: each group goes to the first
 * program whose name matches. With no match at all, every group comes in as
 * "general" (no discipline) so the gym still gets a list to start from.
 */
export function suggestedExercisesFor(
  programs: readonly ProgramRef[],
): (SuggestedExercise & { programId: string | null })[] {
  const matched = SUGGESTED_PROGRESS_EXERCISES.flatMap((group) => {
    const program = programs.find((candidate) =>
      group.programNames.includes(normalizeProgramName(candidate.name)),
    );
    return program ? group.exercises.map((exercise) => ({ ...exercise, programId: program.id })) : [];
  });
  if (matched.length > 0) return matched;
  return SUGGESTED_PROGRESS_EXERCISES.flatMap((group) =>
    group.exercises.map((exercise) => ({ ...exercise, programId: null })),
  );
}

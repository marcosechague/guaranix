import { EMPTY_PROGRESS_TEXT, parseProgressText, t, type ProgressText } from '@guaranix/shared';
import type { ProgressExercise } from '@guaranix/shared/api';
import type { ProgressEntryInput } from '@guaranix/shared/schemas';
import { useId, useState } from 'react';
import { ScoreField } from './ScoreField';
import { SelectField } from './SelectField';
import { Sheet } from './Sheet';
import { SheetFormActions } from './SheetFormActions';
import { TextField } from './TextField';

export interface ProgressEntrySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  exercises: readonly ProgressExercise[];
  /** Discipline name for a program id, to group the exercise picker. */
  programName: (programId: string | null) => string;
  initialExerciseId?: string | undefined;
  /** Box-local date, the default for the attempt. */
  today: string;
  pending: boolean;
  onSubmit: (input: ProgressEntryInput) => void;
}

/** One screen, one save: pick the exercise, type the value its measure needs, done. */
export function ProgressEntrySheet({
  open,
  onOpenChange,
  title,
  exercises,
  programName,
  initialExerciseId,
  today,
  pending,
  onSubmit,
}: ProgressEntrySheetProps) {
  const formId = useId();
  const [exerciseId, setExerciseId] = useState(initialExerciseId ?? exercises[0]?.id ?? '');
  const [performedOn, setPerformedOn] = useState(today);
  const [text, setText] = useState<ProgressText>(EMPTY_PROGRESS_TEXT);
  const [notes, setNotes] = useState('');
  const [invalidField, setInvalidField] = useState<keyof ProgressText | null>(null);
  const exercise = exercises.find((candidate) => candidate.id === exerciseId);

  const set = (field: keyof ProgressText) => (value: string) => {
    setInvalidField(null);
    setText((current) => ({ ...current, [field]: value }));
  };

  const submit = () => {
    if (!exercise) return;
    const parsed = parseProgressText(exercise.measure, text);
    if (!parsed.ok) {
      setInvalidField(parsed.field);
      return;
    }
    onSubmit({
      exerciseId: exercise.id,
      performedOn,
      notes: notes.trim() === '' ? null : notes.trim(),
      ...parsed.values,
    });
  };

  const groups = [...new Set(exercises.map((candidate) => candidate.programId))];

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      closeLabel={t('common.close')}
      footer={
        <SheetFormActions
          formId={formId}
          pending={pending}
          disabled={!exercise}
          onCancel={() => onOpenChange(false)}
          submitLabel={t('progress.save')}
        />
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <SelectField
          label={t('progress.field.exercise')}
          value={exerciseId}
          onChange={(event) => {
            setExerciseId(event.target.value);
            setText(EMPTY_PROGRESS_TEXT);
            setInvalidField(null);
          }}
        >
          {groups.map((programId) => (
            <optgroup key={programId ?? 'general'} label={programName(programId)}>
              {exercises
                .filter((candidate) => candidate.programId === programId)
                .map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </SelectField>
        {exercise ? (
          <p className="-mt-2 text-sm text-text-secondary">
            {t(`progress.measure.${exercise.measure}`)}
          </p>
        ) : null}
        {exercise ? (
          <ValueFields exercise={exercise} text={text} set={set} invalidField={invalidField} />
        ) : null}
        {invalidField ? (
          <p role="alert" className="-mt-2 text-sm text-warning">
            {t('progress.field.invalid')}
          </p>
        ) : null}
        <TextField
          type="date"
          label={t('progress.field.date')}
          value={performedOn}
          max={today}
          onChange={(event) => setPerformedOn(event.target.value || today)}
        />
        <TextField
          label={t('progress.field.notes')}
          value={notes}
          maxLength={500}
          onChange={(event) => setNotes(event.target.value)}
        />
      </form>
    </Sheet>
  );
}

interface ValueFieldsProps {
  exercise: ProgressExercise;
  text: ProgressText;
  set: (field: keyof ProgressText) => (value: string) => void;
  invalidField: keyof ProgressText | null;
}

function ValueFields({ exercise, text, set, invalidField }: ValueFieldsProps) {
  const field = (
    name: keyof ProgressText,
    label: string,
    placeholder: string,
    inputMode: 'numeric' | 'decimal' | 'text',
  ) => (
    <ScoreField
      label={label}
      value={text[name]}
      onChange={set(name)}
      placeholder={placeholder}
      inputMode={inputMode}
      invalid={invalidField === name}
    />
  );
  switch (exercise.measure) {
    case 'load':
      return (
        <div className="flex items-end gap-3">
          {field('load', t('progress.field.load'), '60', 'decimal')}
          {field('reps', t('progress.field.repsOptional'), '5', 'numeric')}
        </div>
      );
    case 'reps':
      return field('reps', t('progress.field.reps'), '10', 'numeric');
    case 'duration':
      return field('seconds', t('progress.field.seconds'), '30', 'text');
    case 'time':
      return field('seconds', t('progress.field.time'), '14:05', 'text');
    case 'level':
      return (
        <div className="flex flex-col gap-3">
          <SelectField
            label={t('progress.field.level')}
            value={text.level}
            error={invalidField === 'level' ? t('progress.field.invalid') : undefined}
            onChange={(event) => set('level')(event.target.value)}
          >
            <option value="" disabled>
              {t('progress.field.levelPlaceholder')}
            </option>
            {exercise.levels.map((level, index) => (
              <option key={level} value={String(index)}>
                {level}
              </option>
            ))}
          </SelectField>
          {field('seconds', t('progress.field.secondsOptional'), '10', 'text')}
        </div>
      );
  }
}

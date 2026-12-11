import { PROGRESS_MEASURES, progressExerciseSchema, t } from '@guaranix/shared';
import type { ProgressMeasure } from '@guaranix/shared/domain';
import type { ProgressExercise, Program } from '@guaranix/shared/api';
import {
  FormMessage,
  SelectField,
  Sheet,
  SheetFormActions,
  TextAreaField,
  TextField,
  useToast,
} from '@guaranix/ui';
import { errorText } from '@guaranix/ui/data';
import { useId, useState } from 'react';
import { useSaveProgressExercise } from '../../api/progress-exercises';

export interface ProgressExerciseFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Null to create a new one. */
  exercise: ProgressExercise | null;
  programs: readonly Program[];
}

const GENERAL = '';

/** Name, class type and how it is measured; progressions also list their levels. */
export function ProgressExerciseFormSheet({
  open,
  onOpenChange,
  exercise,
  programs,
}: ProgressExerciseFormSheetProps) {
  const formId = useId();
  const save = useSaveProgressExercise();
  const toast = useToast();
  const [name, setName] = useState(exercise?.name ?? '');
  const [programId, setProgramId] = useState(exercise?.programId ?? GENERAL);
  const [measure, setMeasure] = useState<ProgressMeasure>(exercise?.measure ?? 'reps');
  const [levelsText, setLevelsText] = useState(exercise?.levels.join('\n') ?? '');
  const [invalid, setInvalid] = useState<'name' | 'levels' | null>(null);

  const submit = () => {
    const levels =
      measure === 'level'
        ? levelsText
            .split('\n')
            .map((level) => level.trim())
            .filter(Boolean)
        : [];
    const parsed = progressExerciseSchema.safeParse({
      name,
      programId: programId === GENERAL ? null : programId,
      measure,
      levels,
    });
    if (!parsed.success) {
      setInvalid(parsed.error.issues[0]?.path[0] === 'levels' ? 'levels' : 'name');
      return;
    }
    save.mutate(
      { id: exercise?.id, ...parsed.data },
      {
        onSuccess: () => {
          toast.show(t('admin.settings.progressExercises.saved'));
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        exercise
          ? t('admin.settings.progressExercises.editTitle')
          : t('admin.settings.progressExercises.newTitle')
      }
      closeLabel={t('common.close')}
      footer={
        <SheetFormActions
          formId={formId}
          pending={save.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextField
          label={t('admin.settings.progressExercises.name')}
          placeholder={t('admin.settings.progressExercises.namePlaceholder')}
          value={name}
          maxLength={120}
          error={invalid === 'name' ? t('errors.invalid_input') : undefined}
          onChange={(event) => {
            setInvalid(null);
            setName(event.target.value);
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t('admin.settings.progressExercises.program')}
            value={programId}
            onChange={(event) => setProgramId(event.target.value)}
          >
            <option value={GENERAL}>{t('progress.general')}</option>
            {programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t('admin.settings.progressExercises.measure')}
            value={measure}
            disabled={exercise !== null}
            onChange={(event) => setMeasure(event.target.value as ProgressMeasure)}
          >
            {PROGRESS_MEASURES.map((option) => (
              <option key={option} value={option}>
                {t(`progress.measure.${option}`)}
              </option>
            ))}
          </SelectField>
        </div>
        {exercise ? (
          <p className="-mt-2 text-sm text-text-secondary">
            {t('admin.settings.progressExercises.measureLocked')}
          </p>
        ) : null}
        {measure === 'level' ? (
          <TextAreaField
            label={t('admin.settings.progressExercises.levels')}
            placeholder={t('admin.settings.progressExercises.levelsHint')}
            rows={5}
            value={levelsText}
            error={
              invalid === 'levels' ? t('admin.settings.progressExercises.levelsInvalid') : undefined
            }
            onChange={(event) => {
              setInvalid(null);
              setLevelsText(event.target.value);
            }}
          />
        ) : null}
        {save.isError ? <FormMessage tone="error">{errorText(save.error)}</FormMessage> : null}
      </form>
    </Sheet>
  );
}

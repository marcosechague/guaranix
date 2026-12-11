import { t } from '@guaranix/shared';
import { Button, ProgressEntrySheet, useToast } from '@guaranix/ui';
import {
  errorText,
  useBoxClock,
  useLogProgress,
  useProgressExercises,
  usePrograms,
} from '@guaranix/ui/data';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { PrCelebration } from '../wod/PrCelebration';

export interface ProgressLoggerProps {
  /** Preselects the exercise, on its own screen. */
  exerciseId?: string | undefined;
  className?: string;
}

/** "Cargar marca": the sheet to log an attempt and Brodi's confetti when it is a new best. */
export function ProgressLogger({ exerciseId, className }: ProgressLoggerProps) {
  const { today } = useBoxClock();
  const exercises = useProgressExercises();
  const programs = usePrograms();
  const logProgress = useLogProgress('me');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [sheetKey, setSheetKey] = useState(0);
  const available = exercises.data ?? [];
  if (available.length === 0) return null;

  const programName = (programId: string | null) =>
    programs.data?.find((program) => program.id === programId)?.name ?? t('progress.general');

  return (
    <>
      <Button
        className={className}
        onClick={() => {
          setSheetKey((key) => key + 1);
          setOpen(true);
        }}
      >
        <Plus aria-hidden="true" size={18} />
        {t('progress.log')}
      </Button>
      <ProgressEntrySheet
        key={sheetKey}
        open={open}
        onOpenChange={setOpen}
        title={t('progress.logTitle')}
        exercises={available}
        programName={programName}
        initialExerciseId={exerciseId}
        today={today}
        pending={logProgress.isPending}
        onSubmit={(input) =>
          logProgress.mutate(input, {
            onSuccess: ({ isPersonalRecord }) => {
              setOpen(false);
              if (isPersonalRecord) setCelebrate(true);
              else toast.show(t('progress.saved'));
            },
            onError: (error) => toast.show(errorText(error), 'error'),
          })
        }
      />
      {celebrate ? (
        <div className="fixed inset-x-4 bottom-24 z-50 h-56 overflow-hidden rounded-xl border border-border md:inset-x-auto md:right-8 md:bottom-8 md:w-80">
          <PrCelebration show={celebrate} onDone={() => setCelebrate(false)} />
        </div>
      ) : null}
    </>
  );
}

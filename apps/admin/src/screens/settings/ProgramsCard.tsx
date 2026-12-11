import { t } from '@guaranix/shared';
import { Card, ColorDot, Skeleton, SwitchField, useToast } from '@guaranix/ui';
import { errorText, LoadError } from '@guaranix/ui/data';
import { usePrograms } from '../../api/queries';
import { useSetProgramBooking } from '../../api/mutations';

export interface ProgramsCardProps {
  editable: boolean;
}

/** Which class types members book ahead and which they just walk into. Saves on each tap. */
export function ProgramsCard({ editable }: ProgramsCardProps) {
  const programs = usePrograms();
  const save = useSetProgramBooking();
  const toast = useToast();
  const active = (programs.data ?? []).filter((program) => program.isActive);
  const toggle = (programId: string, bookingRequired: boolean) =>
    save.mutate(
      { programId, bookingRequired },
      {
        onSuccess: () => toast.show(t('admin.settings.programs.saved')),
        onError: (error) => toast.show(errorText(error)),
      },
    );

  return (
    <Card as="section">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-lg font-bold">{t('admin.settings.programs.title')}</h2>
        <p className="text-sm text-text-secondary">
          {editable ? t('admin.settings.programs.hint') : t('admin.settings.readOnly')}
        </p>
      </div>
      {programs.isPending ? (
        <Skeleton className="h-32 rounded-md" />
      ) : programs.isError ? (
        <LoadError error={programs.error} onRetry={() => void programs.refetch()} />
      ) : active.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.settings.programs.empty')}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {active.map((program) => (
            <li key={program.id} className="flex items-center gap-3">
              <ColorDot color={program.color} />
              <SwitchField
                className="flex-1"
                label={program.name}
                description={
                  program.bookingRequired
                    ? t('admin.settings.programs.bookingRequired')
                    : t('admin.settings.programs.walkIn')
                }
                checked={program.bookingRequired}
                onChange={(next) => toggle(program.id, next)}
                disabled={!editable || save.isPending}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

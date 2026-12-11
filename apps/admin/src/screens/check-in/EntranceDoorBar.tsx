import { t, translateApiError } from '@guaranix/shared';
import type { AccessDoorView } from '@guaranix/shared/schemas';
import { Button, Card, SelectField } from '@guaranix/ui';
import { errorText } from '@guaranix/ui/data';
import { DoorOpen } from 'lucide-react';
import { useState } from 'react';
import { useOpenDoor } from '../../api/access';

/**
 * Which turnstile this tablet opens when it says yes, and a button to let
 * someone through by hand (a guest, a stuck card). Hidden while the box has no doors.
 * The entrance runs full screen outside the app shell, so the outcome shows
 * here instead of in a toast.
 */
export function EntranceDoorBar({
  doors,
  doorId,
  onDoorChange,
}: {
  doors: AccessDoorView[];
  doorId: string | null;
  onDoorChange: (doorId: string | null) => void;
}) {
  const open = useOpenDoor();
  const [notice, setNotice] = useState<string | null>(null);
  const active = doors.filter((door) => door.isActive);
  if (active.length === 0) return null;

  const openNow = () => {
    if (!doorId) return;
    setNotice(null);
    open.mutate(doorId, {
      onSuccess: (outcome) =>
        setNotice(
          outcome.status === 'failed'
            ? translateApiError(outcome.error)
            : outcome.status === 'queued'
              ? t('admin.access.openQueued')
              : t('admin.access.opened'),
        ),
      onError: (error) => setNotice(errorText(error)),
    });
  };

  return (
    <Card spacing="compact">
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label={t('admin.checkIn.doorLabel')}
          className="min-w-56 flex-1"
          value={doorId ?? ''}
          onChange={(event) => onDoorChange(event.target.value || null)}
        >
          <option value="">{t('admin.checkIn.noDoor')}</option>
          {active.map((door) => (
            <option key={door.id} value={door.id}>
              {door.name}
            </option>
          ))}
        </SelectField>
        <Button variant="secondary" disabled={!doorId || open.isPending} onClick={openNow}>
          <DoorOpen aria-hidden="true" size={18} />
          {t('admin.access.openNow')}
        </Button>
      </div>
      <p role="status" className="mt-2 text-sm text-text-secondary empty:hidden">
        {notice}
      </p>
    </Card>
  );
}

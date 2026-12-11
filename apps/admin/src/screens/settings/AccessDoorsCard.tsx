import { t } from '@guaranix/shared';
import type { AccessDoorView } from '@guaranix/shared/schemas';
import {
  Badge,
  Card,
  EditIconButton,
  IconButton,
  ListCardHeader,
  Skeleton,
  useToast,
} from '@guaranix/ui';
import { LoadError, errorText, useBoxClock, useLocations, useNow } from '@guaranix/ui/data';
import { DoorOpen, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useAccessDoors, useResyncDoor } from '../../api/access';
import { AccessDoorFormSheet } from './AccessDoorFormSheet';
import { doorStatus } from './door-status';

function DoorRow({
  door,
  locationName,
  onEdit,
}: {
  door: AccessDoorView;
  locationName: string;
  onEdit: (() => void) | null;
}) {
  const { timeZone } = useBoxClock();
  const now = useNow(30_000);
  const resync = useResyncDoor();
  const toast = useToast();
  const status = doorStatus(door, timeZone, now);
  const commands = [
    door.pendingCommands > 0
      ? t('admin.accessDoors.pending', { count: String(door.pendingCommands) })
      : null,
    door.failedCommands > 0
      ? t('admin.accessDoors.failed', { count: String(door.failedCommands) })
      : null,
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-3 py-3">
      <DoorOpen aria-hidden="true" size={18} className="shrink-0 text-text-secondary" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex flex-wrap items-center gap-2 font-semibold">
          <span className="truncate">{door.name}</span>
          <Badge tone={status.tone} dot>
            {status.label}
          </Badge>
        </span>
        <span className="truncate text-sm text-text-secondary">
          {[locationName, t(`admin.accessDoors.kinds.${door.kind}`), door.deviceSerial]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {commands.length > 0 ? (
          <span className="text-sm text-text-secondary">{commands.join(' · ')}</span>
        ) : null}
      </span>
      {onEdit && door.kind === 'zkteco' ? (
        <IconButton
          variant="ghost"
          label={t('admin.accessDoors.resync')}
          disabled={resync.isPending}
          onClick={() =>
            resync.mutate(door.id, {
              onSuccess: () => toast.show(t('admin.accessDoors.resynced')),
              onError: (error) => toast.show(errorText(error)),
            })
          }
        >
          <RefreshCw aria-hidden="true" size={17} />
        </IconButton>
      ) : null}
      {onEdit ? (
        <EditIconButton
          label={t('admin.accessDoors.editLabel', { name: door.name })}
          onClick={onEdit}
        />
      ) : null}
    </li>
  );
}

/** Where a ZKTeco controller has to point: this same address, which serves `/iclock`. */
function SetupHint() {
  return (
    <div className="rounded-lg bg-surface-sunken p-3 text-sm text-text-soft">
      <p className="font-semibold text-text">{t('admin.accessDoors.setupTitle')}</p>
      <p>{t('admin.accessDoors.setupSteps', { host: window.location.host })}</p>
    </div>
  );
}

/** Turnstiles and doors per location (decision 0019). */
export function AccessDoorsCard({ editable }: { editable: boolean }) {
  const doors = useAccessDoors();
  const locations = useLocations();
  // `null` is the new-door form; undefined means the sheet is closed.
  const [editing, setEditing] = useState<AccessDoorView | null | undefined>(undefined);
  const rows = doors.data ?? [];
  const locationName = (id: string) =>
    locations.data?.find((location) => location.id === id)?.name ?? '';

  return (
    <Card as="section">
      <ListCardHeader
        title={t('admin.accessDoors.title')}
        description={t('admin.accessDoors.hint')}
        addLabel={t('admin.accessDoors.add')}
        onAdd={editable ? () => setEditing(null) : null}
      />
      {doors.isPending ? (
        <Skeleton className="h-16" />
      ) : doors.isError ? (
        <LoadError error={doors.error} onRetry={() => void doors.refetch()} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.accessDoors.empty')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-divider">
          {rows.map((door) => (
            <DoorRow
              key={door.id}
              door={door}
              locationName={locationName(door.locationId)}
              onEdit={editable ? () => setEditing(door) : null}
            />
          ))}
        </ul>
      )}
      {rows.some((door) => door.kind === 'zkteco') ? <SetupHint /> : null}
      {editing !== undefined ? (
        <AccessDoorFormSheet door={editing} onClose={() => setEditing(undefined)} />
      ) : null}
    </Card>
  );
}

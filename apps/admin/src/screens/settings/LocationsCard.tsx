import { t } from '@guaranix/shared';
import type { Location } from '@guaranix/shared/api';
import { Badge, Card, EditIconButton, IconButton, ListCardHeader, Skeleton } from '@guaranix/ui';
import { LoadError, useBoxClock, useLocations } from '@guaranix/ui/data';
import { MapPin, Printer } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useState } from 'react';
import { LocationFormSheet } from './LocationFormSheet';

const addressLine = (location: Location) =>
  [location.address, location.city].filter(Boolean).join(', ');

function LocationRow({
  location,
  onEdit,
  needsCoordinates,
}: {
  location: Location;
  onEdit: (() => void) | null;
  needsCoordinates: boolean;
}) {
  const navigate = useNavigate();
  return (
    <li className="flex items-center gap-3 py-3">
      <MapPin aria-hidden="true" size={18} className="shrink-0 text-text-secondary" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2 font-semibold">
          <span className="truncate">{location.name}</span>
          {location.isDefault ? <Badge tone="accent">{t('locations.default')}</Badge> : null}
          {location.isActive ? null : <Badge tone="neutral">{t('locations.closed')}</Badge>}
        </span>
        {addressLine(location) ? (
          <span className="truncate text-sm text-text-secondary">{addressLine(location)}</span>
        ) : null}
        {needsCoordinates && location.latitude === null ? (
          <span className="text-sm text-text-secondary">{t('locations.noCoordinates')}</span>
        ) : null}
      </span>
      {onEdit && needsCoordinates && location.latitude !== null ? (
        <IconButton
          variant="ghost"
          label={t('locations.posterLabel', { name: location.name })}
          onClick={() => void navigate(`/cartel/${location.id}`)}
        >
          <Printer aria-hidden="true" size={17} />
        </IconButton>
      ) : null}
      {onEdit ? (
        <EditIconButton
          label={t('locations.editLabel', { name: location.name })}
          onClick={onEdit}
        />
      ) : null}
    </li>
  );
}

export function LocationsCard({ editable }: { editable: boolean }) {
  const locations = useLocations();
  const wallQr = useBoxClock().checkInModes?.wallQr ?? false;
  // `null` is the new-location form; undefined means the sheet is closed.
  const [editing, setEditing] = useState<Location | null | undefined>(undefined);
  const rows = locations.data ?? [];

  return (
    <Card as="section">
      <ListCardHeader
        title={t('locations.title')}
        description={rows.length === 1 ? t('locations.single') : t('locations.hint')}
        addLabel={t('locations.add')}
        onAdd={editable ? () => setEditing(null) : null}
      />
      {locations.isPending ? (
        <Skeleton className="h-16" />
      ) : locations.isError ? (
        <LoadError error={locations.error} onRetry={() => void locations.refetch()} />
      ) : (
        <ul className="flex flex-col divide-y divide-divider">
          {rows.map((location) => (
            <LocationRow
              key={location.id}
              location={location}
              onEdit={editable ? () => setEditing(location) : null}
              needsCoordinates={wallQr}
            />
          ))}
        </ul>
      )}
      {editing !== undefined ? (
        <LocationFormSheet location={editing} onClose={() => setEditing(undefined)} />
      ) : null}
    </Card>
  );
}

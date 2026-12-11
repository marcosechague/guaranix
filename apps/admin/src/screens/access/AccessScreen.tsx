import { formatTimeIn, t } from '@guaranix/shared';
import type { AccessEventView } from '@guaranix/shared/schemas';
import {
  Badge,
  Button,
  Card,
  ChipGroup,
  DataTable,
  EmptyState,
  Page,
  PageHeader,
  Skeleton,
  StatTile,
} from '@guaranix/ui';
import { LoadError, useBoxClock, useLocations } from '@guaranix/ui/data';
import { DoorOpen } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAccessActivity, useAccessDoors } from '../../api/access';
import { eventPerson, eventResult } from './access-event-label';

const ALL = 'all';

function ActivityTable({ events }: { events: AccessEventView[] }) {
  const { timeZone } = useBoxClock();
  if (events.length === 0) {
    return <p className="text-sm text-text-secondary">{t('admin.access.empty')}</p>;
  }
  return (
    <DataTable
      caption={t('admin.access.title')}
      rows={events}
      rowKey={(event) => event.id}
      columns={[
        {
          key: 'person',
          header: t('admin.access.person'),
          primary: true,
          cell: (event) => <span className="font-medium">{eventPerson(event)}</span>,
        },
        {
          key: 'time',
          header: t('admin.access.time'),
          cell: (event) => (
            <span className="tabular-nums">{formatTimeIn(timeZone, event.occurredAt)}</span>
          ),
        },
        { key: 'door', header: t('admin.access.door'), cell: (event) => event.doorName },
        {
          key: 'source',
          header: '',
          cell: (event) => (
            <span className="text-text-secondary">{t(`admin.access.sources.${event.source}`)}</span>
          ),
        },
        {
          key: 'result',
          header: t('admin.access.result'),
          bare: true,
          align: 'end',
          cell: (event) => {
            const result = eventResult(event);
            return (
              <Badge tone={result.tone} dot>
                {result.label}
              </Badge>
            );
          },
        },
      ]}
    />
  );
}

/**
 * The day at the turnstiles: who is inside, who came and went, and who was
 * turned away and why. Refreshes on its own, so it works as a board at the desk.
 */
export function AccessScreen() {
  const { today } = useBoxClock();
  const doors = useAccessDoors();
  const locations = useLocations();
  const [location, setLocation] = useState(ALL);
  const activity = useAccessActivity(today, location === ALL ? null : location);
  const doorLocations = new Set((doors.data ?? []).map((door) => door.locationId));
  const locationOptions = (locations.data ?? [])
    .filter((row) => doorLocations.has(row.id))
    .map((row) => ({ value: row.id, label: row.name }));

  return (
    <Page layout="panel">
      <PageHeader
        size="large"
        title={t('admin.access.title')}
        subtitle={t('admin.access.subtitle')}
      />
      {doors.data && doors.data.length === 0 ? (
        <EmptyState
          framed
          icon={DoorOpen}
          title={t('admin.access.title')}
          description={t('admin.access.noDoors')}
          action={
            <Button asChild variant="secondary">
              <Link to="/ajustes">{t('admin.access.goToSettings')}</Link>
            </Button>
          }
        />
      ) : (
        <>
          {locationOptions.length > 1 ? (
            <ChipGroup
              label={t('admin.accessDoors.location')}
              value={location}
              onChange={setLocation}
              options={[{ value: ALL, label: t('admin.access.allLocations') }, ...locationOptions]}
            />
          ) : null}
          {activity.isPending ? (
            <Skeleton className="h-96 rounded-xl" />
          ) : activity.isError ? (
            <LoadError error={activity.error} onRetry={() => void activity.refetch()} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  labelFirst
                  value={activity.data.insideNow}
                  label={t('admin.access.insideNow')}
                />
                <StatTile
                  labelFirst
                  value={activity.data.entries}
                  label={t('admin.access.entries')}
                />
                <StatTile labelFirst value={activity.data.exits} label={t('admin.access.exits')} />
                <StatTile
                  labelFirst
                  value={activity.data.refused}
                  label={t('admin.access.refused')}
                />
              </div>
              <Card as="section">
                <ActivityTable events={activity.data.events} />
              </Card>
            </>
          )}
        </>
      )}
    </Page>
  );
}

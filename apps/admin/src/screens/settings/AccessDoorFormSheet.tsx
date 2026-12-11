import { zodResolver } from '@hookform/resolvers/zod';
import { t } from '@guaranix/shared';
import type { AccessDoorView } from '@guaranix/shared/schemas';
import {
  FormMessage,
  SegmentedControl,
  SelectField,
  Sheet,
  SheetFormActions,
  SwitchField,
  TextField,
  useToast,
} from '@guaranix/ui';
import { errorText, useLocations } from '@guaranix/ui/data';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useSaveAccessDoor } from '../../api/access';
import { type DoorFormValues, toDoorInput } from './access-door-input';
import { RelayDoorFields } from './RelayDoorFields';

export const doorFormSchema = z
  .object({
    kind: z.enum(['zkteco', 'relay']),
    name: z.string().trim().min(1).max(120),
    locationId: z.string().min(1),
    openSeconds: z.coerce.number().int().min(1).max(30),
    admitWithoutClass: z.boolean(),
    isActive: z.boolean(),
    deviceSerial: z.string().trim().toUpperCase(),
    deviceDoorNumber: z.coerce.number().int().min(1).max(4),
    relayProvider: z.enum(['shelly_cloud', 'webhook']),
    relayEndpoint: z.string().trim(),
    relayDeviceId: z.string().trim().max(80),
    relayChannel: z.coerce.number().int().min(0).max(3),
    relaySecret: z.string().trim().max(500),
    hasRelaySecret: z.boolean(),
  })
  .superRefine((values, issues) => {
    const missing = (path: keyof typeof values) =>
      issues.addIssue({ code: 'custom', path: [path] });
    if (values.kind === 'zkteco' && !/^[A-Z0-9]{6,40}$/.test(values.deviceSerial)) {
      missing('deviceSerial');
    }
    if (values.kind !== 'relay') return;
    if (!/^https:\/\/\S+$/.test(values.relayEndpoint)) missing('relayEndpoint');
    if (values.relayProvider === 'shelly_cloud' && !values.relayDeviceId) missing('relayDeviceId');
    if (!values.relaySecret && !values.hasRelaySecret) missing('relaySecret');
  });

export type DoorFormInput = z.input<typeof doorFormSchema>;

export interface AccessDoorFormSheetProps {
  /** Null creates a new door. */
  door: AccessDoorView | null;
  onClose: () => void;
}

/** One turnstile: where it is, how it connects, and how long it stays open. */
export function AccessDoorFormSheet({ door, onClose }: AccessDoorFormSheetProps) {
  const save = useSaveAccessDoor(door?.id ?? null);
  const locations = useLocations();
  const toast = useToast();
  const form = useForm<DoorFormInput, unknown, DoorFormValues>({
    resolver: zodResolver(doorFormSchema),
    defaultValues: {
      kind: door?.kind ?? 'zkteco',
      name: door?.name ?? '',
      locationId: door?.locationId ?? locations.data?.[0]?.id ?? '',
      openSeconds: door?.openSeconds ?? 3,
      admitWithoutClass: door?.admitWithoutClass ?? false,
      isActive: door?.isActive ?? true,
      deviceSerial: door?.deviceSerial ?? '',
      deviceDoorNumber: door?.deviceDoorNumber ?? 1,
      relayProvider: door?.relayProvider ?? 'shelly_cloud',
      relayEndpoint: door?.relayEndpoint ?? '',
      relayDeviceId: door?.relayDeviceId ?? '',
      relayChannel: door?.relayChannel ?? 0,
      relaySecret: '',
      hasRelaySecret: door?.hasRelaySecret ?? false,
    },
  });
  const { errors } = form.formState;
  const invalid = (field: keyof DoorFormValues) =>
    errors[field] ? t('errors.invalid_input') : undefined;
  const kind = useWatch({ control: form.control, name: 'kind' });

  const submit = form.handleSubmit((values) =>
    save.mutate(toDoorInput(values, door), {
      onSuccess: () => {
        toast.show(t('admin.accessDoors.saved'));
        onClose();
      },
    }),
  );

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={door ? t('admin.accessDoors.edit') : t('admin.accessDoors.newTitle')}
      description={t('admin.accessDoors.hint')}
      closeLabel={t('common.close')}
      footer={<SheetFormActions formId="door-form" pending={save.isPending} onCancel={onClose} />}
    >
      <form id="door-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
        {door ? null : (
          <Controller
            control={form.control}
            name="kind"
            render={({ field }) => (
              <div className="flex flex-col gap-2">
                <SegmentedControl
                  label={t('admin.accessDoors.kind')}
                  options={[
                    { value: 'zkteco', label: t('admin.accessDoors.kinds.zkteco') },
                    { value: 'relay', label: t('admin.accessDoors.kinds.relay') },
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                />
                <p className="text-sm text-text-secondary">
                  {t(`admin.accessDoors.kindHints.${field.value}`)}
                </p>
              </div>
            )}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t('admin.accessDoors.name')}
            placeholder={t('admin.accessDoors.namePlaceholder')}
            error={invalid('name')}
            {...form.register('name')}
          />
          <SelectField
            label={t('admin.accessDoors.location')}
            error={invalid('locationId')}
            {...form.register('locationId')}
          >
            {(locations.data ?? [])
              .filter((location) => location.isActive || location.id === door?.locationId)
              .map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
          </SelectField>
        </div>
        {kind === 'zkteco' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t('admin.accessDoors.serial')}
              hint={t('admin.accessDoors.serialHint')}
              autoCapitalize="characters"
              error={invalid('deviceSerial')}
              {...form.register('deviceSerial')}
            />
            <TextField
              label={t('admin.accessDoors.doorNumber')}
              type="number"
              inputMode="numeric"
              min={1}
              max={4}
              error={invalid('deviceDoorNumber')}
              {...form.register('deviceDoorNumber')}
            />
          </div>
        ) : (
          <RelayDoorFields form={form} hasStoredSecret={door?.hasRelaySecret ?? false} />
        )}
        <TextField
          label={t('admin.accessDoors.openSeconds')}
          type="number"
          inputMode="numeric"
          min={1}
          max={30}
          error={invalid('openSeconds')}
          {...form.register('openSeconds')}
        />
        <Controller
          control={form.control}
          name="admitWithoutClass"
          render={({ field }) => (
            <SwitchField
              label={t('admin.accessDoors.admitWithoutClass')}
              description={t('admin.accessDoors.admitWithoutClassHint')}
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {door ? (
          <Controller
            control={form.control}
            name="isActive"
            render={({ field }) => (
              <SwitchField
                label={t('admin.accessDoors.active')}
                description={t('admin.accessDoors.activeHint')}
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        ) : null}
        {save.isError ? <FormMessage tone="error">{errorText(save.error)}</FormMessage> : null}
      </form>
    </Sheet>
  );
}

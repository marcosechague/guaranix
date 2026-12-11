import { t } from '@guaranix/shared';
import { SelectField, TextField } from '@guaranix/ui';
import { type UseFormReturn, useWatch } from 'react-hook-form';
import type { DoorFormValues } from './access-door-input';
import type { DoorFormInput } from './AccessDoorFormSheet';

/** The relay half of the door form: Shelly Cloud or a plain webhook, and its secret. */
export function RelayDoorFields({
  form,
  hasStoredSecret,
}: {
  form: UseFormReturn<DoorFormInput, unknown, DoorFormValues>;
  hasStoredSecret: boolean;
}) {
  const shelly = useWatch({ control: form.control, name: 'relayProvider' }) === 'shelly_cloud';
  const { errors } = form.formState;
  const invalid = (field: keyof DoorFormValues) =>
    errors[field] ? t('errors.invalid_input') : undefined;
  return (
    <>
      <SelectField label={t('admin.accessDoors.provider')} {...form.register('relayProvider')}>
        <option value="shelly_cloud">{t('admin.accessDoors.providers.shelly_cloud')}</option>
        <option value="webhook">{t('admin.accessDoors.providers.webhook')}</option>
      </SelectField>
      <TextField
        label={t('admin.accessDoors.endpoint')}
        inputMode="url"
        hint={
          shelly
            ? t('admin.accessDoors.endpointHintShelly')
            : t('admin.accessDoors.endpointHintWebhook')
        }
        error={invalid('relayEndpoint')}
        {...form.register('relayEndpoint')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {shelly ? (
          <TextField
            label={t('admin.accessDoors.deviceId')}
            error={invalid('relayDeviceId')}
            {...form.register('relayDeviceId')}
          />
        ) : null}
        <TextField
          label={t('admin.accessDoors.channel')}
          type="number"
          inputMode="numeric"
          min={0}
          max={3}
          error={invalid('relayChannel')}
          {...form.register('relayChannel')}
        />
      </div>
      <TextField
        label={t('admin.accessDoors.secret')}
        type="password"
        autoComplete="off"
        hint={
          hasStoredSecret
            ? t('admin.accessDoors.secretKeep')
            : shelly
              ? t('admin.accessDoors.secretHintShelly')
              : t('admin.accessDoors.secretHintWebhook')
        }
        error={invalid('relaySecret')}
        {...form.register('relaySecret')}
      />
    </>
  );
}

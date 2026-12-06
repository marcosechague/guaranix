import { boxFeaturesSchema, t } from '@guaranix/shared';
import type { BoxFeatures } from '@guaranix/shared/schemas';
import { SwitchField } from '@guaranix/ui';
import { Controller } from 'react-hook-form';
import { useSaveBoxFeatures } from '../../api/box-features';
import { SettingsFormCard } from './SettingsFormCard';
import { useSettingsForm } from './use-settings-form';

export interface BoxFeaturesCardProps {
  features: BoxFeatures;
  editable: boolean;
}

/** WOD, timer and marks on or off: gyms without CrossFit keep only classes, fees and attendance. */
export function BoxFeaturesCard({ features, editable }: BoxFeaturesCardProps) {
  const save = useSaveBoxFeatures();
  const { form, cardProps } = useSettingsForm(boxFeaturesSchema, features, save);
  return (
    <SettingsFormCard
      title={t('admin.settings.workouts.title')}
      hint={t('admin.settings.workouts.hint')}
      editable={editable}
      {...cardProps}
    >
      <Controller
        control={form.control}
        name="workoutsEnabled"
        render={({ field }) => (
          <SwitchField
            label={t('admin.settings.workouts.enabled')}
            description={t('admin.settings.workouts.enabledHint')}
            checked={field.value}
            onChange={field.onChange}
            disabled={!editable}
          />
        )}
      />
    </SettingsFormCard>
  );
}

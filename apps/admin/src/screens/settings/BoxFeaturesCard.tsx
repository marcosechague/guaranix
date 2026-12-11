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

const SWITCHES = [
  {
    name: 'workoutsEnabled',
    label: 'admin.settings.workouts.enabled',
    hint: 'admin.settings.workouts.enabledHint',
  },
  {
    name: 'progressEnabled',
    label: 'admin.settings.workouts.progressEnabled',
    hint: 'admin.settings.workouts.progressEnabledHint',
  },
] as const;

/**
 * What members see of their training: the CrossFit WOD with its marks, and
 * exercise progress for gyms (decisions 0018 and 0020). Off only hides.
 */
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
      {SWITCHES.map(({ name, label, hint }) => (
        <Controller
          key={name}
          control={form.control}
          name={name}
          render={({ field }) => (
            <SwitchField
              label={t(label)}
              description={t(hint)}
              checked={field.value}
              onChange={field.onChange}
              disabled={!editable}
            />
          )}
        />
      ))}
    </SettingsFormCard>
  );
}

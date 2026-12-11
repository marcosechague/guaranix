import { t } from '@guaranix/shared';
import { ToggleChips } from '@guaranix/ui';
import { usePrograms } from '@guaranix/ui/data';

export interface PlanProgramsPickerProps {
  options: readonly { value: string; label: string }[];
  value: string[];
  onChange: (programIds: string[]) => void;
}

/** A plan for one discipline ("solo boxeo"): no chip picked means every class. */
export function PlanProgramsPicker({ options, value, onChange }: PlanProgramsPickerProps) {
  if (options.length < 2) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text-soft">{t('admin.plans.programs')}</span>
      <ToggleChips
        className="flex-wrap"
        label={t('admin.plans.programs')}
        value={value}
        onChange={onChange}
        options={options}
      />
      <span className="text-sm text-text-secondary">
        {value.length === 0 ? t('admin.plans.allPrograms') : t('admin.plans.programsHint')}
      </span>
    </div>
  );
}

export interface PlanProgramsFieldProps {
  value: string[];
  onChange: (programIds: string[]) => void;
}

/** The box's active programs, for the plan form. */
export function PlanProgramsField({ value, onChange }: PlanProgramsFieldProps) {
  const programs = usePrograms();
  const offered = (programs.data ?? []).filter(
    (program) => program.isActive || value.includes(program.id),
  );
  return (
    <PlanProgramsPicker
      value={value}
      onChange={onChange}
      options={offered.map((program) => ({ value: program.id, label: program.name }))}
    />
  );
}

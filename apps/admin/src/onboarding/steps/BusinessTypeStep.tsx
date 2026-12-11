import { BOX_TEMPLATES, BUSINESS_TYPES, type BusinessType, t } from '@guaranix/shared';
import { Badge, classNames, TileButton } from '@guaranix/ui';
import { CircleCheck, Dumbbell, type LucideIcon, Sparkles, Swords, Users } from 'lucide-react';
import { weeklyClassCount } from '../signup-draft';

const ICONS: Record<BusinessType, LucideIcon> = {
  functional_box: Dumbbell,
  gym: Users,
  pilates_studio: Sparkles,
  combat_gym: Swords,
};

export interface BusinessTypeStepProps {
  value: BusinessType | null;
  onChoose: (businessType: BusinessType) => void;
}

/** One tap picks the kind of center and loads its template; the owner reviews it next. */
export function BusinessTypeStep({ value, onChoose }: BusinessTypeStepProps) {
  return (
    <div
      role="radiogroup"
      aria-label={t('onboarding.type.title')}
      className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4"
    >
      {BUSINESS_TYPES.map((businessType) => {
        const Icon = ICONS[businessType];
        const template = BOX_TEMPLATES[businessType];
        const selected = value === businessType;
        return (
          <TileButton
            key={businessType}
            role="radio"
            aria-checked={selected}
            selected={selected}
            onClick={() => onChoose(businessType)}
            className="gx-card gap-3 p-5"
          >
            <span className="flex w-full items-start justify-between gap-3">
              <span
                aria-hidden="true"
                className={classNames(
                  'flex size-12 shrink-0 items-center justify-center rounded-md',
                  selected ? 'gx-button-primary bg-accent text-on-accent' : 'bg-surface-sunken',
                )}
              >
                <Icon className="size-6" strokeWidth={1.75} />
              </span>
              {selected ? (
                <CircleCheck aria-hidden="true" className="size-6 text-accent-strong" />
              ) : null}
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-display text-lg leading-tight font-bold">
                {t(`onboarding.type.options.${businessType}.title`)}
              </span>
              <span className="text-sm text-text-secondary">
                {t(`onboarding.type.options.${businessType}.description`)}
              </span>
            </span>
            <span className="mt-auto flex flex-wrap gap-1.5">
              {template.programs.map((program) => (
                <Badge key={program.key} tone="outline">
                  {program.name}
                </Badge>
              ))}
            </span>
            <span className="text-xs text-text-secondary">
              {t('onboarding.type.sample', {
                slots: weeklyClassCount(template.slots),
                plans: template.plans.length,
              })}
            </span>
          </TileButton>
        );
      })}
    </div>
  );
}

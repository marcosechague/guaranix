import { t } from '@guaranix/shared';
import { Badge, GuaranixLogo, ProgressBar, Stepper } from '@guaranix/ui';
import { ONBOARDING_STEPS, type OnboardingStep } from './steps';

/**
 * Where the owner is in the sign-up. The logo stays small so the step's own
 * title leads; phones get a bar, wider screens the named steps.
 */
export function StepHeader({ step }: { step: OnboardingStep }) {
  const current = ONBOARDING_STEPS.indexOf(step) + 1;
  const count = t('onboarding.stepCount', { current, total: ONBOARDING_STEPS.length });
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <GuaranixLogo />
        <Badge tone="outline">{t('onboarding.eyebrow')}</Badge>
      </div>
      <div className="flex flex-col gap-3">
        <span className="text-sm font-semibold text-text-secondary">{count}</span>
        <div className="sm:hidden">
          <ProgressBar value={current} max={ONBOARDING_STEPS.length} label={count} />
        </div>
        <Stepper
          className="hidden sm:flex"
          label={count}
          current={current - 1}
          steps={ONBOARDING_STEPS.map((item) => t(`onboarding.steps.${item}`))}
        />
      </div>
    </div>
  );
}

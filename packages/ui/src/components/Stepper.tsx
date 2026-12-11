import { Check } from 'lucide-react';
import { classNames } from '../lib/class-names';

export interface StepperProps {
  /** Names of the steps, in order ("Tipo", "Datos"…). */
  steps: readonly string[];
  /** Index of the step on screen, from 0. */
  current: number;
  /** Spoken summary, such as "Paso 2 de 5". */
  label: string;
  className?: string | undefined;
}

/** Numbered steps of a flow: done ones checked in lime, the current one lit. */
export function Stepper({ steps, current, label, className }: StepperProps) {
  return (
    <ol aria-label={label} className={classNames('flex items-center gap-2', className)}>
      {steps.map((name, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={name}
            aria-current={active ? 'step' : undefined}
            className="flex min-w-0 flex-1 items-center gap-2"
          >
            <span
              aria-hidden="true"
              className={classNames(
                'flex size-7 shrink-0 items-center justify-center rounded-pill text-xs font-bold tabular-nums',
                done && 'gx-button-primary bg-accent text-on-accent',
                active && 'border-2 border-accent-strong text-text',
                !done && !active && 'border border-border text-text-secondary',
              )}
            >
              {done ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
            </span>
            <span
              className={classNames(
                'truncate text-sm font-semibold',
                done || active ? 'text-text' : 'text-text-secondary',
              )}
            >
              {name}
            </span>
            {index < steps.length - 1 ? (
              <span
                aria-hidden="true"
                className={classNames(
                  'h-px min-w-4 flex-1',
                  done ? 'bg-accent-strong' : 'bg-border',
                )}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

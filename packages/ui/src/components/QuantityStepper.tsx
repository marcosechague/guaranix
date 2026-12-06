import { Minus, Plus } from 'lucide-react';
import { IconButton } from './IconButton';

export interface QuantityStepperProps {
  value: number;
  /** Highest value allowed, e.g. the units in stock. */
  max: number;
  onIncrement: () => void;
  onDecrement: () => void;
  incrementLabel: string;
  decrementLabel: string;
  /** Read by screen readers next to the number ("2 en el ticket"). */
  valueLabel: string;
}

/** Minus, the count and plus, for picking how many of something. */
export function QuantityStepper({
  value,
  max,
  onIncrement,
  onDecrement,
  incrementLabel,
  decrementLabel,
  valueLabel,
}: QuantityStepperProps) {
  return (
    <div className="flex items-center gap-2">
      <IconButton label={decrementLabel} disabled={value <= 0} onClick={onDecrement}>
        <Minus aria-hidden="true" size={18} />
      </IconButton>
      <span
        aria-live="polite"
        aria-label={valueLabel}
        className="min-w-6 text-center font-display text-lg font-bold tabular-nums"
      >
        {value}
      </span>
      <IconButton label={incrementLabel} disabled={value >= max} onClick={onIncrement}>
        <Plus aria-hidden="true" size={18} />
      </IconButton>
    </div>
  );
}

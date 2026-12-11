import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './Button';

export interface ListCardHeaderProps {
  title: string;
  description: ReactNode;
  /** Label of the "add" button; without `onAdd` there is no button (read-only roles). */
  addLabel: string;
  onAdd?: (() => void) | null | undefined;
}

/** Title, one line of help and an "add" button, on top of a card that lists things to edit. */
export function ListCardHeader({ title, description, addLabel, onAdd }: ListCardHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex max-w-2xl flex-col gap-1">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <p className="text-sm text-text-secondary">{description}</p>
      </div>
      {onAdd ? (
        <Button variant="secondary" onClick={onAdd}>
          <Plus aria-hidden="true" size={18} />
          {addLabel}
        </Button>
      ) : null}
    </div>
  );
}

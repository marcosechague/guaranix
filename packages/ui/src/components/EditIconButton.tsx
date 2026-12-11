import { Pencil } from 'lucide-react';
import { IconButton } from './IconButton';

/** The pencil at the end of a list row; `label` names what it edits for screen readers. */
export function EditIconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <IconButton variant="ghost" label={label} onClick={onClick}>
      <Pencil aria-hidden="true" size={17} />
    </IconButton>
  );
}

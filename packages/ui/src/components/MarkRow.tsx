import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { classNames } from '../lib/class-names';

/** The small grey line under a mark: date, badges. */
export function MarkMeta({ children }: { children: ReactNode }) {
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
      {children}
    </span>
  );
}

export interface MarkRowProps {
  icon: LucideIcon;
  title: string;
  meta: ReactNode;
  /** The mark itself, big on the right ("120 kg", "12 reps"). */
  value?: ReactNode;
  onSelect?: (() => void) | undefined;
}

/** A best mark in a list: WOD PRs and exercise progress share it. */
export function MarkRow({ icon: Icon, title, meta, value, onSelect }: MarkRowProps) {
  const content = (
    <>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-accent-soft text-accent-text">
        <Icon aria-hidden="true" size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1 text-left">
        <span className="truncate font-semibold">{title}</span>
        <MarkMeta>{meta}</MarkMeta>
      </span>
      {value === undefined ? null : (
        <span className="max-w-1/2 shrink-0 text-right font-display text-xl leading-tight font-bold text-balance tabular-nums">
          {value}
        </span>
      )}
      {onSelect ? (
        <ChevronRight aria-hidden="true" size={18} className="shrink-0 text-text-secondary" />
      ) : null}
    </>
  );
  const frame =
    'flex w-full items-center gap-4 rounded-xl border border-border bg-surface px-4 py-3.5';
  return onSelect ? (
    <button
      type="button"
      onClick={onSelect}
      className={classNames(
        frame,
        'min-h-11 transition-press hover:border-accent active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-accent',
      )}
    >
      {content}
    </button>
  ) : (
    <div className={frame}>{content}</div>
  );
}

import type { HTMLAttributes, ReactNode } from 'react';
import { classNames } from '../lib/class-names';

export interface BottomBarProps extends HTMLAttributes<HTMLElement> {
  as?: 'nav' | 'footer';
}

/** Surface pinned to the bottom of the screen, above the device's home indicator. */
export function BottomBar({ as: Element = 'footer', className, ...props }: BottomBarProps) {
  return (
    <Element
      className={classNames(
        'gx-glass fixed inset-x-0 bottom-0 z-30 border-t border-border pb-safe',
        className,
      )}
      {...props}
    />
  );
}

export interface ActionBarProps {
  /** Usually "Atrás" at the start and the main action at the end. */
  children: ReactNode;
  /** Match a flow laid out at `max-w-5xl` instead of the default `max-w-3xl`. */
  wide?: boolean;
}

/** Actions of a step-by-step flow, always within thumb reach. */
export function ActionBar({ children, wide = false }: ActionBarProps) {
  return (
    <BottomBar>
      <div
        className={classNames(
          'mx-auto flex items-center justify-between gap-3 px-6 py-3 md:px-8',
          wide ? 'max-w-5xl' : 'max-w-3xl',
        )}
      >
        {children}
      </div>
    </BottomBar>
  );
}

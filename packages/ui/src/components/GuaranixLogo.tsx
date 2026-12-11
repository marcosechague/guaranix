import { t } from '@guaranix/shared';
import { useId } from 'react';
import { classNames } from '../lib/class-names';

export type GuaranixLogoVariant = 'tagline' | 'lockup' | 'wordmark' | 'mark';

export interface GuaranixLogoProps {
  /**
   * `tagline` for brand moments (login, sign-up), `lockup` (X tile + name) for
   * headers with room, `wordmark` for menus and small spots next to other text,
   * `mark` (the X tile) for collapsed menus and tight spots.
   */
  variant?: GuaranixLogoVariant;
  size?: 'small' | 'regular' | 'large';
  className?: string;
}

const WORDMARK_SIZES = {
  small: 'gx-wordmark-small',
  regular: 'text-xl',
  large: 'gx-wordmark-large',
} as const;

/** Artwork, not copy: the logo's letters stay the same in every language. */
const WORDMARK_LETTERS = 'GUARANI';

const MARK_SIZES = {
  small: 'size-8',
  regular: 'size-10',
  large: 'size-16',
} as const;

/** The X tile is the hero: it sits beside the name and leads it. */
const LOCKUP_GAPS = {
  small: 'gap-2',
  regular: 'gap-3',
  large: 'gap-4',
} as const;

/**
 * The X of the logo: a lime stroke crossing a stroke in the text color, with the
 * lime one on top. Vector, so it stays sharp at every size and follows the theme.
 */
function LogoX({ className }: { className?: string }) {
  const gradient = `gx-logo-lime-${useId()}`;
  return (
    <svg viewBox="0 0 112 100" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--gx-logo-lime-from)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--gx-logo-lime-mid)' }} />
          <stop offset="1" style={{ stopColor: 'var(--gx-logo-lime-to)' }} />
        </linearGradient>
      </defs>
      <path d="M112 0H82L0 100h30z" fill="currentColor" />
      <path d="M0 0h30l82 100H82z" fill={`url(#${gradient})`} />
    </svg>
  );
}

function LogoMark({ size }: { size: keyof typeof MARK_SIZES }) {
  return (
    <span
      className={classNames(
        'gx-logo-tile flex shrink-0 items-center justify-center',
        MARK_SIZES[size],
      )}
    >
      <LogoX className="w-1/2" />
    </span>
  );
}

function Wordmark({ size }: { size: keyof typeof WORDMARK_SIZES }) {
  return (
    <span
      className={classNames(
        'gx-wordmark inline-flex items-center leading-none text-text',
        WORDMARK_SIZES[size],
      )}
    >
      {WORDMARK_LETTERS}
      <LogoX className="gx-wordmark-x" />
    </span>
  );
}

function Tagline({ size }: { size: keyof typeof WORDMARK_SIZES }) {
  return (
    <span
      className={classNames(
        'gx-tagline font-medium text-text-secondary uppercase',
        size === 'large' ? 'text-micro' : 'text-tiny',
      )}
    >
      {t('app.tagline')}
    </span>
  );
}

/**
 * The GuaraniX logo, drawn with live text and SVG so it reads on both themes
 * without a backing chip: the X tile leads, "GUARANI" follows in a light,
 * wide-spaced cut and the bold X closes it. The tagline is live text too.
 * Brodi is the assistant, never the logo.
 */
export function GuaranixLogo({
  variant = 'wordmark',
  size = 'regular',
  className,
}: GuaranixLogoProps) {
  const withTile = variant === 'tagline' || variant === 'lockup';
  const lockup = (
    <span className={classNames('inline-flex items-center', withTile ? LOCKUP_GAPS[size] : null)}>
      {withTile || variant === 'mark' ? <LogoMark size={size} /> : null}
      {variant === 'mark' ? null : <Wordmark size={size} />}
    </span>
  );
  return (
    <span
      role="img"
      aria-label={t('app.name')}
      className={classNames('inline-flex shrink-0 flex-col items-center gap-3', className)}
    >
      {lockup}
      {/* Under the whole lockup, not the letters: a long slogan still fits a phone. */}
      {variant === 'tagline' ? <Tagline size={size} /> : null}
    </span>
  );
}

/** Lends Inter's ₲ to both stacks (see fonts.ts): Geist has none and Archivo's looks like a G. */
export const GUARANI_SIGN_FONT = 'GX Guarani Sign';

export const fontFamilies = {
  /** Headings, big numbers (times, kilos, prices) and the logo, in the expanded cut. */
  display: `'${GUARANI_SIGN_FONT}', 'Archivo Variable', Archivo, system-ui, sans-serif`,
  /** Body text and UI. */
  sans: `'${GUARANI_SIGN_FONT}', 'Geist Variable', Geist, system-ui, sans-serif`,
} as const;

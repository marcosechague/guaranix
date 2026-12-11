/**
 * Semantic color tokens. Every app reads them through CSS variables (see `styles/theme.css`);
 * this file is the reference for code that needs raw values (meta theme-color, Capacitor, charts).
 * `theme.css` must stay in sync: `colors.test.ts` checks it.
 */
export const colorTokenNames = [
  'background',
  'surface',
  'surfaceSunken',
  'border',
  'divider',
  'text',
  'textSoft',
  'textSecondary',
  'accent',
  'accentHover',
  'accentText',
  'accentStrong',
  'onAccent',
  'accentSoft',
  'success',
  'successSoft',
  'warning',
  'warningSoft',
] as const;

export type ColorTokenName = (typeof colorTokenNames)[number];
export type ColorScheme = Readonly<Record<ColorTokenName, string>>;
export type ThemeName = 'dark' | 'light';

/** Default for the member app and for anything shown on a phone. */
export const darkColors: ColorScheme = {
  background: '#0A0B0D',
  surface: '#141518',
  surfaceSunken: '#0F1013',
  border: '#26282D',
  divider: '#1F2125',
  text: '#F5F6F2',
  textSoft: '#C9CCC3',
  textSecondary: '#9FA39A',
  accent: '#D9F24A',
  accentHover: '#E6FF6B',
  accentText: '#D9F24A',
  accentStrong: '#D9F24A',
  onAccent: '#0A0B0D',
  accentSoft: '#1E2414',
  success: '#6EE7A0',
  successSoft: '#15301F',
  warning: '#FF8A5B',
  warningSoft: '#33200F',
};

/** Light theme: warm paper background, white cards with soft shadows. */
export const lightColors: ColorScheme = {
  background: '#F4F5F1',
  surface: '#FFFFFF',
  surfaceSunken: '#ECEEE7',
  border: '#E1E3DB',
  divider: '#ECEEE7',
  text: '#0F1012',
  textSoft: '#3F423B',
  textSecondary: '#5A5D55',
  accent: '#D9F24A',
  accentHover: '#E6FF6B',
  accentText: '#3A4A00',
  accentStrong: '#5C7300',
  onAccent: '#0A0B0D',
  accentSoft: '#F0F5D4',
  success: '#2F6B3F',
  successSoft: '#E3F2DF',
  warning: '#8A2E0E',
  warningSoft: '#FBE6DC',
};

export const colorSchemes: Readonly<Record<ThemeName, ColorScheme>> = {
  dark: darkColors,
  light: lightColors,
};

/** CSS custom property that holds a token, e.g. `textSecondary` → `--gx-color-text-secondary`. */
export function colorVariableName(token: ColorTokenName): string {
  return `--gx-color-${token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

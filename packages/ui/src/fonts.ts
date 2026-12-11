// Self-hosted so the fonts are cached by the service worker and work offline (font-display: swap).
import '@fontsource-variable/geist';
// The width axis lets titles and numbers use Archivo's expanded cut.
import '@fontsource-variable/archivo/wdth.css';
import interLatinExtended from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url';
import { GUARANI_SIGN_FONT } from './tokens/typography';

/*
 * Geist has no ₲ and Archivo's reads like a plain G, so amounts would show
 * "G 300.000". This face lends Inter's ₲ (only that character) to both stacks;
 * the file downloads only on screens that show an amount.
 */
if (typeof document !== 'undefined' && 'fonts' in document) {
  const sign = new FontFace(GUARANI_SIGN_FONT, `url(${interLatinExtended}) format('woff2')`, {
    weight: '100 900',
    display: 'swap',
    unicodeRange: 'U+20B2',
  });
  document.fonts.add(sign);
  void sign.load().catch(() => undefined);
}

#!/usr/bin/env node
/**
 * Draws the logo originals in docs/brand/ (light artwork on black, which
 * generate-brand-assets.py turns into transparent cut-outs and app icons):
 *   gx-icon-original.png           the X from guaranix-x.svg
 *   guaranix-wordmark-original.png "GUARANI" in Archivo's widest cut plus the X
 * The wordmark uses the same font file the apps ship, so it matches <GuaranixLogo />.
 *
 *   node scripts/brand/render-brand-originals.mjs && python3 scripts/brand/generate-brand-assets.py
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(fileURLToPath(import.meta.url), '../../..');
const BRAND = join(ROOT, 'docs/brand');
const require = createRequire(join(ROOT, 'packages/ui/package.json'));
const archivoDir = dirname(require.resolve('@fontsource-variable/archivo/package.json'));
const archivo = readFileSync(join(archivoDir, 'files/archivo-latin-wdth-normal.woff2')).toString(
  'base64',
);
const x = readFileSync(join(BRAND, 'guaranix-x.svg'), 'utf8');

const page = (body) => `<!doctype html><html><head><style>
  @font-face { font-family: Archivo; src: url(data:font/woff2;base64,${archivo}); font-weight: 100 900; font-stretch: 62% 125%; }
  html, body { margin: 0; background: #000; }
  .stage { display: inline-flex; align-items: center; padding: 48px; color: #f4f5f2; }
  .word { display: inline-flex; align-items: center; white-space: nowrap; font: 800 280px/1 Archivo; font-stretch: 125%; letter-spacing: -0.035em; }
  .word svg { height: 0.72em; width: auto; margin-left: 0.06em; }
  .icon svg { width: 1000px; height: auto; }
</style></head><body><div class="stage">${body}</div></body></html>`;

const browser = await chromium.launch();
const tab = await browser.newPage();
async function render(body, file) {
  await tab.setContent(page(body));
  await tab.evaluate(() => document.fonts.ready);
  await tab.locator('.stage').screenshot({ path: join(BRAND, file) });
}
await render(`<span class="icon">${x}</span>`, 'gx-icon-original.png');
await render(`<span class="word">GUARANI${x}</span>`, 'guaranix-wordmark-original.png');
await browser.close();

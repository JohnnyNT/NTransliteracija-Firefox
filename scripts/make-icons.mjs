// Draws the extension icons with the pre-installed Chromium (Playwright).
// Run only when the icon design changes: node scripts/make-icons.mjs
//
//   icon-16, icon-32, icon-48   fill the whole image (toolbar, browser pages)
//   icon-128                    the picture is 96 px with 16 px of empty space
//                               on every side, as the Chrome Web Store asks
//   logo-96                     fills the whole image; shown on the settings page

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'extension', 'static', 'icons');

/** The icon drawn `size` px wide in the middle of a transparent `canvas` px image. */
export const iconHtml = (size, canvas = size) => `<!doctype html><meta charset="utf-8"><style>
  html, body { margin: 0; background: transparent; }
  body { width: ${canvas}px; height: ${canvas}px; display: flex; align-items: center; justify-content: center; }
  .icon {
    width: ${size}px; height: ${size}px; box-sizing: border-box;
    border-radius: ${Math.round(size * 0.2)}px; overflow: hidden; position: relative;
    background: #0C4076; color: #fff;
    font: 800 ${Math.round(size * 0.74)}px/1 Inter, "DejaVu Sans", sans-serif;
    display: flex; align-items: center; justify-content: center;
  }
  .icon span { transform: translateY(-${Math.round(size * 0.05)}px); }
  .icon::after {
    content: ""; position: absolute; left: 0; right: 0; bottom: 0;
    height: ${Math.max(2, Math.round(size * 0.12))}px; background: #C6363C;
  }
</style><div class="icon"><span>Ћ</span></div>`;

const IMAGES = [
  { file: 'icon-16.png', size: 16 },
  { file: 'icon-32.png', size: 32 },
  { file: 'icon-48.png', size: 48 },
  { file: 'icon-128.png', size: 96, canvas: 128 },
  { file: 'logo-96.png', size: 96 },
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch();
  for (const { file, size, canvas = size } of IMAGES) {
    const page = await browser.newPage({ viewport: { width: canvas, height: canvas }, deviceScaleFactor: 1 });
    await page.setContent(iconHtml(size, canvas));
    await page.screenshot({ path: path.join(outDir, file), omitBackground: true });
    await page.close();
  }
  await browser.close();
  console.log('Icons written to', path.relative(root, outDir));
}

// Builds the browser extension into dist/firefox/.
//
//   node scripts/build.mjs          normal build
//   node scripts/build.mjs --test   adds access to all sites, so automated
//                                   tests can run without a click on the button

import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'extension');
const out = path.join(root, 'dist', 'firefox');
const forTests = process.argv.includes('--test');

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(path.join(src, 'static'), out, { recursive: true });

const shared = {
  bundle: true,
  charset: 'utf8',
  target: 'firefox140',
  legalComments: 'none',
  logLevel: 'warning',
  dropLabels: forTests ? [] : ['TEST'],
};
// content.js     injected when the user asks for a transliteration
// auto.js        loaded by the browser on remembered sites
// background.js  the background script
// options.js     the settings page
for (const name of ['content', 'auto', 'background', 'options']) {
  await build({
    ...shared,
    entryPoints: [path.join(src, 'src', `${name}.js`)],
    outfile: path.join(out, `${name}.js`),
    format: 'iife',
  });
}

const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const manifestPath = path.join(out, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
manifest.version = version;
if (forTests) manifest.host_permissions = ['<all_urls>'];
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Built ${path.relative(root, out)} (version ${version}${forTests ? ', test build' : ''})`);

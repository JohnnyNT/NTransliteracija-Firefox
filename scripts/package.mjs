// Builds the extension and packs it into two zip files in dist/:
//
//   ntransliteracija-firefox-<version>.zip
//       the extension, manifest.json at the top of the zip. This is the file
//       to upload to addons.mozilla.org, and the file to pick in
//       about:debugging ("Load Temporary Add-on") to try it out by hand.
//   ntransliteracija-firefox-<version>-izvorni-kod.zip
//       the source code the first file is built from. addons.mozilla.org
//       asks for it, because the scripts of the extension are put together
//       by a build tool. BUILD.md in it tells the reviewers how to build.
//
// Needs the `zip` program. Run with: npm run package

import { readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const built = path.join(dist, 'firefox');

// What the build needs, and the documents that explain it.
const SOURCES = [
  'BUILD.md', 'LICENSE', 'README.md', 'ZA-PROGRAMERE.md', 'PRIVATNOST.md',
  'package.json', 'package-lock.json', 'core', 'extension', 'scripts',
];

execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs')], { stdio: 'inherit' });
const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));

const zip = async (file, cwd, what) => {
  await rm(file, { force: true });
  execFileSync('zip', ['-r', '-X', '-q', file, ...what], { cwd });
  console.log('Packed', path.relative(root, file));
};

await zip(path.join(dist, `ntransliteracija-firefox-${version}.zip`), built, ['.']);
await zip(path.join(dist, `ntransliteracija-firefox-${version}-izvorni-kod.zip`), root, SOURCES);

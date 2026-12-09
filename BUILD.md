# Build instructions (for add-on reviewers)

This file is for the reviewers at addons.mozilla.org. It explains how to build
the extension from this source code and get the same files as in the uploaded
package.

## What is generated

The four scripts of the extension (`background.js`, `content.js`, `auto.js`
and `options.js`) are bundled by [esbuild](https://esbuild.github.io/) from the
modules in `extension/src/` and `core/`. They are **not minified**. Everything
else in the package (`manifest.json`, `options.html`, `run-report.js`,
`run-selection.js`, `_locales/`, `icons/`) is copied unchanged from
`extension/static/`; the build only writes the version number from
`package.json` into `manifest.json`.

There is no remote code and there are no runtime dependencies. The only
development dependency is esbuild, at the version fixed in `package-lock.json`.

## Requirements

- Any operating system esbuild runs on. The package was built on Ubuntu 24.04
  (x86-64); the default reviewer environment (Ubuntu 24.04, ARM64) works too.
- [Node.js](https://nodejs.org/) 20 or newer, with the npm that comes with it.
  The package was built with Node.js 22.
- The `zip` program, only for the last step (`npm run package`).

## Steps

```
npm ci
npm run build
```

The built extension is then in `dist/firefox/`. Its files are identical to
the files in the uploaded package.

To make the zip files as well:

```
npm run package
```

This runs the same build and writes `dist/ntransliteracija-firefox-<version>.zip`
(the extension) and `dist/ntransliteracija-firefox-<version>-izvorni-kod.zip`
(this source code).

## Where things are

- `core/` – the transliteration library (Serbian Latin to Cyrillic and back).
- `extension/src/` – the sources of the four scripts.
- `extension/static/` – files copied into the package as they are.
- `scripts/build.mjs` – the build script; `scripts/package.mjs` – the packaging script.

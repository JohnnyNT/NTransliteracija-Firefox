// What addons.mozilla.org asks of the package: checked on the source files,
// so that a text that grew too long is noticed before an upload is refused.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fromStatic = (...parts) => path.join(root, 'extension', 'static', ...parts);
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));

const manifest = await json(fromStatic('manifest.json'));
const messages = {
  sr: await json(fromStatic('_locales', 'sr', 'messages.json')),
  en: await json(fromStatic('_locales', 'en', 'messages.json')),
};

test('the name and the description fit the limits of the store, in both languages', () => {
  for (const [language, texts] of Object.entries(messages)) {
    assert.ok([...texts.extensionName.message].length <= 50, `${language}: the name is over 50 characters`);
    assert.ok(
      [...texts.extensionDescription.message].length <= 132,
      `${language}: the description is over 132 characters`,
    );
  }
});

test('both languages have the same texts, and none is empty', () => {
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages.sr).sort());
  for (const texts of Object.values(messages)) {
    for (const [name, { message }] of Object.entries(texts)) assert.notEqual(message.trim(), '', name);
  }
});

test('every text the manifest refers to exists', () => {
  const names = JSON.stringify(manifest).match(/__MSG_(\w+)__/g).map((found) => found.slice(6, -2));
  assert.ok(names.length >= 4);
  for (const name of names) assert.ok(messages[manifest.default_locale][name], name);
});

test('the manifest is what the store expects', async () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.default_locale, 'sr');
  // The author is named on the settings page, as in the Chrome version.
  assert.equal(manifest.author, undefined);
  assert.equal(manifest.homepage_url, 'https://ntransliterate.dzoni.net/');
  // Nothing is asked for at installation except what works on a click.
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'contextMenus', 'storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);

  // What Firefox asks for: a lasting id, a background page instead of a
  // service worker, and the statement that no data is collected.
  const { gecko } = manifest.browser_specific_settings;
  assert.equal(gecko.id, 'ntransliteracija@dzoni.net');
  assert.deepEqual(gecko.data_collection_permissions, { required: ['none'] });
  assert.match(gecko.strict_min_version, /^\d+\.\d+$/);
  assert.deepEqual(manifest.background, { scripts: ['background.js'] });
  // Alt+Shift+S opens the History menu of Firefox.
  assert.equal(manifest.commands['transliterate-selection'].suggested_key.default, 'Alt+Shift+O');

  // The 128 px icon is a PNG of exactly that size.
  const icon = await readFile(fromStatic(manifest.icons['128']));
  assert.equal(icon.subarray(1, 4).toString(), 'PNG');
  assert.equal(icon.readUInt32BE(16), 128);
  assert.equal(icon.readUInt32BE(20), 128);
});

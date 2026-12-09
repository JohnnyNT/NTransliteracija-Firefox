// Checks what the other browser tests cannot: that after a real key press or
// a real click Firefox shows its question about access to the site, that a
// yes makes the site remembered and a no is not asked twice. (Firefox
// refuses to ask unless a person has just clicked or pressed a key, so the
// normal tests go around the question.)
//
// Needs Linux with a display and python3 with python-xlib. Without a screen:
//
//   xvfb-run -a npm run test:click
//
// With SHOTS=<folder> it also saves pictures of the screen there.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { extensionUrl, launchFirefox, sleep } from './firefox.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const extensionDir = path.join(root, 'dist', 'firefox');
const keys = (...args) => execFileSync('python3', [path.join(here, 'keys.py'), ...args.map(String)]);
const shot = (name) => {
  if (process.env.SHOTS) execFileSync('import', ['-window', 'root', path.join(process.env.SHOTS, `${name}.png`)]);
};
const ok = (name) => console.log(`  ok  ${name}`);

execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs')], { stdio: 'inherit' });

const server = createServer(async (request, response) => {
  const body = await readFile(path.join(here, 'latinica.html'));
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(body);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
// Two names for the same test server: two different sites for the extension.
const first = `http://localhost:${port}`;
const second = `http://127.0.0.1:${port}`;

const firefox = await launchFirefox({
  headless: false,
  // Firefox puts the background script of an extension to sleep when it has
  // nothing to do; here after two seconds, so that the test can wait for it.
  prefs: { 'extensions.background.idle.timeout': 2000 },
});
try {
  await firefox.installExtension(extensionDir);
  const page = await firefox.firstTab();
  const options = await firefox.newTab(extensionUrl('options.html'), { background: true });
  const stored = () => options.evaluate(() => browser.storage.local.get(null));
  const headline = () => page.text('#headline');
  const until = async (what, check) => {
    for (let i = 0; i < 50; i++) {
      if (await check()) return;
      await sleep(100);
    }
    shot('failed');
    assert.fail(what);
  };
  /** True while Firefox shows its question about the site. */
  const asking = () => firefox.inBrowser(() => {
    const window = Services.wm.getMostRecentWindow('navigator:browser');
    return window.PopupNotifications.isPanelOpen
      && window.PopupNotifications.panel.querySelector('popupnotification')?.id.includes('addon-webext-permissions');
  });
  /** True while the background script of the extension is running. */
  const awake = () => firefox.inBrowser(
    (id) => WebExtensionPolicy.getByID(id).extension.backgroundState === 'running',
    'ntransliteracija@dzoni.net',
  );
  /** Where on the screen something in the Firefox window is. */
  const middleOf = (selector) => firefox.inBrowser((s) => {
    const window = Services.wm.getMostRecentWindow('navigator:browser');
    const box = window.document.querySelector(s).getBoundingClientRect();
    return {
      x: Math.round(window.mozInnerScreenX + box.left + box.width / 2),
      y: Math.round(window.mozInnerScreenY + box.top + box.height / 2),
    };
  }, selector);
  const BUTTON = '#ntransliteracija_dzoni_net-browser-action';
  // New extensions sit in the puzzle-piece menu; pin the button, as a user would.
  await firefox.inBrowser(() => {
    const window = Services.wm.getMostRecentWindow('navigator:browser');
    window.CustomizableUI.addWidgetToArea('ntransliteracija_dzoni_net-browser-action', 'nav-bar');
  });

  await page.goto(`${first}/latinica.html`);
  await page.show();
  await until('the background script did not go to sleep', async () => !(await awake()));

  keys('click', 600, 500);                  // into the page, so that it has the keyboard
  keys('key', 'Alt_L+Shift_L+l');           // the shortcut for the whole page
  await until('the shortcut did not convert the page', async () => (await headline()).startsWith('Љубитељи'));
  ok('a real key press converts the page, also when the background script was asleep');

  await until('Firefox did not ask about the site', asking);
  shot('1-question');
  assert.deepEqual(await stored(), {}, 'nothing is remembered before the question is answered');
  keys('key', 'Alt_L+a');                   // "Allow"
  await until('the yes was not kept', async () => (await stored()).sites?.localhost === 'cyrillic');
  ok('Firefox asks about the site, and a yes is remembered');

  await page.goto(`${first}/druga-strana.html`);
  await until('another page of the site was not converted', async () => (await headline()).startsWith('Љубитељи'));
  ok('another page of the site is converted by itself');

  // The other site: a real click on the button, and a no.
  await page.goto(`${second}/latinica.html`);
  const button = await middleOf(BUTTON);
  keys('click', button.x, button.y);
  await until('the click on the button did not convert the page', async () => (await headline()).startsWith('Љубитељи'));
  await until('Firefox did not ask about the second site', asking);
  keys('key', 'Alt_L+d');                   // "Deny"
  await until('the no was not kept', async () => (await stored()).declined?.includes('127.0.0.1'));
  assert.equal((await stored()).sites['127.0.0.1'], undefined);
  ok('a real click on the button converts the page and asks; a no is kept and the site is not remembered');

  keys('click', button.x, button.y);        // back to the original
  await until('the second click did not restore the page', async () => (await headline()).startsWith('Ljubitelji'));
  keys('click', button.x, button.y);        // and converted again
  await until('the third click did not convert the page', async () => (await headline()).startsWith('Љубитељи'));
  await sleep(800);
  assert.equal(await asking(), false, 'the question was asked again after a no');
  ok('after a no, the site is not asked about again');
  keys('click', button.x, button.y);

  // The selected text, with the shortcut.
  await page.goto(`${second}/latinica.html?izbor`);
  await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.getElementById('exceptions'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  keys('key', 'Alt_L+Shift_L+o');
  await until(
    'the shortcut for the selection did nothing',
    async () => (await page.text('#exceptions')).startsWith('Инјекција'),
  );
  assert.ok((await headline()).startsWith('Ljubitelji'));
  ok('the shortcut for the selection converts only the selected text');

  // The right-click menu of the button.
  keys('rightclick', button.x, button.y);
  await sleep(800);
  shot('2-button-menu');
  const menu = await firefox.inBrowser(() => {
    const window = Services.wm.getMostRecentWindow('navigator:browser');
    return [...window.document.querySelectorAll('#toolbar-context-menu menuitem')]
      .filter((item) => !item.hidden && item.id.includes('ntransliteracija'))
      .map((item) => item.label);
  });
  keys('key', 'Escape');
  assert.deepEqual(menu, ['Подешавања', '🔵 NTransliterate Web App']);
  ok('the right-click menu of the button offers the settings and the web application');
} finally {
  await firefox.close();
  server.close();
}

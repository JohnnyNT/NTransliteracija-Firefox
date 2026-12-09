// Tests the built extension in a real Firefox:
//   1. the page logic, by loading dist/firefox/content.js into test pages;
//   2. the extension itself (toolbar action and selection command), installed
//      from a test build the way about:debugging does it;
//   3. the texts that follow the language of the browser, in a Serbian one
//      (only when SR_LANGPACK names the Serbian language pack of this
//      Firefox version, the file sr.xpi from Mozilla).
//
// Run with: npm run test:browser
// Firefox is looked for in the FIREFOX environment variable, then on the PATH.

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

let passed = 0;
const step = async (name, fn) => {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
};

// --- a small web server for the test pages ---------------------------------
const server = createServer(async (request, response) => {
  try {
    const name = path.basename(new URL(request.url, 'http://x').pathname);
    if (name === 'sporo.html') {
      // The Latin test page, sent slowly and cut in the middle of words, the
      // way a page arrives over a slow connection.
      const body = await readFile(path.join(here, 'latinica.html'), 'utf8');
      const cuts = ['žeza okupili', 'đunarodnom sajmu', 'ovih naslova', 'jekcija, konjunkcija', 'kies to improve']
        .map((piece) => body.indexOf(piece));
      assert.ok(cuts.every((at) => at > 0));
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      let from = 0;
      for (const at of [...cuts, body.length]) {
        response.write(body.slice(from, at));
        from = at;
        await sleep(120);
      }
      response.end();
      return;
    }
    if (name === 'content.js') {
      // The built content script, for the tests of the page logic.
      response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
      response.end(await readFile(path.join(extensionDir, name)));
      return;
    }
    const body = await readFile(path.join(here, name));
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const text = (page, selector) => page.text(selector);
/** Loads the built content script into the page, as one of the page's own scripts. */
const addContentScript = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/content.js';
  script.onload = () => resolve();
  script.onerror = () => reject(new Error('content.js did not load'));
  document.head.append(script);
}));

// --- 1. page logic ----------------------------------------------------------
execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs'), '--test'], { stdio: 'inherit' });

console.log('Page logic');
const firefox = await launchFirefox();
try {
{
  const page = await firefox.firstTab();
  await page.goto(`${base}/latinica.html`);
  await addContentScript(page);
  const original = await page.evaluate(() => document.body.innerHTML);

  await step('a Latin page is detected as Latin', async () => {
    const state = await page.evaluate(() => window.__transliteracija.pageState());
    assert.equal(state.target, null);
    assert.ok(state.counts.latin > state.counts.cyrillic);
  });

  await page.evaluate(() => window.__transliteracija.applyPage('cyrillic'));

  await step('Serbian text is converted, across inline elements', async () => {
    assert.equal(await text(page, '#headline'), 'Љубитељи књиге и џеза окупили су се у Београду');
    assert.equal(
      await text(page, '#lead'),
      'На Међународном сајму књига представљено је више од хиљаду нових наслова, а посетиоци су могли да купе и нови iPhone 15 Plus.',
    );
    assert.equal(await text(page, '#nav-home'), 'Насловна');
    assert.equal(await text(page, '#exceptions'), 'Инјекција, конјункција и Танјуг; надживети, оџак и кањон.');
  });

  await step('English text, quotes and links stay as they are', async () => {
    assert.equal(await text(page, '#english'), 'We use cookies to improve your experience on our site.');
    assert.equal(await text(page, '#nav-en'), 'Read more');
    assert.equal(await text(page, '#quote'), 'Песма „Let it be“ је објављена 1970. године, а чује се и на www.primer.rs.');
    assert.equal(await text(page, '#marked'), 'На француском се каже bonjour madame, а код нас добар дан.');
    assert.equal(await text(page, '#cyr'), 'Ово је већ ћирилица.');
  });

  await step('a menu written without spaces between its links is read word by word', async () => {
    assert.equal(await page.evaluate(() => document.getElementById('menu').innerText), 'НасловнаВестиКултураСпорт');
    assert.equal(await page.evaluate(() => document.getElementById('menu-en').innerText), 'HomeNewsAbout us');
    assert.equal(await text(page, '#letters'), 'Read more about our company');
  });

  await step('code, user input and marked parts are not touched', async () => {
    assert.equal(await text(page, '#pre'), 'const poruka = "zdravo";');
    assert.equal(await text(page, '#code'), 'npm install');
    assert.equal(await text(page, '#notranslate'), 'Ovo se ne dira.');
    assert.equal(await text(page, '#editable'), 'Ovo polje korisnik uređuje.');
    assert.equal(await page.value('#area'), 'Tekst koji korisnik piše.');
    assert.equal(await page.value('#search'), 'moj unos');
    assert.equal(await page.evaluate(() => window.poruka), 'Skripta se ne dira');
  });

  await step('title, placeholder, alt, tooltip and button label are converted', async () => {
    assert.equal(await page.title(), 'Вести дана – Пробни портал');
    assert.equal(await page.attribute('#search', 'placeholder'), 'Претрага сајта');
    assert.equal(await page.attribute('#img', 'alt'), 'Фотографија са сајма');
    assert.equal(await page.attribute('#img', 'title'), 'Кликните за увећање');
    assert.equal(await page.value('#submit'), 'Пошаљи');
  });

  await step('text inside an open shadow root is converted', async () => {
    const inShadow = await page.evaluate(
      () => document.getElementById('shadow-host').shadowRoot.getElementById('in-shadow').textContent,
    );
    assert.equal(inShadow, 'Текст у сенци странице.');
  });

  await step('content added later by the page is converted too', async () => {
    await page.evaluate(() => {
      const p = document.createElement('p');
      p.id = 'late';
      p.innerHTML = 'Najnovija vest: <b>stigla je zima</b>.';
      document.getElementById('dynamic').append(p);
    });
    await page.waitFor(() => document.getElementById('late').textContent.startsWith('Најновија'));
    assert.equal(await text(page, '#late'), 'Најновија вест: стигла је зима.');
    await page.evaluate(() => { document.getElementById('late').firstChild.nodeValue = 'Izmenjena vest: '; });
    await page.waitFor(() => document.getElementById('late').textContent.startsWith('Измењена'));
  });

  await step('restoring puts back exactly the original page', async () => {
    await page.evaluate(() => document.getElementById('late').remove());
    await page.evaluate(() => window.__transliteracija.restorePage());
    assert.equal(await page.evaluate(() => document.body.innerHTML), original);
    assert.equal(await page.title(), 'Vesti dana – Probni portal');
    assert.equal(
      await page.evaluate(() => document.getElementById('shadow-host').shadowRoot.textContent),
      'Tekst u senci stranice.',
    );
  });

  await step('with the recognition of foreign words off, everything is converted', async () => {
    await page.evaluate(() => window.__transliteracija.applyPage('cyrillic', { keepForeign: false }));
    assert.equal(await text(page, '#english'), 'Wе усе цоокиес то импрове yоур еxпериенце он оур сите.');
    assert.equal(await text(page, '#nav-en'), 'Реад море');
    assert.match(await text(page, '#lead'), /и нови иПхоне 15 Плус\.$/);
    assert.match(await text(page, '#quote'), /а чује се и на www\.primer\.rs\.$/);
    await page.evaluate(() => window.__transliteracija.restorePage());
    assert.equal(await page.evaluate(() => document.body.innerHTML), original);
  });

  await step('a selection across elements is converted and stays selected', async () => {
    await page.evaluate(() => {
      const lead = document.getElementById('lead');
      const range = document.createRange();
      range.setStart(lead.firstChild, 0);                        // "Na "
      range.setEnd(lead.querySelector('a').firstChild, 7);       // "hiljadu"
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    });
    const result = await page.evaluate(() => window.__transliteracija.transliterateSelection());
    assert.deepEqual(result, { ok: true, target: 'cyrillic', changed: true });
    assert.equal(
      await text(page, '#lead'),
      'На Међународном сајму књига представљено је више од хиљаду novih naslova, a posetioci su mogli da kupe i novi iPhone 15 Plus.',
    );
    assert.equal(
      await page.evaluate(() => getSelection().toString()),
      'На Међународном сајму књига представљено је више од хиљаду',
    );
  });

  await step('the same selection converts back to Latin', async () => {
    const result = await page.evaluate(() => window.__transliteracija.transliterateSelection());
    assert.equal(result.target, 'latin');
    assert.match(await text(page, '#lead'), /^Na Međunarodnom sajmu knjiga predstavljeno je više od hiljadu novih/);
  });

  await step('selected text in a text field is converted', async () => {
    await page.evaluate(() => {
      const area = document.getElementById('area');
      area.focus();
      area.setSelectionRange(0, 5);                              // "Tekst"
    });
    const result = await page.evaluate(() => window.__transliteracija.transliterateSelection());
    assert.equal(result.ok, true);
    assert.equal(await page.value('#area'), 'Текст koji korisnik piše.');
  });

  await step('no selection is reported', async () => {
    await page.evaluate(() => { document.activeElement.blur(); getSelection().removeAllRanges(); });
    const result = await page.evaluate(() => window.__transliteracija.transliterateSelection());
    assert.deepEqual(result, { ok: false, reason: 'no-selection' });
  });
}
{
  const page = await firefox.firstTab();
  await page.goto(`${base}/cirilica.html`);
  await addContentScript(page);

  await step('a Cyrillic page is detected and converted to Latin', async () => {
    const state = await page.evaluate(() => window.__transliteracija.pageState());
    assert.ok(state.counts.cyrillic > state.counts.latin);
    await page.evaluate(() => window.__transliteracija.applyPage('latin'));
    assert.equal(await text(page, '#headline'), 'Ljubitelji knjige i džeza okupili su se u Beogradu');
    assert.equal(
      await text(page, '#lead'),
      'Na Međunarodnom sajmu knjiga predstavljeno je više od hiljadu novih naslova. Read more on our site.',
    );
    assert.equal(await text(page, '#caps'), 'NJEGOŠ I LJUBAV');
    assert.equal(await text(page, '#russian'), 'Ruska reč язык ostaje.');
    assert.equal(await page.attribute('#search', 'placeholder'), 'Pretraga sajta');
    assert.equal(await page.title(), 'Vesti dana');
  });
}

// --- 2. the real extension --------------------------------------------------
console.log('Extension');
{
  await firefox.installExtension(extensionDir);
  const page = await firefox.firstTab();
  await page.goto(`${base}/latinica.html`);
  // The settings page, opened behind the test page. It is one of the
  // extension's own pages, so the scripts run in it (`worker.evaluate`) can
  // use the extension's functions and reach its background script.
  const options = await firefox.newTab(extensionUrl('options.html'), { background: true });
  const worker = { evaluate: options.evaluate };
  const badge = () => worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return chrome.action.getBadgeText({ tabId: tab.id });
  });
  const press = (hook) => worker.evaluate(async (name) => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    await (await chrome.runtime.getBackgroundPage()).__testHooks[name](tab);
  }, hook);
  const stored = () => worker.evaluate(() => chrome.storage.local.get(null));
  const registered = async () => (await worker.evaluate(
    async () => (await chrome.runtime.getBackgroundPage()).__testHooks.registered(),
  )).map((script) => script.matches);
  const headline = (text) => page.waitFor(
    (start) => document.getElementById('headline').textContent.startsWith(start), text,
  );
  // The badge of a page that converted itself arrives a moment later.
  const expectBadge = async (expected) => {
    for (let i = 0; i < 50 && (await badge()) !== expected; i++) await sleep(100);
    assert.equal(await badge(), expected);
  };
  const LATIN = 'Ljubitelji knjige i džeza okupili su se u Beogradu';
  const CYRILLIC = 'Љубитељи књиге и џеза окупили су се у Београду';

  await step('the toolbar action converts the page and shows a badge', async () => {
    await press('togglePage');
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.equal(await badge(), 'ЋИР');
  });

  await step('the script is remembered for the site', async () => {
    assert.deepEqual((await stored()).sites, { '127.0.0.1': 'cyrillic' });
    assert.deepEqual(await registered(), [['*://127.0.0.1/*']]);
  });

  await step('other pages of the site are converted by themselves', async () => {
    await page.goto(`${base}/latinica.html?druga-strana`);
    await headline('Љубитељи');
    assert.equal(await page.title(), 'Вести дана – Пробни портал');
    assert.equal(await text(page, '#english'), 'We use cookies to improve your experience on our site.');
    const inShadow = await page.evaluate(
      () => document.getElementById('shadow-host').shadowRoot.getElementById('in-shadow').textContent,
    );
    assert.equal(inShadow, 'Текст у сенци странице.');
    await expectBadge('ЋИР');
  });

  await step('a page that arrives in pieces is converted correctly', async () => {
    await page.goto(`${base}/sporo.html`);
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.equal(
      await text(page, '#lead'),
      'На Међународном сајму књига представљено је више од хиљаду нових наслова, а посетиоци су могли да купе и нови iPhone 15 Plus.',
    );
    assert.equal(await text(page, '#exceptions'), 'Инјекција, конјункција и Танјуг; надживети, оџак и кањон.');
    assert.equal(await text(page, '#english'), 'We use cookies to improve your experience on our site.');
    assert.equal(await text(page, '#pre'), 'const poruka = "zdravo";');
    assert.equal(await page.value('#area'), 'Tekst koji korisnik piše.');
  });

  await step('a frame from another site inside a remembered site is not touched', async () => {
    await page.goto(`${base}/okvir.html`);
    await headline('Вести са другог сајта');
    // The title of the page in the frame is asked of the browser itself;
    // the extension converts titles too, so an untouched one is still Latin.
    await sleep(500);
    const inFrame = await firefox.inBrowser(() => {
      const window = Services.wm.getMostRecentWindow('navigator:browser');
      const frames = window.gBrowser.selectedBrowser.browsingContext.children;
      return frames.length === 1 ? frames[0].currentWindowGlobal.documentTitle : `frames: ${frames.length}`;
    });
    assert.equal(inFrame, 'Vesti dana – Probni portal');
  });

  await step('a page already in the remembered script is left as it is', async () => {
    await page.goto(`${base}/cirilica.html`);
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.equal(await text(page, '#russian'), 'Руска реч язык остаје.');
  });

  await step('a second click restores the page, clears the badge and forgets the site', async () => {
    await page.goto(`${base}/latinica.html`);
    await headline('Љубитељи');
    await press('togglePage');
    assert.equal(await text(page, '#headline'), LATIN);
    assert.equal(await badge(), '');
    assert.deepEqual((await stored()).sites, {});
    assert.deepEqual(await registered(), []);
    await page.reload();
    assert.equal(await text(page, '#headline'), LATIN);
  });

  await step('the selection command converts only the selected text', async () => {
    await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('exceptions'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    });
    await press('transliterateSelection');
    assert.equal(await text(page, '#exceptions'), 'Инјекција, конјункција и Танјуг; надживети, оџак и кањон.');
    assert.equal(await text(page, '#headline'), LATIN);
    assert.deepEqual((await stored()).sites, {});
  });

  await step('the selection command converts the whole page when nothing is selected', async () => {
    await page.reload();
    await press('transliterateSelection');
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.deepEqual((await stored()).sites, { '127.0.0.1': 'cyrillic' });
  });

  // --- the settings page ---
  // The settings page writes its texts a moment after it loads.
  const written = () => options.waitFor(() => document.documentElement.lang !== '');
  await options.reload();
  await written();
  const isChecked = (selector) => options.evaluate((s) => document.querySelector(s).checked, selector);
  const isVisible = (selector) => options.evaluate((s) => document.querySelector(s).getClientRects().length > 0, selector);

  const actionTitle = () => worker.evaluate(() => chrome.action.getTitle({}));

  await step('the settings page shows the settings, the remembered site and the author', async () => {
    assert.equal(await isChecked('#keepForeign'), true);
    assert.equal(await isChecked('#rememberSites'), true);
    assert.equal(await text(options, '#sites .site'), '127.0.0.1');
    assert.match(await text(options, 'footer'), /Никола Томић/);
    const links = await options.evaluate(() => [...document.querySelectorAll('footer a')].map((a) => a.getAttribute('href')));
    assert.ok(links.length > 0);
    for (const link of links) assert.equal(link, 'https://ntransliterate.dzoni.net/');
    assert.match(await text(options, '#version'), /^\d+\.\d+\.\d+$/);
    const texts = await options.evaluate(() => [...document.querySelectorAll('[data-i18n]')].map((e) => e.textContent.trim()));
    assert.ok(texts.length > 10);
    for (const written of texts) assert.notEqual(written, '');
  });

  await step('everything is in Serbian until the user chooses English', async () => {
    // This test browser is in English; the texts do not follow it.
    assert.equal(await worker.evaluate(() => chrome.i18n.getUILanguage().slice(0, 2)), 'en');
    assert.equal(await options.evaluate(() => document.documentElement.lang), 'sr');
    assert.equal(await text(options, 'h1'), 'НТранслитерација');
    assert.equal(await options.title(), 'Подешавања – НТранслитерација');
    assert.equal(await options.attribute('#languages [data-language="sr"]', 'aria-pressed'), 'true');
    assert.equal(await actionTitle(), 'Преслови целу страну (поновни клик враћа оригинал)');
    assert.equal((await stored()).settings, undefined);
  });

  await step('a note in English under the switch says the settings can be read in English', async () => {
    assert.equal(await text(options, '#languageHint'), 'Settings are also available in English');
    assert.equal(await options.attribute('#languageHint', 'lang'), 'en');
    assert.equal(await isVisible('#languageHint'), true);
    assert.equal(
      await options.attribute('#languages [data-language="en"]', 'title'),
      'Show the settings in English',
    );
    // The note points at the middle of the English button.
    const offset = await options.evaluate(() => {
      const hint = document.getElementById('languageHint');
      const button = document.querySelector('#languages [data-language="en"]').getBoundingClientRect();
      const pointer = parseFloat(getComputedStyle(hint).getPropertyValue('--pointer'));
      return Math.abs(hint.getBoundingClientRect().right - pointer - (button.left + button.width / 2));
    });
    assert.ok(offset <= 2, `the pointer is ${offset}px off`);
  });

  await step('a site can be forgotten on the settings page', async () => {
    await options.click('#sites button');
    await options.waitFor(() => document.querySelectorAll('#sites li').length === 0);
    assert.deepEqual((await stored()).sites, {});
    assert.deepEqual(await registered(), []);
    assert.equal(await isVisible('#sitesEmpty'), true);
  });

  await step('with remembering turned off, a converted site is not remembered', async () => {
    await options.click('#rememberSites');
    await options.waitFor(() => !document.getElementById('rememberSites').checked);
    await page.show();
    await page.reload();
    assert.equal(await text(page, '#headline'), LATIN);
    await press('togglePage');
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.deepEqual((await stored()).sites, {});
    await press('togglePage');
  });

  await step('what the click handler knows without waiting follows the stored settings', async () => {
    const known = () => worker.evaluate(
      async () => (await chrome.runtime.getBackgroundPage()).__testHooks.knownAtOnce(),
    );
    for (let i = 0; i < 30 && (await known()).settings.rememberSites; i++) await sleep(100);
    assert.equal((await known()).settings.rememberSites, false);
    assert.deepEqual((await known()).sites, {});
  });

  await step('with the recognition of foreign words off, English is converted too', async () => {
    await options.show();
    await options.click('#keepForeign');
    await options.waitFor(() => !document.getElementById('keepForeign').checked);
    assert.deepEqual((await stored()).settings, { keepForeign: false, rememberSites: false, language: 'sr' });
    await page.show();
    await press('togglePage');
    assert.equal(await text(page, '#english'), 'Wе усе цоокиес то импрове yоур еxпериенце он оур сите.');
    await press('togglePage');
    assert.equal(await text(page, '#english'), 'We use cookies to improve your experience on our site.');
  });

  await step('the settings survive reopening the settings page', async () => {
    await options.reload();
    await written();
    assert.equal(await isChecked('#keepForeign'), false);
    assert.equal(await isChecked('#rememberSites'), false);
    await options.click('#keepForeign');
    await options.click('#rememberSites');
    for (let i = 0; i < 30 && !(await stored()).settings.rememberSites; i++) await sleep(100);
    assert.deepEqual((await stored()).settings, { keepForeign: true, rememberSites: true, language: 'sr' });
  });

  await step('the settings page can be switched to English and back', async () => {
    const pressed = (language) => options.attribute(`#languages [data-language="${language}"]`, 'aria-pressed');

    await options.click('#languages [data-language="en"]');
    await options.waitFor(() => document.documentElement.lang === 'en');
    assert.equal(await text(options, 'h1'), 'NTransliteracija');
    assert.equal(await text(options, '[data-i18n="keepForeignLabel"]'), 'Recognise English and other foreign words');
    assert.equal(await text(options, '[data-i18n="sitesTitle"]'), 'Remembered sites');
    assert.equal(await options.title(), 'Settings – NTransliteracija');
    assert.equal(await pressed('en'), 'true');
    assert.equal(await pressed('sr'), 'false');
    assert.equal(await text(options, '#languageHint'), 'Подешавања су доступна и на српском');
    assert.equal(await options.attribute('#languageHint', 'lang'), 'sr');
    for (let i = 0; i < 30 && !(await actionTitle()).startsWith('Transliterate'); i++) await sleep(100);
    assert.equal(await actionTitle(), 'Transliterate the whole page (click again to restore)');

    await options.reload();
    await written();
    assert.equal(await text(options, 'h1'), 'NTransliteracija');
    assert.equal((await stored()).settings.language, 'en');

    // A click on the note does the same as the button it points at.
    await options.click('#languageHint');
    await options.waitFor(() => document.documentElement.lang === 'sr');
    assert.equal(await text(options, 'h1'), 'НТранслитерација');
    assert.equal(await text(options, '[data-i18n="keepForeignLabel"]'), 'Препознај енглеске и друге стране речи');
    assert.equal(await text(options, '#sitesEmpty'), 'Још нема запамћених сајтова.');
    assert.equal(await pressed('sr'), 'true');
    assert.equal((await stored()).settings.language, 'sr');
    for (let i = 0; i < 30 && !(await actionTitle()).startsWith('Преслови'); i++) await sleep(100);
    assert.equal(await actionTitle(), 'Преслови целу страну (поновни клик враћа оригинал)');
  });

  await step('a setting saved by version 0.3.0 to follow the browser now means Serbian', async () => {
    await worker.evaluate(() => chrome.storage.local.set({
      settings: { keepForeign: true, rememberSites: true, language: 'auto' },
    }));
    await options.reload();
    await written();
    assert.equal(await options.evaluate(() => document.documentElement.lang), 'sr');
    assert.equal(await text(options, 'h1'), 'НТранслитерација');
  });

  await step('the right-click menu of the toolbar button opens the web application', async () => {
    // The item exists (updating a missing one fails)...
    await worker.evaluate(() => chrome.contextMenus.update('web-app', {}));
    // ...its text follows the language of the browser (English here), not
    // the language chosen on the settings page (Serbian at this point)...
    assert.equal((await stored()).settings.language, 'auto');
    assert.equal(await actionTitle(), 'Преслови целу страну (поновни клик враћа оригинал)');
    assert.equal(await worker.evaluate(async () => (await chrome.runtime.getBackgroundPage()).__testHooks.webAppTitle()), '🔵 NTransliterate Web App');
    // ...and a click on it opens the address in a new tab. (Only the
    // address is checked, so the test does not depend on the real site.)
    const address = await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const opened = new Promise((resolve) => {
        chrome.tabs.onUpdated.addListener((id, change) => { if (change.url?.startsWith('https://')) resolve([id, change.url]); });
      });
      (await chrome.runtime.getBackgroundPage()).__testHooks.menuClicked({ menuItemId: 'web-app' }, tab);
      const [id, url] = await opened;
      await chrome.tabs.remove(id);
      return url;
    });
    assert.equal(address, 'https://ntransliterate.dzoni.net/');
  });

  await step('the right-click menu of the toolbar button also has the settings', async () => {
    // Firefox has no item for the settings of an extension in that menu.
    await worker.evaluate(() => chrome.contextMenus.update('options', {}));
  });

  await step('menu items, shortcuts, author and settings page are declared', async () => {
    const commands = await worker.evaluate(() => chrome.commands.getAll());
    assert.deepEqual(commands.map((c) => c.name).sort(), ['_execute_action', 'transliterate-selection']);
    // Alt+Shift+S, the shortcut of the Chrome version, opens the History
    // menu in Firefox; the selection has Alt+Shift+O here.
    assert.deepEqual(commands.map((c) => c.shortcut).sort(), ['Alt+Shift+L', 'Alt+Shift+O']);
    const name = await worker.evaluate(() => chrome.i18n.getMessage('menuSelection'));
    assert.ok(name.length > 0);
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    assert.equal(manifest.homepage_url, 'https://ntransliterate.dzoni.net/');
    assert.match(manifest.options_ui.page, /options\.html$/);
    assert.equal(manifest.browser_specific_settings.gecko.id, 'ntransliteracija@dzoni.net');
    assert.match(manifest.name, /^(НТранслитерација - Из латинице у Ћирилицу|NTransliteracija - Serbian Latin to Cyrillic)$/);
    assert.match(manifest.short_name, /^(НТранслитерација|NTransliteracija)$/);
  });
}
} finally {
  await firefox.close();
}

// --- 3. the same extension in a Serbian browser -------------------------------
if (process.env.SR_LANGPACK) {
  console.log('Serbian browser');
  const serbian = await launchFirefox({ prefs: { 'intl.locale.requested': 'sr' } });
  try {
    await serbian.installSigned(path.resolve(process.env.SR_LANGPACK));
    await serbian.installExtension(extensionDir);
    const options = await serbian.newTab(extensionUrl('options.html'));
    await step('in a Serbian browser the name and the link to the web application are in Serbian', async () => {
      assert.equal(await options.evaluate(() => chrome.i18n.getUILanguage()), 'sr');
      assert.equal(await options.evaluate(() => chrome.runtime.getManifest().name), 'НТранслитерација - Из латинице у Ћирилицу');
      assert.equal(
        await options.evaluate(async () => (await chrome.runtime.getBackgroundPage()).__testHooks.webAppTitle()),
        '🔵 НТранслитерација Веб Апликација',
      );
      await options.evaluate(() => chrome.contextMenus.update('web-app', {}));
    });
  } finally {
    await serbian.close();
  }
} else {
  console.log('Serbian browser: skipped (SR_LANGPACK is not set)');
}
server.close();

// Leave a normal (non-test) build behind.
execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs')], { stdio: 'inherit' });
console.log(`\n${passed} browser checks passed`);

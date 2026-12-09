// Background script: reacts to the toolbar button, the right-click menu and
// the keyboard shortcuts, tells the page what to do, and remembers the
// script chosen for a site.

import { findSite, hostOf, patternFor, siteOf, sitesCovering } from './sites.js';
import { coreOptions, loadAll, saveDeclined, saveSites, withDefaults } from './settings.js';
import { translator } from './i18n.js';

const MENU_PAGE = 'transliterate-page';
const MENU_SELECTION = 'transliterate-selection';
const MENU_WEB_APP = 'web-app';
const MENU_OPTIONS = 'options';
const AUTO_SCRIPT = 'remembered-sites';
const BADGE = { cyrillic: 'ЋИР', latin: 'LAT' };
// The author's web application; opened from the right-click menu of the button.
const WEB_APP_URL = 'https://ntransliterate.dzoni.net/';

/** The texts in the language chosen on the settings page. */
const texts = async () => translator((await loadAll()).settings.language);

// About the question on access to a site. Firefox lets an extension ask for
// a permission only while it is handling a click or a key press, and that
// ends with the first thing the extension has to wait for: after an `await`,
// a promise or a callback of another browser call the question is refused,
// even for a site that is already allowed (checked with real key presses in
// Firefox 162). So a click is handled like this:
//
//   click -> the question about the site, asked at once (askAccess), going
//            by a copy of the stored data that can be read without waiting
//         -> the content script is loaded into the page and brings back the
//            state of the page and the stored data (prepare)
//         -> the page is converted, and the answer to the question decides
//            whether the site is remembered (rememberSite)

/** True when the browser call that just finished has failed. (Firefox gives null when it has not.) */
const failed = () => Boolean(chrome.runtime.lastError);

// --- What is known without waiting ------------------------------------------

// A copy of the stored data, kept where this script can read it at once.
// It only decides whether the question is asked; what is remembered always
// goes by the stored data themselves.
const COPY = 'stored';

function knownAtOnce() {
  try {
    return withDefaults(JSON.parse(localStorage.getItem(COPY)) ?? {});
  } catch {
    return withDefaults({});
  }
}

function keepCopy({ settings, sites, declined }) {
  try {
    localStorage.setItem(COPY, JSON.stringify({ settings, sites, declined }));
  } catch {
    // Without the copy the question is asked as for a new user.
  }
}

const refreshCopy = () => loadAll().then(keepCopy).catch(() => {});

// Sites of Mozilla where Firefox lets no extension work; asking for access
// there would be a question about nothing.
const CLOSED_TO_EXTENSIONS = new Set([
  'accounts-static.cdn.mozilla.net', 'accounts.firefox.com', 'addons.cdn.mozilla.net',
  'addons.mozilla.org', 'api.accounts.firefox.com', 'content.cdn.mozilla.net',
  'discovery.addons.mozilla.org', 'install.mozilla.org', 'oauth.accounts.firefox.com',
  'profile.accounts.firefox.com', 'support.mozilla.org', 'sync.services.mozilla.com',
]);

// --- Remembered sites --------------------------------------------------------

/**
 * Makes the browser load the extension by itself on the remembered sites
 * (and only there). Always works from what is stored, one call at a time,
 * so that calls made close together cannot get in each other's way.
 */
let registering = Promise.resolve();
function registerRememberedSites() {
  registering = registering.then(async () => {
    const { settings, sites } = await loadAll();
    const matches = settings.rememberSites ? Object.keys(sites).map(patternFor) : [];
    const [existing] = await chrome.scripting.getRegisteredContentScripts({ ids: [AUTO_SCRIPT] });
    if (matches.length === 0) {
      if (existing) await chrome.scripting.unregisterContentScripts({ ids: [AUTO_SCRIPT] });
      return;
    }
    const script = {
      id: AUTO_SCRIPT,
      matches,
      js: ['auto.js'],
      runAt: 'document_start',
      allFrames: true,
      persistAcrossSessions: true,
    };
    if (existing) await chrome.scripting.updateContentScripts([script]);
    else await chrome.scripting.registerContentScripts([script]);
  }).catch(() => {});
  return registering;
}

/** Not asked: the answer when there was no question about the site. */
const NOT_ASKED = Promise.resolve('not-asked');

/**
 * Asks the browser for access to the site of this tab, when a whole-page
 * conversion would want to remember it. When the site is already allowed,
 * the browser answers yes without showing anything. Must be called straight
 * from the click or the key press, before anything is waited for.
 *
 * @returns {Promise<'granted' | 'denied' | 'not-asked'>}
 */
let askAccess = (tab) => {
  const host = hostOf(tab.url ?? '');
  const site = siteOf(tab.url ?? '');
  if (site === null || CLOSED_TO_EXTENSIONS.has(host)) return NOT_ASKED;
  const { settings, sites, declined } = knownAtOnce();
  if (!settings.rememberSites || declined.includes(site)) return NOT_ASKED;
  try {
    return chrome.permissions.request({ origins: [patternFor(findSite(host, sites) ?? site)] })
      .then((granted) => (granted ? 'granted' : 'denied'), () => 'not-asked');
  } catch {
    // The browser did not let us ask this time; the next click asks again.
    return NOT_ASKED;
  }
};
// Automated tests cannot click, and without a click the browser refuses to
// ask. The test build has access to all sites, so there nothing is asked.
// eslint-disable-next-line no-unused-labels
TEST: askAccess = () => NOT_ASKED;

/**
 * Remembers the script for the site of this tab, when the extension may
 * work on that site: the user has just said yes to the question, or the
 * site (or all sites) was allowed before. A no is remembered too, so that
 * the question is not asked again for that site.
 *
 * @param {object} stored  what loadAll gives
 * @param {Promise<string>} access  what askAccess gave
 */
async function rememberSite(tab, target, { settings, sites, declined }, access) {
  const host = hostOf(tab.url ?? '');
  const site = siteOf(tab.url ?? '');
  if (site === null || !settings.rememberSites || declined.includes(site)) return;
  const known = findSite(host, sites);
  if (known !== null && sites[known] === target) return;

  const key = known ?? site;
  if ((await access) === 'denied') {
    const latest = await loadAll();
    if (!latest.declined.includes(site)) await saveDeclined([...latest.declined, site]);
    return;
  }
  if (!(await chrome.permissions.contains({ origins: [patternFor(key)] }))) return;
  const latest = await loadAll();
  await saveSites({ ...latest.sites, [key]: target });
  await registerRememberedSites();
}

/**
 * Stops remembering the site of this tab. The access the user gave to the
 * site is kept, so that turning it on again does not ask a second time; it
 * is taken away when the site is removed on the settings page.
 */
async function forgetSite(tab) {
  const host = hostOf(tab.url ?? '');
  if (host === null) return;
  const { sites } = await loadAll();
  const covering = sitesCovering(host, sites);
  if (covering.length === 0) return;
  const rest = { ...sites };
  for (const site of covering) delete rest[site];
  await saveSites(rest);
  await registerRememberedSites();
}

/** Drops remembered sites the extension may no longer access. */
async function dropSitesWithoutAccess() {
  const { sites } = await loadAll();
  const kept = {};
  for (const [site, target] of Object.entries(sites)) {
    if (await chrome.permissions.contains({ origins: [patternFor(site)] })) kept[site] = target;
  }
  if (Object.keys(kept).length !== Object.keys(sites).length) await saveSites(kept);
  await registerRememberedSites();
}

/**
 * Converts the tabs of remembered sites that were opened before the browser
 * had the extension ready: the tabs it brings back when it starts.
 */
async function convertOpenTabs() {
  const { settings, sites } = await loadAll();
  const patterns = Object.keys(sites).map(patternFor);
  if (!settings.rememberSites || patterns.length === 0) return;
  for (const tab of await chrome.tabs.query({ url: patterns })) {
    // A tab that is not loaded yet gets the script from the browser later.
    if (tab.id === undefined || tab.discarded || tab.status === 'unloaded') continue;
    chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['auto.js'] })
      .catch(() => {});
  }
}

// --- Talking to the page -----------------------------------------------------

/** What the main frame of the page answered. */
const mainFrame = (results) => results?.find((entry) => entry.frameId === 0)?.result ?? null;

/**
 * Loads the content script into every frame of the tab that allows it and
 * gives `done` the report of the page (see report() in content.js), or null
 * when the page cannot be reached.
 */
function prepare(tabId, done) {
  const files = ['content.js', 'run-report.js'];
  chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files }, (results) => {
    if (!failed()) { done(mainFrame(results)); return; }
    // Some frame refused (another site inside the page); the main frame is enough.
    chrome.scripting.executeScript(
      { target: { tabId }, files },
      (again) => done(failed() ? null : mainFrame(again)),
    );
  });
}

/**
 * Runs a function in the page, in all frames ('all') or in the listed ones.
 * Gives the results to `done`, or null when the page cannot be reached.
 */
function run(tabId, frameIds, func, args, done) {
  const target = frameIds === 'all' ? { tabId, allFrames: true } : { tabId, frameIds };
  chrome.scripting.executeScript({ target, func, args }, (results) => {
    if (!failed()) { done(results); return; }
    if (frameIds !== 'all') { done(null); return; }
    chrome.scripting.executeScript(
      { target: { tabId }, func, args },
      (again) => done(failed() ? null : again),
    );
  });
}

async function setBadge(tabId, text) {
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#0C4076' });
    await chrome.action.setBadgeText({ tabId, text });
  } catch {
    // The tab is gone; nothing to show.
  }
}

/** Shows for a moment that the page cannot be changed (browser pages, the store). */
async function showUnavailable(tabId) {
  try {
    const text = await texts();
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#B3261E' });
    await chrome.action.setBadgeText({ tabId, text: '!' });
    await chrome.action.setTitle({ tabId, title: text('unavailable') });
    setTimeout(() => {
      chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
      chrome.action.setTitle({ tabId, title: text('actionTitle') }).catch(() => {});
    }, 4000);
  } catch {
    // The tab is gone; nothing to show.
  }
}

/** Puts the texts of the button and of the right-click menus in the chosen language. */
async function showLanguage() {
  const text = await texts();
  await chrome.action.setTitle({ title: text('actionTitle') });
  await chrome.contextMenus.update(MENU_SELECTION, { title: text('menuSelection') });
  await chrome.contextMenus.update(MENU_PAGE, { title: text('menuPage') });
  await chrome.contextMenus.update(MENU_OPTIONS, { title: text('menuOptions') });
}

/**
 * The text of the link to the web application in the right-click menu of the
 * toolbar button. Unlike the other texts it follows the language of the
 * browser, as the author asked: English in an English Firefox, Serbian in a
 * Serbian one (and in any other, Serbian being the main language).
 *
 * The browser draws that menu itself and takes only plain text from an
 * extension: no background colour, no bold type, no coloured letters. A
 * blue mark in front of the text is what can make the item stand out.
 */
const webAppTitle = () => `🔵 ${chrome.i18n.getMessage('menuWebApp')}`;

// --- Actions -----------------------------------------------------------------

/**
 * Whole page: convert to the other script and remember that for the site,
 * or put the original back and forget the site.
 *
 * @param {boolean} fromClick  true when called straight from a click or a
 *     key press, the only moment the question about the site can be asked
 */
function togglePage(tab, fromClick, done = () => {}) {
  if (!tab?.id) { done(); return; }
  // First the question about the site, while the click still counts.
  const access = fromClick ? askAccess(tab) : NOT_ASKED;
  prepare(tab.id, (report) => {
    if (report === null) showUnavailable(tab.id).then(done);
    else toggleWith(tab, report, access, done);
  });
}

/** The second half of togglePage, once the report of the page is known. */
function toggleWith(tab, { state, stored }, access, done) {
  const tabId = tab.id;
  keepCopy(stored);
  if (state.target !== null) {
    run(tabId, 'all', () => globalThis.__transliteracija?.restorePage(), [], () => {
      Promise.all([setBadge(tabId, ''), forgetSite(tab)]).catch(() => {}).then(done);
    });
    return;
  }
  const target = state.counts.cyrillic > state.counts.latin ? 'latin' : 'cyrillic';
  // The site is remembered once the question is answered...
  const remembering = rememberSite(tab, target, stored, access).catch(() => {});
  // ...and in the meantime the page is converted.
  run(
    tabId, 'all',
    (t, options) => globalThis.__transliteracija?.applyPage(t, options),
    [target, coreOptions(stored.settings)],
    (applied) => {
      const shown = applied === null ? showUnavailable(tabId) : setBadge(tabId, BADGE[target]);
      Promise.all([shown, remembering]).then(done);
    },
  );
}

/**
 * Selected text only; falls back to the whole page when nothing is selected.
 * Whether something is selected is known only after the page has answered,
 * and by then Firefox no longer lets the question about the site be asked.
 * So the page is converted, and the site is remembered only when the
 * extension is already allowed to work on it.
 */
function transliterateSelection(tab, frameId = 0, done = () => {}) {
  if (!tab?.id) { done(); return; }
  const tabId = tab.id;
  const attempt = (frame, next) => chrome.scripting.executeScript(
    { target: { tabId, frameIds: [frame] }, files: ['content.js', 'run-selection.js'] },
    (results) => next(failed() ? null : results?.[0]?.result ?? null, frame),
  );
  const finish = (answer, frame) => {
    if (answer === null) { showUnavailable(tabId).then(done); return; }
    if (answer.result.ok !== false) { done(); return; }
    // Nothing is selected: do the whole page instead.
    if (frame !== 0) { togglePage(tab, false, done); return; }
    // The answer of the main frame says all togglePage needs to know. The
    // other frames get the content script on the way.
    chrome.scripting.executeScript(
      { target: { tabId, allFrames: true }, files: ['content.js'] },
      () => { void chrome.runtime.lastError; },
    );
    toggleWith(tab, answer, NOT_ASKED, done);
  };
  attempt(frameId, (answer, frame) => {
    if (answer === null && frame !== 0) attempt(0, finish);
    else finish(answer, frame);
  });
}

// --- Browser events ----------------------------------------------------------

chrome.runtime.onInstalled.addListener(() => {
  // The menus of a page are made with the texts in the language of the
  // browser and put in the chosen language right after (showLanguage).
  chrome.contextMenus.removeAll(() => {
    // On a page: the selected text, or the whole page.
    chrome.contextMenus.create({
      id: MENU_SELECTION,
      title: chrome.i18n.getMessage('menuSelection'),
      contexts: ['selection', 'editable'],
    });
    chrome.contextMenus.create({
      id: MENU_PAGE,
      title: chrome.i18n.getMessage('menuPage'),
      contexts: ['page', 'frame', 'link', 'image'],
    });
    // On the button in the toolbar: the settings (Firefox has no ready-made
    // item for them there) and the link to the web application.
    chrome.contextMenus.create({
      id: MENU_OPTIONS,
      title: chrome.i18n.getMessage('menuOptions'),
      contexts: ['action'],
    });
    chrome.contextMenus.create({
      id: MENU_WEB_APP,
      title: webAppTitle(),
      contexts: ['action'],
    }, () => {
      void chrome.runtime.lastError;
      showLanguage().catch(() => {});
    });
  });
  dropSitesWithoutAccess().catch(() => {});
});

// The copy for askAccess, brought up to date every time this script starts.
refreshCopy();

// Once in every browser session, the first time this script runs: tabs that
// were already open get their remembered script. The session storage is
// emptied when the browser restarts, which is what makes it "once".
(async () => {
  const { started } = await chrome.storage.session.get('started');
  if (started) return;
  await chrome.storage.session.set({ started: true });
  // The browser does not keep the text of the button from the last session.
  showLanguage().catch(() => {});
  await convertOpenTabs();
})().catch(() => {});

// Makes the browser run this script when it starts, for the lines above.
chrome.runtime.onStartup.addListener(() => {});

chrome.action.onClicked.addListener((tab) => togglePage(tab, true));

function menuClicked(info, tab) {
  if (info.menuItemId === MENU_SELECTION) transliterateSelection(tab, info.frameId ?? 0);
  else if (info.menuItemId === MENU_PAGE) togglePage(tab, true);
  else if (info.menuItemId === MENU_OPTIONS) chrome.runtime.openOptionsPage();
  else if (info.menuItemId === MENU_WEB_APP) chrome.tabs.create({ url: WEB_APP_URL });
}
chrome.contextMenus.onClicked.addListener(menuClicked);

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'transliterate-selection') transliterateSelection(tab);
});

// A remembered site converted itself while loading: show it on the button.
chrome.runtime.onMessage.addListener((request, sender) => {
  if (request?.type === 'auto-applied' && sender.tab?.id !== undefined && BADGE[request.target]) {
    setBadge(sender.tab.id, BADGE[request.target]);
  }
});

// The user took a site's access away in the browser's own settings.
chrome.permissions.onRemoved.addListener(() => {
  dropSitesWithoutAccess().catch(() => {});
});

// The settings page changed the remembered sites, the language or turned
// remembering off.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  refreshCopy();
  if (changes.sites || changes.settings) registerRememberedSites();
  if (changes.settings) showLanguage().catch(() => {});
});

// Lets the automated browser tests press the button without a real click.
// Everything under the TEST label is removed from normal builds.
// eslint-disable-next-line no-unused-labels
TEST: globalThis.__testHooks = {
  togglePage: (tab) => new Promise((resolve) => { togglePage(tab, true, resolve); }),
  transliterateSelection: (tab) => new Promise((resolve) => { transliterateSelection(tab, 0, resolve); }),
  registered: async () => {
    await registering;
    return chrome.scripting.getRegisteredContentScripts();
  },
  webAppTitle,
  menuClicked,
  knownAtOnce,
};

// The settings page.

import { loadAll, saveDeclined, saveSettings, saveSites } from './settings.js';
import { patternFor } from './sites.js';
import { languageFor, translator } from './i18n.js';

const ALL_SITES = { origins: ['*://*/*'] };

const byId = (id) => document.getElementById(id);

/** Writes the fixed texts of the page in the chosen language. */
function localize(text, language) {
  document.documentElement.lang = language;
  document.title = `${text('optionsTitle')} – ${text('extensionShortName')}`;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = text(element.dataset.i18n);
  }
  byId('languages').setAttribute('aria-label', text('languageLabel'));
  for (const button of byId('languages').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
  // The note under the switch is written in the other language, for those
  // who cannot read this one, and points at the button of that language.
  const other = language === 'sr' ? 'en' : 'sr';
  const otherButton = byId('languages').querySelector(`[data-language="${other}"]`);
  const hint = byId('languageHint');
  hint.textContent = text('otherLanguageHint');
  hint.lang = other;
  hint.dataset.language = other;
  const fromRight = byId('languages').offsetWidth - otherButton.offsetLeft - otherButton.offsetWidth / 2;
  hint.style.setProperty('--pointer', `${Math.round(fromRight)}px`);
  byId('version').textContent = chrome.runtime.getManifest().version;
}

/** One line of a list: the site, an optional note and a button. */
function row(site, note, buttonText, onClick) {
  const item = document.createElement('li');
  const name = document.createElement('span');
  name.className = 'site';
  name.textContent = site;
  item.append(name);
  if (note) {
    const script = document.createElement('span');
    script.className = 'script';
    script.textContent = note;
    item.append(script);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = buttonText;
  button.addEventListener('click', onClick);
  item.append(button);
  return item;
}

async function forget(site) {
  const { sites } = await loadAll();
  const { [site]: _removed, ...rest } = sites;
  await saveSites(rest);
  // The access to the site goes too; a general permission for all sites stays.
  await chrome.permissions.remove({ origins: [patternFor(site)] }).catch(() => {});
}

async function askAgain(site) {
  const { declined } = await loadAll();
  await saveDeclined(declined.filter((other) => other !== site));
}

async function render() {
  const { settings, sites, declined } = await loadAll();
  const text = await translator(settings.language);
  localize(text, languageFor(settings.language));

  byId('keepForeign').checked = settings.keepForeign;
  byId('rememberSites').checked = settings.rememberSites;

  const names = Object.keys(sites).sort((a, b) => a.localeCompare(b));
  byId('sitesEmpty').hidden = names.length > 0;
  byId('sites').replaceChildren(...names.map((site) => row(
    site,
    text(sites[site] === 'latin' ? 'scriptLatin' : 'scriptCyrillic'),
    text('forget'),
    () => forget(site),
  )));

  byId('declinedBlock').hidden = declined.length === 0;
  byId('declined').replaceChildren(...[...declined].sort((a, b) => a.localeCompare(b)).map(
    (site) => row(site, '', text('askAgain'), () => askAgain(site)),
  ));

  const allSites = await chrome.permissions.contains(ALL_SITES);
  byId('allSitesText').textContent = text(allSites ? 'allSitesGranted' : 'allSitesHelp');
  const button = byId('allSitesButton');
  button.textContent = text(allSites ? 'allSitesRevoke' : 'allSitesGrant');
  button.classList.toggle('primary', !allSites);
  button.dataset.granted = String(allSites);
}

// One change at a time, so that two quick clicks do not undo each other.
let changing = Promise.resolve();
function changeSetting(name, value) {
  changing = changing.then(async () => {
    const { settings } = await loadAll();
    await saveSettings({ ...settings, [name]: value });
  }).catch(() => {});
  return changing;
}

render();

for (const name of ['keepForeign', 'rememberSites']) {
  byId(name).addEventListener('change', (event) => changeSetting(name, event.target.checked));
}

for (const button of [...byId('languages').querySelectorAll('button'), byId('languageHint')]) {
  button.addEventListener('click', () => changeSetting('language', button.dataset.language));
}

byId('allSitesButton').addEventListener('click', async (event) => {
  // The browser shows its own question; it must be asked directly from the click.
  if (event.currentTarget.dataset.granted === 'true') await chrome.permissions.remove(ALL_SITES);
  else await chrome.permissions.request(ALL_SITES);
  render();
});

// Keep the page in step with what happens elsewhere (the toolbar button,
// the browser's own page for extension permissions).
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') render();
});
chrome.permissions.onAdded.addListener(render);
chrome.permissions.onRemoved.addListener(render);

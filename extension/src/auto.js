// Runs by itself, before the page content loads, on sites the user asked to
// always see in one script. Everything else is injected only on request.

import './content.js';
import { findSite } from './sites.js';
import { coreOptions, loadAll } from './settings.js';

const api = globalThis.__transliteracija;

// Tells the background script, so that the toolbar button shows the script.
const report = () => {
  const target = api.currentTarget();
  if (target === null || window !== window.top) return;
  chrome.runtime.sendMessage({ type: 'auto-applied', target }).catch(() => {});
};

(async () => {
  if (api.currentTarget() !== null) return;
  const { settings, sites } = await loadAll();
  if (!settings.rememberSites) return;
  const site = findSite(location.hostname, sites);
  if (site === null || api.currentTarget() !== null) return;
  api.applyPage(sites[site], coreOptions(settings));
  report();
})();

// A page brought back with the Back button is still converted, but the
// button has lost its label in the meantime.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) report();
});

// Injected into a page when the user asks for a transliteration (and loaded
// by the browser itself on remembered sites, as part of auto.js). It only
// defines functions; the background script decides what to call.

import { applyPage, currentTarget, pageCounts, pageState, restorePage } from './page.js';
import { transliterateSelection } from './selection.js';
import { coreOptions, loadAll } from './settings.js';

/**
 * Everything the background script needs to know before it acts, in one
 * answer: the state of the page and what the extension has stored. (One
 * answer, because the browser forgets that the user has clicked after the
 * second question; see background.js.)
 */
async function report() {
  if (window !== window.top) return null;
  return { state: pageState(), stored: await loadAll() };
}

/** Transliterates the selected text and reports like report() does. */
async function selectionWithReport() {
  const stored = await loadAll();
  const result = transliterateSelection(coreOptions(stored.settings));
  return { result, state: pageState(), stored };
}

if (globalThis.__transliteracija === undefined) {
  globalThis.__transliteracija = {
    pageState,
    pageCounts,
    currentTarget,
    applyPage,
    restorePage,
    transliterateSelection,
    report,
    selectionWithReport,
  };
}

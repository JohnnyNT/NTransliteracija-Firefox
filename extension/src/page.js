// Transliterating a whole page, keeping it transliterated while the page
// loads more content, and putting the original text back.

import { countScripts, isForeignText, toCyrillic, toLatin } from '../../core/index.js';
import {
  blockOf, blockText, collectAttributes, collectTextNodes, groupByBlock, isInsideSkipped,
  TEXT_ATTRIBUTES, textNodesOfBlock,
} from './dom.js';

const HAS_LATIN = /\p{Script=Latin}/u;
const HAS_CYRILLIC = /\p{Script=Cyrillic}/u;

const state = {
  /** 'cyrillic' | 'latin' while the page is transliterated, otherwise null */
  target: null,
  /** Options for the conversion to Cyrillic (see toCyrillic in the core). */
  options: {},
  /** Text node -> { original, converted } */
  texts: new Map(),
  /** { element, name, original, converted } for attributes */
  attributes: [],
  title: null,
  observer: null,
  /** Open shadow roots that are being watched for changes. */
  shadowRoots: new Set(),
};

const convert = (text, target) =>
  (target === 'latin' ? toLatin(text) : toCyrillic(text, state.options));
// A whole block of foreign text is skipped, unless the user turned that off.
const isForeign = (text) => state.options.keepForeign !== false && isForeignText(text);
const hasSourceScript = (text, target) =>
  (target === 'latin' ? HAS_CYRILLIC : HAS_LATIN).test(text);

/** The text of a node as the page wrote it, before our conversion. */
function originalOf(node) {
  const current = node.nodeValue;
  const known = state.texts.get(node);
  if (known === undefined) return current;
  if (known.converted === current) return known.original;
  // While a page is still loading, the browser adds text to the end of a
  // node we have already converted. The whole original is put together
  // again, so that a word cut in half by the loading comes out right.
  if (current.startsWith(known.converted)) {
    return known.original + current.slice(known.converted.length);
  }
  return current; // the page has replaced the text
}

function convertTextNode(node, target) {
  const current = node.nodeValue;
  const known = state.texts.get(node);
  // Already converted by us and not changed by the page since.
  if (known !== undefined && known.converted === current) return;
  const original = originalOf(node);
  if (!hasSourceScript(original, target)) return;
  const converted = convert(original, target);
  if (converted === current) return;
  state.texts.set(node, { original, converted });
  node.nodeValue = converted;
}

/** Puts a node back as the page wrote it and forgets about it. */
function leaveAlone(node) {
  if (!state.texts.has(node)) return;
  const original = originalOf(node);
  state.texts.delete(node);
  if (node.nodeValue !== original) node.nodeValue = original;
}

/**
 * @param {Text[][]} groups  text nodes, one group for each block of text
 */
function convertGroups(groups, target) {
  for (const group of groups) {
    if (target === 'latin') {
      for (const node of group) convertTextNode(node, target);
      continue;
    }
    // To Cyrillic: a block of text that is foreign as a whole (an English
    // paragraph, an English menu item) is left alone entirely. The block is
    // judged by what the page wrote, not by what we have made of it so far.
    const text = blockText(group, originalOf);
    if (!HAS_LATIN.test(text)) continue;
    if (isForeign(text)) {
      for (const node of group) leaveAlone(node);
    } else {
      for (const node of group) convertTextNode(node, target);
    }
  }
}

const convertNodes = (nodes, target) => convertGroups(groupByBlock(nodes), target);

/**
 * Text nodes that have changed, each together with the rest of its block,
 * so that a block is always judged as a whole.
 */
function wholeBlocks(nodes) {
  const groups = [];
  for (const group of groupByBlock(nodes)) {
    groups.push(textNodesOfBlock(blockOf(group[0])) ?? group);
  }
  return groups;
}

const readAttribute = ({ element, name }) =>
  (name === 'value' ? element.value : element.getAttribute(name));
const writeAttribute = ({ element, name }, text) => {
  if (name === 'value') element.value = text;
  else element.setAttribute(name, text);
};

function convertAttributes(entries, target) {
  for (const entry of entries) {
    const current = readAttribute(entry);
    if (!current || !hasSourceScript(current, target)) continue;
    const known = state.attributes.find(
      (a) => a.element === entry.element && a.name === entry.name,
    );
    if (known !== undefined && known.converted === current) continue;
    if (target === 'cyrillic' && isForeign(current)) continue;
    const converted = convert(current, target);
    if (converted === current) continue;
    if (known !== undefined) Object.assign(known, { original: current, converted });
    else state.attributes.push({ ...entry, original: current, converted });
    writeAttribute(entry, converted);
  }
}

function convertTitle(target) {
  const current = document.title;
  if (!current || (state.title !== null && state.title.converted === current)) return;
  if (!hasSourceScript(current, target)) return;
  if (target === 'cyrillic' && isForeign(current)) return;
  const converted = convert(current, target);
  if (converted === current) return;
  state.title = { original: current, converted };
  document.title = converted;
}

// --- Content added or changed by the page after the conversion -------------

function forgetRemovedNodes() {
  if (state.texts.size < 5000) return;
  for (const node of state.texts.keys()) {
    if (!node.isConnected) state.texts.delete(node);
  }
  state.attributes = state.attributes.filter((a) => a.element.isConnected);
}

function onMutations(mutations) {
  const target = state.target;
  if (target === null) return;
  const nodes = new Set();
  const attributes = [];
  for (const mutation of mutations) {
    if (mutation.type === 'characterData') {
      const node = mutation.target;
      if (node.nodeType === Node.TEXT_NODE && node.isConnected && !isInsideSkipped(node)) {
        nodes.add(node);
      }
    } else if (mutation.type === 'attributes') {
      const element = mutation.target;
      if (element.isConnected && !isInsideSkipped(element)) {
        attributes.push({ element, name: mutation.attributeName });
      }
    } else {
      for (const added of mutation.addedNodes) {
        if (!added.isConnected) continue;
        if (added.nodeType !== Node.TEXT_NODE && added.nodeType !== Node.ELEMENT_NODE) continue;
        if (isInsideSkipped(added)) continue;
        for (const node of collectTextNodes(added, [], watchShadowRoot)) nodes.add(node);
        collectAttributes(added, attributes);
      }
    }
  }
  if (nodes.size > 0) convertGroups(wholeBlocks([...nodes]), target);
  if (attributes.length > 0) convertAttributes(attributes, target);
  convertTitle(target);
  forgetRemovedNodes();
  // Drop the records caused by our own changes.
  state.observer.takeRecords();
}

const OBSERVED = {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: TEXT_ATTRIBUTES,
};

function startObserving() {
  state.observer = new MutationObserver(onMutations);
  // The document itself is observed, so this also works before the page has
  // started loading its content (sites remembered by the user).
  state.observer.observe(document, OBSERVED);
}

/** Changes inside an open shadow root are not seen from outside it. */
function watchShadowRoot(shadowRoot) {
  if (state.shadowRoots.has(shadowRoot) || state.observer === null) return;
  state.shadowRoots.add(shadowRoot);
  state.observer.observe(shadowRoot, OBSERVED);
}

/** Converts everything that is on the page right now. */
function convertWholePage() {
  const target = state.target;
  const root = document.documentElement;
  if (target === null || root === null) return;
  convertNodes(collectTextNodes(root, [], watchShadowRoot), target);
  convertAttributes(collectAttributes(root), target);
  convertTitle(target);
  // Drop the records caused by our own changes.
  state.observer.takeRecords();
}

// --- Public ----------------------------------------------------------------

/** Letter counts of the page text, used to choose the direction. */
export function pageCounts() {
  const total = { cyrillic: 0, latin: 0 };
  if (document.body === null) return total;
  for (const node of collectTextNodes(document.body)) {
    const counts = countScripts(node.nodeValue);
    total.cyrillic += counts.cyrillic;
    total.latin += counts.latin;
  }
  return total;
}

export function pageState() {
  return { target: state.target, counts: state.target === null ? pageCounts() : null };
}

/** The script the page is currently converted to, or null. */
export function currentTarget() {
  return state.target;
}

/**
 * Converts the page and keeps converting what is added to it later.
 *
 * @param {'cyrillic'|'latin'} target
 * @param {object} [options]  passed to the core, e.g. { keepForeign: false }
 */
export function applyPage(target, options = {}) {
  if (state.target !== null) restorePage();
  state.target = target;
  state.options = options;
  startObserving();
  convertWholePage();
  // On a page that is still loading, what arrives later is converted as it
  // comes. Two more passes pick up what that cannot see: shadow roots that
  // scripts attach to elements already on the page.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', convertWholePage, { once: true });
  }
  if (document.readyState !== 'complete') {
    window.addEventListener('load', convertWholePage, { once: true });
  }
  return { changed: state.texts.size };
}

export function restorePage() {
  if (state.observer !== null) {
    state.observer.disconnect();
    state.observer = null;
  }
  state.shadowRoots = new Set();
  document.removeEventListener('DOMContentLoaded', convertWholePage);
  window.removeEventListener('load', convertWholePage);
  // Put the original back only where the page has not changed the text since.
  for (const [node, { original, converted }] of state.texts) {
    if (node.nodeValue === converted) node.nodeValue = original;
  }
  for (const entry of state.attributes) {
    if (readAttribute(entry) === entry.converted) writeAttribute(entry, entry.original);
  }
  if (state.title !== null && document.title === state.title.converted) {
    document.title = state.title.original;
  }
  const restored = state.texts.size;
  state.target = null;
  state.options = {};
  state.texts = new Map();
  state.attributes = [];
  state.title = null;
  return { restored };
}

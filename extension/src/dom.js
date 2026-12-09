// Finding the text of a page that may be transliterated.

// Elements whose text is never touched when converting a whole page.
const SKIPPED_TAGS = new Set([
  'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'CODE', 'PRE', 'KBD',
  'SAMP', 'VAR', 'IFRAME', 'OBJECT', 'EMBED', 'CANVAS', 'MATH',
]);

// Inline elements do not start a new block of text: "<b>Read</b> more" is
// one piece of text for the purpose of telling Serbian from English.
const INLINE_TAGS = new Set([
  'A', 'ABBR', 'B', 'BDI', 'BDO', 'BIG', 'CITE', 'DEL', 'DFN', 'EM', 'FONT',
  'I', 'INS', 'MARK', 'Q', 'S', 'SMALL', 'SPAN', 'STRIKE', 'STRONG', 'SUB',
  'SUP', 'TIME', 'TT', 'U', 'WBR',
]);

// Languages written with the same alphabets and rules as Serbian.
const SERBIAN_LANGS = new Set(['sr', 'sh', 'bs', 'hr', 'cnr']);

const HAS_LETTER = /\p{L}/u;

const tagOf = (element) => element.nodeName.toUpperCase();

/** True when the element itself says its content must not be converted. */
function isSkippedElement(element) {
  if (SKIPPED_TAGS.has(tagOf(element))) return true;
  if (element.isContentEditable) return true;
  if (element.getAttribute('translate') === 'no') return true;
  if (element.classList.contains('notranslate')) return true;
  // A part of the page explicitly marked as another language. The language
  // of the whole page is ignored: many Serbian sites declare lang="en".
  const lang = element.getAttribute('lang');
  if (lang && element !== element.ownerDocument.documentElement) {
    const primary = lang.toLowerCase().split('-')[0];
    if (!SERBIAN_LANGS.has(primary)) return true;
  }
  return false;
}

/** True when the node sits inside something that must not be converted. */
export function isInsideSkipped(node) {
  for (let el = node.parentElement; el !== null; el = el.parentElement) {
    if (isSkippedElement(el)) return true;
  }
  return false;
}

/**
 * Collects the text nodes under a root (an element, a document or a shadow
 * root), including the ones inside open shadow roots.
 *
 * @param {(shadowRoot: ShadowRoot) => void} [onShadowRoot]  told about every
 *   open shadow root met on the way
 */
export function collectTextNodes(root, out = [], onShadowRoot = null) {
  if (root.nodeType === Node.TEXT_NODE) {
    if (HAS_LETTER.test(root.nodeValue)) out.push(root);
    return out;
  }
  const enterShadowRoot = (element) => {
    if (!element.shadowRoot) return;
    if (onShadowRoot !== null) onShadowRoot(element.shadowRoot);
    collectTextNodes(element.shadowRoot, out, onShadowRoot);
  };
  if (root.nodeType === Node.ELEMENT_NODE) {
    if (isSkippedElement(root)) return out;
    enterShadowRoot(root);
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        return HAS_LETTER.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
      if (isSkippedElement(node)) return NodeFilter.FILTER_REJECT;
      enterShadowRoot(node);
      return NodeFilter.FILTER_SKIP;
    },
  });
  while (walker.nextNode()) out.push(walker.currentNode);
  return out;
}

/** The nearest ancestor that is not an inline element. */
export function blockOf(node) {
  let el = node.parentElement;
  while (el !== null && INLINE_TAGS.has(tagOf(el))) el = el.parentElement;
  return el ?? node.getRootNode();
}

/** Groups text nodes by the block of text they belong to, in page order. */
export function groupByBlock(nodes) {
  const groups = new Map();
  for (const node of nodes) {
    const block = blockOf(node);
    const group = groups.get(block);
    if (group === undefined) groups.set(block, [node]);
    else group.push(node);
  }
  return [...groups.values()];
}

/**
 * All text nodes of one block of text, in page order, without those of the
 * blocks nested in it. Gives null for a block too large to look through
 * every time something in it changes.
 */
export function textNodesOfBlock(block, limit = 2000) {
  const out = [];
  let visited = 0;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      visited++;
      if (node.nodeType === Node.TEXT_NODE) {
        return HAS_LETTER.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
      if (!INLINE_TAGS.has(tagOf(node)) || isSkippedElement(node)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_SKIP;
    },
  });
  while (walker.nextNode()) {
    if (visited > limit) return null;
    out.push(walker.currentNode);
  }
  return visited > limit ? null : out;
}

const isOneLetter = (node) => node.nodeValue.trim().length <= 1;

// Two text nodes touch when nothing (not even dropped white space) lies
// between them: "<b>N</b>aslovna", "Na <b>sajmu</b>".
//
// Two elements standing side by side are different: "<a>Naslovna</a><a>Vesti</a>"
// is a menu written without spaces, two words on the screen and not the name
// "NaslovnaVesti". They do not touch, unless one of them holds a single
// letter (a word drawn letter by letter: "<i>R</i><i>e</i><i>a</i><i>d</i>").
function touch(previous, next) {
  const after = previous.nextSibling ?? previous.parentNode.nextSibling;
  const nothingBetween = after === next || after === next.parentNode ||
    previous.parentNode.nextSibling === next || previous.parentNode.nextSibling === next.parentNode;
  if (!nothingBetween) return false;
  const sideBySide = previous.parentNode !== next.parentNode &&
    previous.parentNode.nextSibling === next.parentNode;
  return !sideBySide || isOneLetter(previous) || isOneLetter(next);
}

/**
 * The text of a block as the reader sees it: neighbouring pieces are joined
 * directly, pieces separated by white space or other elements with a space.
 *
 * @param {(node: Text) => string} [textOf]  the text to take for a node
 */
export function blockText(group, textOf = (node) => node.nodeValue) {
  let text = textOf(group[0]);
  for (let i = 1; i < group.length; i++) {
    text += (touch(group[i - 1], group[i]) ? '' : ' ') + textOf(group[i]);
  }
  return text;
}

// Attributes that hold text the reader sees.
export const TEXT_ATTRIBUTES = ['title', 'alt', 'placeholder', 'aria-label'];
const ATTRIBUTE_SELECTOR = TEXT_ATTRIBUTES.map((name) => `[${name}]`).join(',');
const BUTTON_SELECTOR = 'input[type="button"],input[type="submit"],input[type="reset"]';

/**
 * Collects { element, name } for visible-text attributes under a root.
 * The name "value" stands for the label of an <input> button.
 */
export function collectAttributes(root, out = []) {
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE &&
      root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return out;
  const visit = (element) => {
    if (isSkippedElement(element) || isInsideSkipped(element)) return;
    for (const name of TEXT_ATTRIBUTES) {
      if (element.hasAttribute(name)) out.push({ element, name });
    }
    if (element.matches(BUTTON_SELECTOR) && element.value) out.push({ element, name: 'value' });
  };
  if (root.nodeType === Node.ELEMENT_NODE) visit(root);
  for (const element of root.querySelectorAll(`${ATTRIBUTE_SELECTOR},${BUTTON_SELECTOR}`)) {
    visit(element);
  }
  return out;
}

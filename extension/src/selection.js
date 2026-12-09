// Transliterating only the text the user has selected.

import { detectScript, toCyrillic, toLatin } from '../../core/index.js';

const NEVER = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel', 'email', '']);

const convert = (text, target, options) =>
  (target === 'latin' ? toLatin(text) : toCyrillic(text, options));
const opposite = (text) => (detectScript(text) === 'cyrillic' ? 'latin' : 'cyrillic');

/** The focused element, looking through open shadow roots. */
function activeElement() {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

function isTextControl(element) {
  if (!element) return false;
  if (element.nodeName === 'TEXTAREA') return true;
  return element.nodeName === 'INPUT' && TEXT_INPUT_TYPES.has((element.getAttribute('type') ?? '').toLowerCase());
}

/** Selected text inside an <input> or <textarea>. */
function transliterateInControl(control, options) {
  let start;
  let end;
  try {
    start = control.selectionStart;
    end = control.selectionEnd;
  } catch {
    return null; // input types that do not expose their selection
  }
  if (start === null || end === null || start === end) return null;
  const selected = control.value.slice(start, end);
  const target = opposite(selected);
  const converted = convert(selected, target, options);
  if (converted !== selected) {
    control.setRangeText(converted, start, end, 'select');
    control.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }));
  }
  return { ok: true, target, changed: converted !== selected };
}

/** The pieces of text nodes covered by a range: { node, from, to }. */
function piecesOf(range) {
  const pieces = [];
  const root = range.commonAncestorContainer;
  const add = (node) => {
    const parent = node.parentElement;
    if (parent && NEVER.has(parent.nodeName.toUpperCase())) return;
    const from = node === range.startContainer ? range.startOffset : 0;
    const to = node === range.endContainer ? range.endOffset : node.nodeValue.length;
    if (to > from) pieces.push({ node, from, to });
  };
  if (root.nodeType === Node.TEXT_NODE) {
    add(root);
    return pieces;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    if (range.intersectsNode(walker.currentNode)) add(walker.currentNode);
  }
  return pieces;
}

function editingHostOf(node) {
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  return element?.closest?.('[contenteditable]:not([contenteditable="false"])') ?? null;
}

/**
 * @param {object} [options]  passed to the core, e.g. { keepForeign: false }
 */
export function transliterateSelection(options = {}) {
  const active = activeElement();
  if (isTextControl(active)) {
    const result = transliterateInControl(active, options);
    if (result !== null) return result;
  }

  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return { ok: false, reason: 'no-selection' };
  }

  const target = opposite(selection.toString());
  const ranges = [];
  let changed = false;
  for (let i = 0; i < selection.rangeCount; i++) {
    const range = selection.getRangeAt(i);
    const saved = {
      startContainer: range.startContainer,
      startOffset: range.startOffset,
      endContainer: range.endContainer,
      endOffset: range.endOffset,
    };
    for (const { node, from, to } of piecesOf(range)) {
      const original = node.nodeValue.slice(from, to);
      const converted = convert(original, target, options);
      if (converted === original) continue;
      node.replaceData(from, to - from, converted);
      changed = true;
      if (node === saved.endContainer) saved.endOffset = from + converted.length;
    }
    ranges.push(saved);
  }

  // Changing the text moves the selection; put it back around the same text.
  selection.removeAllRanges();
  for (const saved of ranges) {
    const range = document.createRange();
    range.setStart(saved.startContainer, saved.startOffset);
    range.setEnd(saved.endContainer, saved.endOffset);
    selection.addRange(range);
  }

  // Let rich-text editors know their content changed.
  if (changed && ranges.length > 0) {
    const host = editingHostOf(ranges[0].startContainer);
    if (host) host.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }));
  }
  return { ok: true, target, changed };
}

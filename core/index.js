// Пресловљавање — the transliteration core.
//
//   toCyrillic(text)     Serbian Latin    -> Serbian Cyrillic
//   toLatin(text)        Serbian Cyrillic -> Serbian Latin
//   detectScript(text)   "cyrillic" | "latin" | "none"
//   transliterate(text)  detects the script and converts to the other one
//   isForeignText(text)  true when a Latin-script text is not Serbian
//
// No dependencies. Works in browsers, browser extensions and Node.

import { toLatin } from './cyrillic-to-latin.js';
import { isForeignText, toCyrillic } from './latin-to-cyrillic.js';
import { countScripts, detectScript } from './detect.js';

/**
 * Converts a text to the other script.
 *
 * @param {string} text
 * @param {object} [options]
 * @param {'auto'|'cyrillic'|'latin'} [options.to='auto']  target script;
 *   "auto" converts to the opposite of the script the text is mostly in
 * Other options are passed on to toCyrillic.
 * @returns {{ text: string, from: string, to: string }}
 */
export function transliterate(text, options = {}) {
  const { to = 'auto', ...rest } = options;
  const from = detectScript(text);
  const target = to === 'auto' ? (from === 'cyrillic' ? 'latin' : 'cyrillic') : to;
  if (target !== 'cyrillic' && target !== 'latin') {
    throw new RangeError(`Unknown target script: ${to}`);
  }
  const result = target === 'latin' ? toLatin(text) : toCyrillic(text, rest);
  return { text: result, from, to: target };
}

export { toCyrillic, toLatin, countScripts, detectScript, isForeignText };

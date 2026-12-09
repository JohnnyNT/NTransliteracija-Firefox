// Decides, for one Latin-script word, whether it looks Serbian, foreign
// (mostly English) or could be either. Used when converting Latin to Cyrillic
// so that English words, brand names and similar are left untouched.

import {
  AMBIGUOUS, BRANDS, ENGLISH, MIXED_CASE_SERBIAN, SERBIAN,
} from './lexicon.js';

/**
 * Word kinds:
 *   foreign    clearly not Serbian; kept in Latin script
 *   alnum      letters mixed with digits (S24, MP3, A4); kept as it is
 *   serbian    clearly Serbian
 *   weak       unknown word that looks Serbian by its shape
 *   ambiguous  exists in both Serbian and English (more, most, list)
 *   neutral    unknown word, no evidence either way
 */

const HAS_DIGIT = /\p{N}/u;
const HAS_LETTER = /\p{L}/u;
const APOSTROPHES = /['’ʼ]/g;
const ENGLISH_CLITIC = /['’ʼ](?:s|t|re|ll|ve|d|m)$/;

// A Latin letter that the Serbian alphabet does not have (ä, é, ñ, ł ...).
// q, w, x and y are handled separately.
const NON_SERBIAN_LETTER = /[^\P{Script=Latin}a-zA-ZčćšžđČĆŠŽĐǄ-ǌ]/u;
const SERBIAN_DIACRITIC = /[čćšžđǄ-ǌ]/;
const QWXY = /[qwxy]/;
const CAMEL_CASE = /\p{Ll}\p{Lu}/u;

// Letter groups that do not occur in Serbian words...
const FOREIGN_GROUPS = /th|ch|ph|gh|tion|ll|ss|ff|pp|tt|mm|cc|gg|bb|kk|zz|nn|rr/;
// ...except in these Serbian words, where two word parts meet:
// prethodni, pothranjen, posthumno, posttraumatski, vannastavni, superrevizija.
const SERBIAN_GROUP_EXCEPTIONS =
  /(?:pre|po|o|na|ras|is)th(?:od|ran|la[dđ]|va[tć]|r[lv]|uk)|posth|thilj|postt|vann|superr|interr|hiperr|transs|nuzz|bezz/;

// Endings and letter patterns typical of Serbian words. Only used as a hint
// that a sentence is Serbian, never to decide about a single word.
const SERBIAN_SHAPE =
  /[a-z]j|.(?:ovi|evi|ima|ski|ska|sko|ske|skog|skih|nog|nih|nom|noj|nim|osti|ati|iti|uje|uju|amo|imo|emo|aju|oga|nik|ih|og|u)$/;

const BRAND = new RegExp(
  `^(?:${BRANDS.join('|')})(?:a|u|e|i|om|ov[aeiou]?|ovo[gm]|ovim|ima)?$`,
);

const extraKeep = (keepWords) => {
  if (!keepWords || keepWords.length === 0) return null;
  return new Set(keepWords.map((w) => String(w).toLowerCase()));
};

/**
 * @param {string} word      one token, original casing
 * @param {Set<string>|null} keep  extra lowercase words to always keep
 */
export function classifyWord(word, keep = null) {
  if (HAS_DIGIT.test(word) && HAS_LETTER.test(word)) return 'alnum';

  const lower = word.toLowerCase();
  if (keep !== null && keep.has(lower)) return 'foreign';
  if (ENGLISH_CLITIC.test(lower)) return 'foreign';

  const bare = lower.replace(APOSTROPHES, '');
  if (NON_SERBIAN_LETTER.test(word)) return 'foreign';
  if (SERBIAN_DIACRITIC.test(bare)) return 'serbian';
  if (QWXY.test(bare)) return 'foreign';
  if (CAMEL_CASE.test(word) && !MIXED_CASE_SERBIAN.has(word)) return 'foreign';

  if (SERBIAN.has(bare)) {
    // A lone capital letter is more often an initial than a Serbian word.
    return bare.length === 1 && word !== lower ? 'neutral' : 'serbian';
  }
  // English "I" is always a capital letter, so a lowercase "i" is Serbian.
  if (word === 'i') return 'serbian';
  if (AMBIGUOUS.has(bare)) return 'ambiguous';
  if (ENGLISH.has(bare)) return 'foreign';
  if (bare.length >= 4 && bare.endsWith('s')) {
    const stem = bare.slice(0, -1);
    if (ENGLISH.has(stem)) return 'foreign';
    if (AMBIGUOUS.has(stem)) return 'ambiguous';
  }
  if (BRAND.test(bare)) return 'foreign';
  if (FOREIGN_GROUPS.test(bare) && !SERBIAN_GROUP_EXCEPTIONS.test(bare)) {
    return 'foreign';
  }
  if (bare.length >= 4 && SERBIAN_SHAPE.test(bare)) return 'weak';
  return 'neutral';
}

export { extraKeep };

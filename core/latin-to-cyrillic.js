import { DIGRAPH_TO_CYR, LAT_TO_CYR } from './tables.js';
import { splitDigraphPositions } from './digraphs.js';
import { classifyWord, extraKeep } from './classify.js';
import { ENGLISH, UNITS } from './lexicon.js';

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

// Things that are never transliterated: links, e-mail addresses, bare domain
// names, @mentions and #hashtags.
const URL = String.raw`(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"'„“”«»]+`;
const EMAIL = String.raw`[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+`;
const DOMAIN = String.raw`(?<![\p{L}\p{N}@._-])(?:[A-Za-z0-9-]+\.)+(?:com|org|net|edu|gov|info|io|co|rs|me|eu|de|uk|us|ru|hr|ba|si|mk|tv|app|dev|biz|ai)(?![\p{L}\p{N}-])(?:\/[^\s<>"']*)?`;
const MENTION = String.raw`(?<![\p{L}\p{N}_])[@#][\p{L}\p{N}_]+`;
const WORD = String.raw`[\p{L}\p{M}\p{N}]+(?:['’ʼ][\p{L}\p{M}]+)*`;
const TOKEN = new RegExp(`(${URL}|${EMAIL}|${DOMAIN}|${MENTION})|(${WORD})`, 'giu');

const HAS_LATIN = /\p{Script=Latin}/u;
const ONLY_DIGITS = /^\p{N}+$/u;
const SENTENCE_BREAK = /[.!?…\n\r]/;
const PHRASE_BREAK = /[,;:()[\]{}"„“”«»‹›|•·–—‘’‚'`/]|\s-\s/;
const SINGLE_SPACE = /^[   ]$/;

// Roman numerals up to XXXIX (centuries, monarchs, chapters).
const ROMAN = /^(?=[IVX])X{0,3}(?:IX|IV|V?I{0,3})$/;

const KEPT_KINDS = new Set(['foreign', 'alnum', 'unit', 'roman']);

const isUpper = (ch) => ch !== ch.toLowerCase();
const isLower = (ch) => ch !== ch.toUpperCase();

function tokenize(input) {
  const tokens = [];
  let last = 0;
  for (const match of input.matchAll(TOKEN)) {
    if (match.index > last) {
      tokens.push({ type: 'sep', text: input.slice(last, match.index) });
    }
    if (match[1] !== undefined) {
      tokens.push({ type: 'protected', text: match[1] });
    } else {
      const text = match[2];
      tokens.push({ type: HAS_LATIN.test(text) ? 'word' : 'other', text });
    }
    last = match.index + match[0].length;
  }
  if (last < input.length) tokens.push({ type: 'sep', text: input.slice(last) });
  return tokens;
}

// ---------------------------------------------------------------------------
// Letters
// ---------------------------------------------------------------------------

// c + combining caron and similar decomposed forms are joined first so that
// "č" typed as two code points is still recognised.
const DECOMPOSED = /([cszCSZ])̌|([cC])́/g;
const WITH_CARON = { c: 'č', s: 'š', z: 'ž', C: 'Č', S: 'Š', Z: 'Ž' };

function composeDiacritics(text) {
  if (!text.includes('̌') && !text.includes('́')) return text;
  return text.replace(DECOMPOSED, (_, caron, acute) => {
    if (caron !== undefined) return WITH_CARON[caron];
    return acute === 'c' ? 'ć' : 'Ć';
  });
}

/** Converts the letters of one word, joining lj/nj/dž where they belong. */
function convertWord(word) {
  const lower = word.toLowerCase();
  const split = lower.length === word.length ? splitDigraphPositions(lower) : new Set();
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const next = word[i + 1];
    if (next !== undefined && !split.has(i)) {
      const cyr = DIGRAPH_TO_CYR.get((ch + next).toLowerCase());
      // "nJ" (lower then upper) is two letters, never a digraph.
      if (cyr !== undefined && !(isLower(ch) && isUpper(next))) {
        out += isUpper(ch) ? cyr.toUpperCase() : cyr;
        i++;
        continue;
      }
    }
    out += LAT_TO_CYR.get(ch) ?? ch;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Units and Roman numerals
// ---------------------------------------------------------------------------

function isAllCapsWord(token) {
  if (token === undefined || token.type !== 'word') return false;
  const { text } = token;
  return text.length >= 2 && text === text.toUpperCase() && !ROMAN.test(text);
}

function markUnitsAndNumerals(tokens, keepUnits) {
  const words = tokens.filter((t) => t.type === 'word' || t.type === 'other');
  let wordIndex = -1;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type !== 'word' && token.type !== 'other') continue;
    wordIndex++;
    if (token.type !== 'word') continue;
    const { text } = token;
    const sepBefore = tokens[i - 1]?.type === 'sep' ? tokens[i - 1].text : '';
    const before = tokens[i - 2];
    const sepAfter = tokens[i + 1]?.type === 'sep' ? tokens[i + 1].text : '';

    if (keepUnits && before !== undefined) {
      const afterNumber = before.type === 'other' && ONLY_DIGITS.test(before.text);
      if (
        (UNITS.has(text) && afterNumber && SINGLE_SPACE.test(sepBefore)) ||
        (UNITS.has(text) && before.kind === 'unit' && sepBefore === '/') ||
        ((text === 'C' || text === 'F') && afterNumber && sepBefore.endsWith('°'))
      ) {
        token.kind = 'unit';
        continue;
      }
    }

    if (!ROMAN.test(text)) continue;
    const nearby = [-2, -1, 1, 2].map((d) => words[wordIndex + d]);
    if (text === 'I') {
      // "I" is the word "и" at the start of a sentence and in all-caps
      // text. In the middle of a sentence ("Petar I", "deo I") a capital I
      // can only be the numeral one.
      const midSentence =
        before !== undefined && before.type === 'word' && /^\s+$/.test(sepBefore);
      if (!midSentence || nearby.some(isAllCapsWord)) continue;
    }
    // "V." is far more often an initial than the numeral five.
    if (text === 'V' && sepAfter.startsWith('.')) continue;
    // "VI" inside an all-caps headline is the pronoun "ви".
    if (text === 'VI' && nearby.some(isAllCapsWord)) continue;
    token.kind = 'roman';
  }
}

// ---------------------------------------------------------------------------
// Hyphenated words
// ---------------------------------------------------------------------------

const HYPHEN = /^[-\u2010\u2011]$/;
// Serbian case endings written after a foreign name: Facebook-u, iPhone-a.
const CASE_ENDING = /^(?:a|u|e|i|om|em|ov[aeiou]?|ovo[gm]|ovim|ima|ovima|ja|ju|jem|jev[aeiou]?)$/;

/**
 * In "e-mail", "Wi-Fi" or "Spider-Man" one part is clearly foreign, so the
 * short or capitalised parts next to it are kept too. A Serbian case ending
 * after the hyphen (Facebook-u) is still converted.
 */
function markHyphenated(tokens) {
  let i = 0;
  while (i < tokens.length) {
    if (tokens[i].type !== 'word') { i++; continue; }
    const parts = [tokens[i]];
    let j = i;
    while (
      tokens[j + 1]?.type === 'sep' && HYPHEN.test(tokens[j + 1].text) &&
      tokens[j + 2]?.type === 'word'
    ) {
      j += 2;
      parts.push(tokens[j]);
    }
    if (parts.length > 1 && ENGLISH.has(parts.map((p) => p.text).join('').toLowerCase())) {
      // on-line, off-line, e-mail, week-end: one English word with a hyphen.
      for (const part of parts) part.kind = 'foreign';
    } else if (parts.length > 1 && parts.some((p) => p.kind === 'foreign')) {
      parts.forEach((part, index) => {
        const { text, kind } = part;
        const isEnding = index === parts.length - 1 && CASE_ENDING.test(text);
        if (isEnding) return;
        if (kind === 'ambiguous' || (kind === 'neutral' && (text.length <= 3 || isUpper(text[0])))) {
          part.kind = 'foreign';
        }
      });
    }
    // A fully foreign compound (e-mail, Wi-Fi) counts as one English word
    // when the language of the phrase is decided.
    if (parts.length > 1 && parts.every((p) => p.kind === 'foreign')) {
      for (const part of parts.slice(1)) part.counted = false;
    }
    i = j + 1;
  }
}

// ---------------------------------------------------------------------------
// Serbian or English? Decided phrase by phrase.
// ---------------------------------------------------------------------------

function splitIntoSentences(tokens) {
  const sentences = [];
  let sentence = [];
  let phrase = [];
  const endPhrase = () => {
    if (phrase.length > 0) sentence.push(phrase);
    phrase = [];
  };
  const endSentence = () => {
    endPhrase();
    if (sentence.length > 0) sentences.push(sentence);
    sentence = [];
  };
  for (const token of tokens) {
    if (token.type === 'word') {
      phrase.push(token);
    } else if (token.type === 'sep') {
      if (SENTENCE_BREAK.test(token.text)) endSentence();
      else if (PHRASE_BREAK.test(token.text)) endPhrase();
    }
  }
  endSentence();
  return sentences;
}

function phraseLanguage(phrase) {
  let english = 0;
  let serbian = 0;
  let weak = 0;
  let neutral = 0;
  let total = 0;
  for (const { kind, counted } of phrase) {
    if (kind === 'alnum' || kind === 'unit' || kind === 'roman' || counted === false) continue;
    total++;
    if (kind === 'foreign') english++;
    else if (kind === 'serbian') serbian++;
    else if (kind === 'weak') weak++;
    else if (kind === 'neutral') neutral++;
  }
  // Every word is English or could be English: "Read more", "Sign in".
  if (english >= 1 && serbian === 0 && weak === 0 && neutral === 0) return 'en';
  // A longer phrase where English words clearly outnumber everything else.
  if (
    english >= 3 &&
    english * 2 >= total &&
    english > 2 * (serbian + weak) &&
    english >= 2 * (serbian + weak + neutral)
  ) return 'en';
  if (serbian > 0 || weak > 0) return 'sr';
  return 'unknown';
}

const hasUpper = (text) => text !== text.toLowerCase();
const isKept = (token) => token.keep === true || token.kind === 'foreign';

/**
 * Keeps words that belong to a foreign name or phrase inside a Serbian
 * sentence, when the word itself is not clearly Serbian:
 *
 *  - capitalised words next to a foreign word: "iPhone 15 Plus",
 *    "Galaxy S24 Ultra", "Tim Cook", "Steve Jobs". The first word of a
 *    sentence is always capitalised, so it is never kept because of the word
 *    that follows it.
 *  - the word after "the": "The Beatles", "The Guardian".
 *  - a word ending in -e that could be English, right after an English word:
 *    "dark mode", "last minute", "real time". In Serbian these are inflected
 *    forms (mode, minute), which do not follow an English adjective.
 */
function keepForeignNeighbours(phrase, sentenceStart) {
  for (let i = phrase.length - 1; i >= 0; i--) {
    const token = phrase[i];
    const { kind, text } = token;
    if (kind !== 'ambiguous' && kind !== 'neutral') continue;
    const previous = phrase[i - 1];
    const next = phrase[i + 1];
    const capitalised = isUpper(text[0]);
    const afterForeign = previous !== undefined && isKept(previous);

    const productName =
      capitalised &&
      kind === 'ambiguous' &&
      previous !== undefined &&
      (afterForeign || previous.kind === 'alnum') &&
      hasUpper(previous.text);
    const nameBeforeForeign =
      capitalised &&
      token !== sentenceStart &&
      next !== undefined &&
      isKept(next) &&
      isUpper(next.text[0]);
    const afterThe = previous !== undefined && previous.text.toLowerCase() === 'the';
    const englishPair = afterForeign && kind === 'ambiguous' && /e$/i.test(text);

    if (productName || nameBeforeForeign || afterThe || englishPair) token.keep = true;
  }
}

function markEnglishPhrases(tokens) {
  for (const sentence of splitIntoSentences(tokens)) {
    const languages = sentence.map(phraseLanguage);
    const hasSerbian = languages.includes('sr');
    const hasEnglish = languages.includes('en');
    const sentenceStart = sentence[0][0];
    sentence.forEach((phrase, i) => {
      const english =
        languages[i] === 'en' || (languages[i] === 'unknown' && !hasSerbian && hasEnglish);
      if (english) {
        for (const token of phrase) token.keep = true;
      } else {
        keepForeignNeighbours(phrase, sentenceStart);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Public functions
// ---------------------------------------------------------------------------

function classifyTokens(tokens, keep, keepUnits) {
  for (const token of tokens) {
    if (token.type === 'word') token.kind = classifyWord(token.text, keep);
  }
  markHyphenated(tokens);
  markUnitsAndNumerals(tokens, keepUnits);
}

/**
 * Says whether a longer piece of Latin-script text (a paragraph, a menu
 * item) is foreign as a whole, so that it can be skipped without converting
 * its parts one by one. Returns false for Serbian and for mixed text.
 *
 * @param {string} text
 * @param {object} [options]
 * @param {string[]} [options.keepWords]  extra words counted as foreign
 */
export function isForeignText(text, options = {}) {
  const input = composeDiacritics(String(text));
  if (!HAS_LATIN.test(input)) return false;
  const tokens = tokenize(input);
  classifyTokens(tokens, extraKeep(options.keepWords), true);

  let english = 0;
  let serbian = 0;
  let unknown = 0;
  for (const { type, kind, counted } of tokens) {
    if (type !== 'word' || counted === false) continue;
    if (kind === 'foreign') english++;
    else if (kind === 'serbian' || kind === 'weak') serbian++;
    else if (kind === 'neutral') unknown++;
  }
  if (english === 0) return false;
  if (serbian === 0 && unknown === 0) return true;
  return english >= 3 && english >= 3 * serbian && english >= unknown;
}

/**
 * Converts Serbian Latin to Serbian Cyrillic. Cyrillic text is left as it is.
 *
 * @param {string} text
 * @param {object} [options]
 * @param {boolean} [options.keepForeign=true]  leave English and other
 *   foreign words, brand names, Roman numerals and codes in Latin script
 * @param {boolean} [options.keepUnits=true]  leave unit symbols after a
 *   number in Latin script ("5 km")
 * @param {string[]} [options.keepWords]  extra words to always leave alone
 */
export function toCyrillic(text, options = {}) {
  const { keepForeign = true, keepUnits = true, keepWords } = options;
  let input = String(text);
  if (!HAS_LATIN.test(input)) return input;
  input = composeDiacritics(input);

  const keep = extraKeep(keepWords);
  const tokens = tokenize(input);

  if (keepForeign) {
    classifyTokens(tokens, keep, keepUnits);
    markEnglishPhrases(tokens);
  } else if (keep !== null) {
    for (const token of tokens) {
      if (token.type === 'word' && keep.has(token.text.toLowerCase())) token.keep = true;
    }
  }

  let out = '';
  for (const token of tokens) {
    if (token.type !== 'word' || token.keep || KEPT_KINDS.has(token.kind)) {
      out += token.text;
    } else {
      out += convertWord(token.text);
    }
  }
  return out;
}

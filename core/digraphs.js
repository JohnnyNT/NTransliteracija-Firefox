// Latin "lj", "nj" and "dž" are normally one Cyrillic letter (љ, њ, џ).
// In a small number of words the two letters belong to different parts of the
// word and must stay separate: in|jekcija -> инјекција, nad|živeti -> надживети.
//
// Each entry is a word stem with "|" marking the split. Entries in ANYWHERE
// are matched in any position of a word (so "neko|njugovan" also works);
// entries in AT_START only match at the beginning of a word.

const ANYWHERE = [
  'in|jekc', 'in|jekt', 'in|jicir', 'kon|jug', 'kon|junk', 'kon|jektur',
  'tan|jug', 'van|jezi', 'van|jezgr', 'n|jugoslov',
];

const AT_START = [
  'an|jon', 'in|juri',
  'nad|živ', 'nad|žnj', 'nad|žanj', 'nad|žup', 'nad|ždrel',
  'od|žal', 'od|živ', 'od|žubor', 'od|žvak', 'od|žvać',
  'pod|žanr', 'pod|žeć', 'pod|žeg', 'pod|žiz', 'pod|žig', 'pod|župan',
  'pred|život', 'pred|želu', 'pred|žetv',
];

const parse = (entry) => {
  const split = entry.indexOf('|');
  return { stem: entry.replace('|', ''), offset: split - 1 };
};

const ANYWHERE_RULES = ANYWHERE.map(parse);
const AT_START_RULES = AT_START.map(parse);

// Prefixes that can stand in front of an AT_START stem (ne|nadživljen).
const PREFIXES = ['', 'ne', 'naj'];

const EMPTY = new Set();

/**
 * Returns the positions (index of the first letter) of letter pairs in a
 * lowercase word that look like a digraph but must be written as two letters.
 */
export function splitDigraphPositions(lowerWord) {
  if (lowerWord.length < 5) return EMPTY;
  let positions = EMPTY;
  const add = (pos) => {
    if (positions === EMPTY) positions = new Set();
    positions.add(pos);
  };
  for (const { stem, offset } of ANYWHERE_RULES) {
    let from = lowerWord.indexOf(stem);
    while (from !== -1) {
      add(from + offset);
      from = lowerWord.indexOf(stem, from + 1);
    }
  }
  for (const { stem, offset } of AT_START_RULES) {
    for (const prefix of PREFIXES) {
      if (lowerWord.startsWith(prefix + stem)) add(prefix.length + offset);
    }
  }
  return positions;
}

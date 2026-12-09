// Letter tables for Serbian Cyrillic <-> Latin.
// The two arrays are aligned: CYRILLIC[i] is written LATIN[i] in Latin script.

const CYRILLIC = [...'абвгдђежзијклљмнњопрстћуфхцчџш'];
const LATIN = [
  'a', 'b', 'v', 'g', 'd', 'đ', 'e', 'ž', 'z', 'i', 'j', 'k', 'l', 'lj', 'm',
  'n', 'nj', 'o', 'p', 'r', 's', 't', 'ć', 'u', 'f', 'h', 'c', 'č', 'dž', 'š',
];

const capitalize = (s) => s[0].toUpperCase() + s.slice(1);

/** Cyrillic letter -> Latin, lowercase and "Title" forms (Љ -> Lj). */
export const CYR_TO_LAT = new Map();
/** Uppercase Cyrillic digraph letter -> ALL CAPS Latin form (Љ -> LJ). */
export const CYR_TO_LAT_CAPS = new Map();
/** Single Latin letter -> Cyrillic (both cases). */
export const LAT_TO_CYR = new Map();
/** Lowercase Latin digraph -> lowercase Cyrillic letter (lj -> љ). */
export const DIGRAPH_TO_CYR = new Map();

CYRILLIC.forEach((cyr, i) => {
  const lat = LATIN[i];
  const cyrUpper = cyr.toUpperCase();
  CYR_TO_LAT.set(cyr, lat);
  CYR_TO_LAT.set(cyrUpper, capitalize(lat));
  if (lat.length === 2) {
    CYR_TO_LAT_CAPS.set(cyrUpper, lat.toUpperCase());
    DIGRAPH_TO_CYR.set(lat, cyr);
  } else {
    LAT_TO_CYR.set(lat, cyr);
    LAT_TO_CYR.set(lat.toUpperCase(), cyrUpper);
  }
});

// Unicode has single code points for the Latin digraphs (ǆ, ǉ, ǌ and their
// upper/title-case forms). They are rare but do appear in copied text.
for (const [chars, cyr] of [['ǆǅǄ', 'џ'], ['ǉǈǇ', 'љ'], ['ǌǋǊ', 'њ']]) {
  const [lower, title, upper] = chars;
  LAT_TO_CYR.set(lower, cyr);
  LAT_TO_CYR.set(title, cyr.toUpperCase());
  LAT_TO_CYR.set(upper, cyr.toUpperCase());
}

/** Every letter of the Serbian Cyrillic alphabet, both cases. */
export const SERBIAN_CYRILLIC = new Set(CYR_TO_LAT.keys());

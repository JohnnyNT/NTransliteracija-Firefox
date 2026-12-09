import { CYR_TO_LAT, CYR_TO_LAT_CAPS, SERBIAN_CYRILLIC } from './tables.js';

const CYRILLIC_RUN = /[Ѐ-ԯ]+/g;

const isUpper = (ch) => ch !== undefined && ch !== ch.toLowerCase();
const isLower = (ch) => ch !== undefined && ch !== ch.toUpperCase();

/**
 * Converts Serbian Cyrillic to Serbian Latin. Latin text is left as it is.
 * Words that contain Cyrillic letters Serbian does not use (ы, я, щ, ќ ...)
 * are treated as another language and left untouched.
 */
export function toLatin(text) {
  return String(text).replace(CYRILLIC_RUN, (run) => {
    for (const ch of run) {
      if (!SERBIAN_CYRILLIC.has(ch)) return run;
    }
    let out = '';
    for (let i = 0; i < run.length; i++) {
      const ch = run[i];
      const caps = CYR_TO_LAT_CAPS.get(ch);
      if (caps !== undefined) {
        // Љ is "LJ" inside an all-caps word (ЉУБАВ, КОЊ) and "Lj" otherwise.
        const next = run[i + 1];
        const allCaps = next !== undefined ? isUpper(next) : isUpper(run[i - 1]);
        out += allCaps && !isLower(next) ? caps : CYR_TO_LAT.get(ch);
      } else {
        out += CYR_TO_LAT.get(ch);
      }
    }
    return out;
  });
}

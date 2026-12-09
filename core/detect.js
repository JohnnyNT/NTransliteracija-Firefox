const CYRILLIC_LETTER = /\p{Script=Cyrillic}/gu;
const LATIN_LETTER = /\p{Script=Latin}/gu;

/** Counts the Cyrillic and Latin letters in a text. */
export function countScripts(text) {
  const input = String(text);
  return {
    cyrillic: (input.match(CYRILLIC_LETTER) ?? []).length,
    latin: (input.match(LATIN_LETTER) ?? []).length,
  };
}

/**
 * Says which script a text is mostly written in:
 * "cyrillic", "latin", or "none" when it has no letters of either script.
 * Accepts a text or counts previously returned by countScripts (useful for
 * adding up many pieces of a page before deciding).
 */
export function detectScript(textOrCounts) {
  const { cyrillic, latin } =
    typeof textOrCounts === 'object' && textOrCounts !== null
      ? textOrCounts
      : countScripts(textOrCounts);
  if (cyrillic === 0 && latin === 0) return 'none';
  return cyrillic > latin ? 'cyrillic' : 'latin';
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { toCyrillic, toLatin } from '../core/index.js';
import { CORPUS } from './corpus.js';

test('ћирилица -> латиница -> ћирилица враћа исти текст', () => {
  for (const text of CORPUS) {
    assert.equal(toCyrillic(toLatin(text)), text);
  }
});

test('латиница настала из ћирилице више нема ћириличких слова', () => {
  for (const text of CORPUS) {
    assert.doesNotMatch(toLatin(text), /\p{Script=Cyrillic}/u);
  }
});

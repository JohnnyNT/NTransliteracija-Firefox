import test from 'node:test';
import assert from 'node:assert/strict';
import { AMBIGUOUS, ENGLISH, SERBIAN } from '../core/lexicon.js';

test('листе речи се не преклапају', () => {
  const overlap = (a, b) => [...a].filter((word) => b.has(word));
  assert.deepEqual(overlap(ENGLISH, AMBIGUOUS), []);
  assert.deepEqual(overlap(ENGLISH, SERBIAN), []);
  assert.deepEqual(overlap(AMBIGUOUS, SERBIAN), []);
});

test('све речи у листама су малим словима', () => {
  for (const list of [ENGLISH, AMBIGUOUS, SERBIAN]) {
    for (const word of list) assert.equal(word, word.toLowerCase());
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { countScripts, detectScript, transliterate } from '../core/index.js';

test('препознаје писмо', () => {
  assert.equal(detectScript('Добар дан'), 'cyrillic');
  assert.equal(detectScript('Dobar dan'), 'latin');
  assert.equal(detectScript('12345 !?'), 'none');
  assert.equal(detectScript(''), 'none');
});

test('одлучује по писму којег има више', () => {
  assert.equal(detectScript('Купио сам iPhone'), 'cyrillic');
  assert.equal(detectScript('Reč „ћирилица“ je lepa reč'), 'latin');
});

test('бројање слова може да се сабира по деловима стране', () => {
  const a = countScripts('Добар дан');
  const b = countScripts('OK');
  assert.deepEqual(a, { cyrillic: 8, latin: 0 });
  assert.deepEqual(b, { cyrillic: 0, latin: 2 });
  const sum = { cyrillic: a.cyrillic + b.cyrillic, latin: a.latin + b.latin };
  assert.equal(detectScript(sum), 'cyrillic');
});

test('transliterate сам бира супротно писмо', () => {
  assert.deepEqual(transliterate('Добар дан'), { text: 'Dobar dan', from: 'cyrillic', to: 'latin' });
  assert.deepEqual(transliterate('Dobar dan'), { text: 'Добар дан', from: 'latin', to: 'cyrillic' });
});

test('transliterate поштује задато писмо', () => {
  assert.equal(transliterate('Dobar dan', { to: 'latin' }).text, 'Dobar dan');
  assert.equal(transliterate('Добар дан', { to: 'cyrillic' }).text, 'Добар дан');
  assert.throws(() => transliterate('x', { to: 'greek' }), RangeError);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { toLatin } from '../core/index.js';

test('пресловљава целу азбуку', () => {
  assert.equal(
    toLatin('абвгдђежзијклљмнњопрстћуфхцчџш'),
    'abvgdđežzijklljmnnjoprstćufhcčdžš',
  );
  assert.equal(
    toLatin('АБВГДЂЕЖЗИЈКЛМНОПРСТЋУФХЦЧШ'),
    'ABVGDĐEŽZIJKLMNOPRSTĆUFHCČŠ',
  );
});

test('љ, њ и џ добијају исправна велика слова', () => {
  assert.equal(toLatin('Љубав'), 'Ljubav');
  assert.equal(toLatin('ЉУБАВ'), 'LJUBAV');
  assert.equal(toLatin('Његош и ЊЕГОШ'), 'Njegoš i NJEGOŠ');
  assert.equal(toLatin('Џеп, ЏЕП, џак'), 'Džep, DŽEP, džak');
  assert.equal(toLatin('КОЊ'), 'KONJ');
  assert.equal(toLatin('Љ. Петровић'), 'Lj. Petrović');
});

test('реченице', () => {
  assert.equal(
    toLatin('Ђак Жарко чита књигу о џунгли и љубичицама.'),
    'Đak Žarko čita knjigu o džungli i ljubičicama.',
  );
  assert.equal(toLatin('инјекција, надживети, Танјуг'), 'injekcija, nadživeti, Tanjug');
});

test('латиница, бројеви и знаци остају исти', () => {
  const text = 'Already in Latin: šta ima? 123 €, www.primer.rs';
  assert.equal(toLatin(text), text);
  assert.equal(toLatin('Windows 11 и Линукс'), 'Windows 11 i Linuks');
});

test('речи са словима којих нема у српској азбуци остају нетакнуте', () => {
  assert.equal(toLatin('язык'), 'язык');
  assert.equal(toLatin('Шта значи реч „щи“?'), 'Šta znači reč „щи“?');
});

test('празан текст', () => {
  assert.equal(toLatin(''), '');
});

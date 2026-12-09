import test from 'node:test';
import assert from 'node:assert/strict';
import { toCyrillic } from '../core/index.js';

/** Checks a list of [latin, expected cyrillic] pairs. */
const check = (pairs, options) => {
  for (const [latin, cyrillic] of pairs) {
    assert.equal(toCyrillic(latin, options), cyrillic, latin);
  }
};

test('пресловљава целу абецеду', () => {
  check([
    ['abvgdđežzijklljmnnjoprstćufhcčdžš', 'абвгдђежзијклљмнњопрстћуфхцчџш'],
    ['ABVGDĐEŽZIJKLMNOPRSTĆUFHCČŠ', 'АБВГДЂЕЖЗИЈКЛМНОПРСТЋУФХЦЧШ'],
  ]);
});

test('lj, nj и dž постају једно слово, у свим облицима великих слова', () => {
  check([
    ['Ljubav je najlepša stvar na svetu.', 'Љубав је најлепша ствар на свету.'],
    ['LJUBAV, Njegoš, NJEGOŠ, Džep, DŽEP, džak', 'ЉУБАВ, Његош, ЊЕГОШ, Џеп, ЏЕП, џак'],
    ['džem, Džordž, HODŽA, Hodža', 'џем, Џорџ, ХОЏА, Хоџа'],
    ['Ljiljana, konj, njiva, kanjon, banja', 'Љиљана, коњ, њива, кањон, бања'],
  ]);
});

test('изузеци у којима су n+j и d+ž два слова', () => {
  check([
    ['injekcija, konjunkcija, konjugacija, konjunktura', 'инјекција, конјункција, конјугација, конјунктура'],
    ['Tanjug, vanjezički, panjugoslovenski, neinjektiran', 'Танјуг, ванјезички, панјугословенски, неинјектиран'],
    ['nadživeti, odživela, podžanr, predživot', 'надживети, одживела, поджанр, предживот'],
    ['INJEKCIJA i NADŽIVETI', 'ИНЈЕКЦИЈА и НАДЖИВЕТИ'],
    // слична слова, али овде јесу једно слово
    ['odžak, nadžak, konjušar, konjanik', 'оџак, наџак, коњушар, коњаник'],
  ]);
});

test('ретки облици слова: спојена слова ǆ ǉ ǌ и растављени квачици', () => {
  check([
    ['ǆak, ǅak, ǄAK, ǉubav, ǈubav, ǊEGOŠ', 'џак, Џак, ЏАК, љубав, Љубав, ЊЕГОШ'],
    ['čas, šuma, žaba, ćevap', 'час, шума, жаба, ћевап'],
  ]);
});

test('ћирилица, бројеви и знаци остају исти', () => {
  check([
    ['Већ је ћирилица, 123!', 'Већ је ћирилица, 123!'],
    ['Reč „ћирилица“ ostaje', 'Реч „ћирилица“ остаје'],
    ['', ''],
  ]);
});

test('адресе, имејлови, домени, помињања и тарабе се не дирају', () => {
  check([
    ['Pročitaj više na www.politika.rs ili piši na petar@primer.com.',
      'Прочитај више на www.politika.rs или пиши на petar@primer.com.'],
    ['Poseti https://www.rts.rs/vesti/politika i primer.org/strana.',
      'Посети https://www.rts.rs/vesti/politika и primer.org/strana.'],
    ['Prati nas: @rts_vesti #Srbija', 'Прати нас: @rts_vesti #Srbija'],
  ]);
});

test('енглеске реченице и натписи остају нетакнути', () => {
  check([
    ['Read more', 'Read more'],
    ['Sign in', 'Sign in'],
    ['Home', 'Home'],
    ['Link in bio', 'Link in bio'],
    ['All rights reserved', 'All rights reserved'],
    ['Welcome to our website!', 'Welcome to our website!'],
    ['Click here to subscribe to our newsletter today', 'Click here to subscribe to our newsletter today'],
    ['The quick brown fox jumps over the lazy dog.', 'The quick brown fox jumps over the lazy dog.'],
    ['Breaking news: earthquake strikes northern California', 'Breaking news: earthquake strikes northern California'],
    ['Novak Đoković wins the Australian Open title in Melbourne',
      'Novak Đoković wins the Australian Open title in Melbourne'],
  ]);
});

test('енглеске речи усред српске реченице остају, остало се пресловљава', () => {
  check([
    ['Google Chrome ekstenzija za preslovljavanje', 'Google Chrome екстензија за пресловљавање'],
    ['Download aplikaciju', 'Download апликацију'],
    ['Nova online prodavnica', 'Нова online продавница'],
    ['Pesma „Let it be“ je objavljena 1970. godine.', 'Песма „Let it be“ је објављена 1970. године.'],
    ["Don't worry, be happy je pesma", "Don't worry, be happy је песма"],
    ['Stari Facebook', 'Стари Facebook'],
    ['Otvorite Google Mape', 'Отворите Google Мапе'],
    ['On-line prodaja i e-mail adresa', 'On-line продаја и e-mail адреса'],
    ['Wi-Fi mreža i USB kabl', 'Wi-Fi мрежа и УСБ кабл'],
    ['Novi Spider-Man film i rock-koncert', 'Нови Spider-Man филм и rock-концерт'],
    ['Novi update donosi dark mode i bolji gaming', 'Нови update доноси dark mode и бољи gaming'],
    ['Last minute ponude za letovanje', 'Last minute понуде за летовање'],
    ['Bend The Beatles i pesma Yesterday', 'Бенд The Beatles и песма Yesterday'],
    ['Kolačići (cookies) se koriste radi boljeg iskustva', 'Колачићи (cookies) се користе ради бољег искуства'],
    ['Programer piše kod u JavaScript-u i Python-u.', 'Програмер пише код у JavaScript-у и Python-у.'],
  ]);
});

test('називи производа и страна имена', () => {
  check([
    ['Kupio sam novi iPhone 15 Plus i Samsung Galaxy S24 Ultra u Beogradu.',
      'Купио сам нови iPhone 15 Plus и Samsung Galaxy S24 Ultra у Београду.'],
    ['Apple je predstavio novi MacBook Air.', 'Apple је представио нови MacBook Air.'],
    ['Direktor je Tim Cook.', 'Директор је Tim Cook.'],
    ['Windows Start meni', 'Windows Start мени'],
    ['New York Times piše o Srbiji', 'New York Times пише о Србији'],
    ['U tržnom centru Delta City.', 'У тржном центру Delta City.'],
    ['Podeli na Facebook-u i iPhone-a', 'Подели на Facebook-у и iPhone-а'],
    ['Samsung', 'Самсунг'],
  ]);
});

test('речи које постоје у оба језика читају се као српске у српској реченици', () => {
  check([
    ['More je bilo mirno, a most preko reke dug.', 'Море је било мирно, а мост преко реке дуг.'],
    ['To je to.', 'То је то.'],
    ['I on je tu.', 'И он је ту.'],
    ['Ja sam student', 'Ја сам студент'],
    ['Top lista', 'Топ листа'],
    ['Web portal i online test', 'Web портал и online тест'],
    ['Pogledaj YouTube video i Netflix film', 'Погледај YouTube видео и Netflix филм'],
    ['Obala Save i Dunava.', 'Обала Саве и Дунава.'],
    ['Most Brooklyn je dug.', 'Мост Brooklyn је дуг.'],
    ['BiH i SAD su potpisale sporazum.', 'БиХ и САД су потписале споразум.'],
    ['Island je ostrvo.', 'Исланд је острво.'],
  ]);
});

test('српске речи које личе на стране се ипак пресловљавају', () => {
  check([
    ['Prethodni vlasnik je pothranjen.', 'Претходни власник је потхрањен.'],
    ['posthumno, posttraumatski, vannastavni, superrevizija', 'постхумно, посттрауматски, ваннаставни, суперревизија'],
    ['ishod, ishrana, kocka, zoologija, najjači', 'исход, исхрана, коцка, зоологија, најјачи'],
  ]);
});

test('римски бројеви', () => {
  check([
    ['Henri VIII i Luj XIV su vladali u XVI veku.', 'Хенри VIII и Луј XIV су владали у XVI веку.'],
    ['II svetski rat, III razred, deo I', 'II светски рат, III разред, део I'],
    ['Petar I Karađorđević', 'Петар I Карађорђевић'],
    // „I“ на почетку реченице и у натпису великим словима је везник
    ['Rat i mir. I tako dalje.', 'Рат и мир. И тако даље.'],
    ['RAT I MIR', 'РАТ И МИР'],
    ['MI SMO ŠAMPIONI, A VI?', 'МИ СМО ШАМПИОНИ, А ВИ?'],
    // иницијал, а не број пет
    ['V. Petrović i V razred', 'В. Петровић и V разред'],
  ]);
});

test('мерне јединице иза броја и ознаке са цифрама', () => {
  check([
    ['Trčao je 5 km za 30 min, pa popio 2 l vode na 35 °C.', 'Трчао је 5 km за 30 min, па попио 2 l воде на 35 °C.'],
    ['Brzina 120 km/h, disk od 500 GB, format A4, MP3 i 5G mreža.',
      'Брзина 120 km/h, диск од 500 GB, формат A4, MP3 и 5G мрежа.'],
    // без броја испред, исте речи су обичне речи
    ['Dođi u 5 sati, m je slovo.', 'Дођи у 5 сати, м је слово.'],
  ]);
});

test('подешавање keepUnits', () => {
  assert.equal(toCyrillic('5 km', { keepUnits: false }), '5 км');
});

test('подешавање keepForeign: false пресловљава све осим адреса', () => {
  check([
    ['Read more na www.primer.rs', 'Реад море на www.primer.rs'],
    ['iPhone XIV', 'иПхоне XИВ'],
  ], { keepForeign: false });
});

test('подешавање keepWords чува задате речи', () => {
  assert.equal(
    toCyrillic('Blic i Kurir pišu', { keepWords: ['Blic'] }),
    'Blic и Курир пишу',
  );
  assert.equal(
    toCyrillic('Blic i Kurir', { keepWords: ['kurir'], keepForeign: false }),
    'Блиц и Kurir',
  );
});

test('isForeignText препознаје стране пасусе', async () => {
  const { isForeignText } = await import('../core/index.js');
  const foreign = [
    'Read more',
    'Welcome to our website!',
    'We use cookies to improve your experience on our site.',
    'Novak Đoković wins the Australian Open title in Melbourne',
  ];
  const serbian = [
    'Dobrodošli na naš sajt!',
    'Google Chrome ekstenzija',
    'Novi update za Windows 11 donosi dark mode i bolji gaming',
    'Web portal i online test',
    'Vesti',
    'Већ је ћирилица',
    '',
  ];
  for (const text of foreign) assert.equal(isForeignText(text), true, text);
  for (const text of serbian) assert.equal(isForeignText(text), false, text);
});

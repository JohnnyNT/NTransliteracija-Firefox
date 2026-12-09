import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findSite, hostOf, patternFor, registeredName, siteOf, sitesCovering,
} from '../extension/src/sites.js';

test('the site of an address is the name it is registered under', () => {
  assert.equal(siteOf('https://www.primer.rs/vesti/1?x=2#y'), 'primer.rs');
  assert.equal(siteOf('http://Sport.Primer.rs:8080/'), 'primer.rs');
  assert.equal(siteOf('https://biznis.telegraf.rs/'), 'telegraf.rs');
  assert.equal(siteOf('https://a.b.primer.com/'), 'primer.com');
  assert.equal(siteOf('http://127.0.0.1:3000/a'), '127.0.0.1');
  assert.equal(siteOf('http://localhost:3000/a'), 'localhost');
});

test('sites registered one level lower keep that level', () => {
  assert.equal(registeredName('www.primer.co.rs'), 'primer.co.rs');
  assert.equal(registeredName('vesti.primer.org.rs'), 'primer.org.rs');
  assert.equal(registeredName('primer.edu.rs'), 'primer.edu.rs');
  assert.equal(registeredName('www.primer.co.uk'), 'primer.co.uk');
  assert.equal(registeredName('moj.blogspot.com'), 'moj.blogspot.com');
  assert.equal(registeredName('www.moj.github.io'), 'moj.github.io');
  assert.equal(siteOf('https://www.пример.срб/'), 'xn--e1afmkfd.xn--90a3ac');
  assert.equal(siteOf('https://вести.пример.пр.срб/'), hostOf('https://пример.пр.срб/'));
});

test('pages without a site are not remembered', () => {
  assert.equal(siteOf('chrome://extensions'), null);
  assert.equal(siteOf('file:///home/nikola/strana.html'), null);
  assert.equal(siteOf('about:blank'), null);
  assert.equal(siteOf(''), null);
});

test('the permission pattern covers the site and its subdomains', () => {
  assert.equal(patternFor('primer.rs'), '*://*.primer.rs/*');
  assert.equal(patternFor('primer.co.rs'), '*://*.primer.co.rs/*');
  assert.equal(patternFor('localhost'), '*://localhost/*');
  assert.equal(patternFor('127.0.0.1'), '*://127.0.0.1/*');
  assert.equal(patternFor('[::1]'), '*://[::1]/*');
});

test('a remembered site covers its subdomains, the closest one wins', () => {
  const sites = { 'primer.rs': 'cyrillic', 'en.primer.rs': 'latin', 'drugi.rs': 'latin' };
  assert.equal(findSite('primer.rs', sites), 'primer.rs');
  assert.equal(findSite('www.primer.rs', sites), 'primer.rs');
  assert.equal(findSite('sport.primer.rs', sites), 'primer.rs');
  assert.equal(findSite('a.en.primer.rs', sites), 'en.primer.rs');
  assert.deepEqual(sitesCovering('a.en.primer.rs', sites).sort(), ['en.primer.rs', 'primer.rs']);
  assert.equal(findSite('mojprimer.rs', sites), null);
  assert.equal(findSite('primer.rs.evil.com', sites), null);
  assert.equal(findSite('primer.rs', {}), null);
});

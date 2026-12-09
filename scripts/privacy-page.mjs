// Turns PRIVATNOST.md into store/privatnost.html, a page that can be put on
// a web site as it is; the store asks for the address of a privacy statement.
// Run after changing PRIVATNOST.md: npm run store:privacy

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(path.join(root, 'PRIVATNOST.md'), 'utf8');

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Only what the statement uses: bold text and plain web addresses.
const inline = (text) => escape(text)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/https:\/\/[^\s<]*[^\s<.,;:)]/g, '<a href="$&">$&</a>');

const body = [];
let list = false;
let lang = 'sr';
const closeList = () => { if (list) { body.push('</ul>'); list = false; } };
for (const line of source.split('\n')) {
  const heading = /^(#{1,2}) (.+)$/.exec(line);
  if (line.startsWith('- ')) {
    if (!list) { body.push('<ul>'); list = true; }
    body.push(`  <li>${inline(line.slice(2))}</li>`);
    continue;
  }
  closeList();
  if (line === '---') {
    // The Serbian text comes first, the English one after the line.
    body.push('</section>', '<section lang="en">');
    lang = 'en';
  } else if (heading) {
    const level = heading[1].length;
    body.push(`<h${level}>${inline(heading[2])}</h${level}>`);
  } else if (line.trim() !== '') {
    body.push(`<p>${inline(line)}</p>`);
  }
}
closeList();
if (lang !== 'en') throw new Error('PRIVATNOST.md must have the English text after a --- line');

const html = `<!doctype html>
<html lang="sr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>НТранслитерација – приватност / privacy</title>
  <style>
    :root { color-scheme: light dark; }
    body { margin: 0; padding: 32px 16px 56px; font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    section { max-width: 680px; margin: 0 auto; }
    section + section { margin-top: 48px; padding-top: 24px; border-top: 1px solid #8884; }
    h1 { font-size: 26px; line-height: 1.25; margin: 0 0 12px; }
    h2 { font-size: 18px; margin: 28px 0 8px; }
    p, ul { margin: 0 0 12px; }
    ul { padding-left: 22px; }
    a { color: #0c4076; }
    @media (prefers-color-scheme: dark) { a { color: #7fb2ee; } }
  </style>
</head>
<body>
<section lang="sr">
${body.join('\n')}
</section>
</body>
</html>
`;
await writeFile(path.join(root, 'store', 'privatnost.html'), html);
console.log('Written store/privatnost.html');

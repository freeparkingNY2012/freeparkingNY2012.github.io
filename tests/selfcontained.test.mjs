/* Fails if the shipped index.html references anything external. */
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const lower = html.toLowerCase();
let failures = 0;
const check = (name, bad) => {
  const found = lower.includes(bad.toLowerCase());
  console.log(`${found ? 'FAIL' : 'PASS'}  ${name}`);
  if (found) failures++;
};

check('no external <script src=>', '<script src');
check('no external <link>', '<link ');
check('no stylesheet href', 'rel="stylesheet"');
check('no img src', '<img src');
// http:// is banned, except inert XML namespace identifiers inside inline
// data: URIs (SVG requires the literal xmlns URI; nothing is ever fetched).
const httpHits = html.match(/http:\/\/[^\s"'<)]+/gi) || [];
const badHttp = httpHits.filter((u) => !/^http:\/\/www\.w3\.org\//i.test(u));
console.log(`${badHttp.length ? 'FAIL' : 'PASS'}  no http:// references`);
if (badHttp.length) { console.log('      offenders: ' + badHttp.slice(0, 5).join(' | ')); failures++; }
check('no https:// references', 'https://');
check('no protocol-relative urls', 'src="//');
check('no fetch()', 'fetch(');
check('no XMLHttpRequest', 'xmlhttprequest');
check('no WebSocket', 'websocket');
check('no import from URL', 'import(');
check('no @import', '@import');
check('no url() with http', 'url(http');
check('no <iframe>', '<iframe');
check('no object/embed', '<object');
check('no font links', '.woff');

// CSS url() must be data: URIs only
const urlMatches = html.match(/url\((?!["']?data:)[^)]*\)/g);
if (urlMatches) {
  console.log('FAIL  non-data url() references: ' + urlMatches.slice(0, 3).join(' | '));
  failures++;
} else {
  console.log('PASS  all CSS url() are data URIs');
}

process.exit(failures ? 1 : 0);

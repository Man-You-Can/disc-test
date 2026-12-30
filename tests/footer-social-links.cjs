'use strict';
// Run after a full build. Some standalone pages have no footer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { languages, defaultLang } = require('../site.config.json');
const root = path.join(__dirname, '../docs');
const youtube = 'https://www.youtube.com/@Selfmio';
const instagram = 'https://www.instagram.com/selfmio/';
const linkedin = 'https://www.linkedin.com/company/selfmio/';
const seen = new Set();
let total = 0, withInstagram = 0;

for (const file of fs.readdirSync(root, { recursive: true }).filter(x => x.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const folder = file.split(path.sep)[0];
  const lang = languages.includes(folder) ? folder : defaultLang;
  const footers = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').match(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi) || [];
  // A printable journal has its own print controls instead of the site footer.
  if (path.basename(file) !== 'index.html' && !html.includes(youtube)) {
    assert.ok(!html.includes(instagram), file);
    assert.ok(!html.includes(linkedin), file);
    continue;
  }
  const hasInstagram = lang !== 'ru' && footers.length > 0;
  assert.equal(html.split(instagram).length - 1, Number(hasInstagram), file);
  assert.equal(html.split(youtube).length - 1, Number(footers.length > 0), file);
  assert.equal(html.split(linkedin).length - 1, Number(footers.length > 0), file);
  if (!footers.length) continue;

  const expected = [['YouTube', youtube]];
  if (hasInstagram) expected.push(['Instagram', instagram]);
  expected.push(['LinkedIn', linkedin]);
  const links = footers.join('').match(/<a\b[^>]*class="(?:youtube|instagram|linkedin)-link"[^>]*>[\s\S]*?<\/a>/g) || [];
  assert.equal(links.length, expected.length, file);
  assert.ok(footers.some(footer => footer.includes(links.join(''))), file);
  for (const [i, link] of links.entries()) {
    const [name, url] = expected[i];
    assert.ok(link.includes('href="' + url + '"'), file);
    assert.ok(link.includes('aria-label="Selfmio — ' + name + '"'), file);
    assert.match(link, /target="_blank" rel="noopener noreferrer"/, file);
    assert.match(link, /<svg\b[^>]*aria-hidden="true"/, file);
  }
  seen.add(lang);
  total++;
  if (hasInstagram) withInstagram++;
}
assert.deepEqual(seen, new Set(languages));
console.log('Verified', total, 'footers with YouTube and LinkedIn in', seen.size, 'languages,', withInstagram, 'with Instagram.');

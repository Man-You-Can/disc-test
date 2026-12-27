'use strict';
// Run after a full build. Some standalone pages have no footer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { languages, defaultLang } = require('../site.config.json');
const root = path.join(__dirname, '../docs');
const youtube = 'https://www.youtube.com/@Selfmio';
const instagram = 'https://www.instagram.com/selfmio/';
const seen = new Set();
let total = 0, paired = 0;

for (const file of fs.readdirSync(root, { recursive: true }).filter(x => x.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const folder = file.split(path.sep)[0];
  const lang = languages.includes(folder) ? folder : defaultLang;
  const footers = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').match(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi) || [];
  // A printable journal has its own print controls instead of the site footer.
  if (path.basename(file) !== 'index.html' && !html.includes(youtube)) {
    assert.ok(!html.includes(instagram), file);
    continue;
  }
  const hasInstagram = lang !== 'ru' && footers.length > 0;
  assert.equal(html.split(instagram).length - 1, Number(hasInstagram), file);
  assert.equal(html.split(youtube).length - 1, Number(footers.length > 0), file);
  if (!footers.length) continue;

  const links = footers.join('').match(/<a\b[^>]*class="(?:youtube|instagram)-link"[^>]*>[\s\S]*?<\/a>/g) || [];
  assert.equal(links.length, hasInstagram ? 2 : 1, file);
  assert.ok(footers.some(footer => footer.includes(links.join(''))), file);
  for (const [i, link] of links.entries()) {
    assert.ok(link.includes('href="' + (i ? instagram : youtube) + '"'), file);
    assert.ok(link.includes('aria-label="Selfmio — ' + (i ? 'Instagram' : 'YouTube') + '"'), file);
    assert.match(link, /target="_blank" rel="noopener noreferrer"/, file);
    assert.match(link, /<svg\b[^>]*aria-hidden="true"/, file);
  }
  seen.add(lang);
  total++;
  if (hasInstagram) paired++;
}
assert.deepEqual(seen, new Set(languages));
console.log('Verified', total, 'footers in', seen.size, 'languages,', paired, 'with Instagram.');

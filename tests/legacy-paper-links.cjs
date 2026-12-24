// После полной сборки: node tests/legacy-paper-links.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cfg = require('../site.config.json');
const files = require('../src/paper-files.json');
const docs = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../docs');
const site = cfg.siteUrl.replace(/\/+$/, '') + '/';
const read = file => fs.readFileSync(path.join(docs, file), 'utf8');
const sitemap = cfg.languages.map(lang => read('sitemap-' + lang + '.xml')).join('');

// These paper tests have always been sent by email only.
for(const lang of cfg.languages)for(const test of ['temperament','career']){
  const name=test+'-test-'+lang+'.pdf';
  assert.equal(files[name].pages,3);
  assert.ok(!fs.existsSync(path.join(docs,'pdf',name)) && !sitemap.includes('/pdf/'+name));
}
const legacy=Object.keys(files).filter(name=>/^(disc|big-five)-test-/.test(name));
assert.equal(legacy.length,2*cfg.languages.length);
for (const name of legacy) {
  const [, test, lang] = name.match(/^(disc|big-five)-test-([a-z-]+)\.pdf$/);
  const src = 'pdf/' + name + '/';
  const dest = (lang === cfg.defaultLang ? '' : lang + '/') + (test === 'disc' ? 'pdf/' : 'big-five/pdf/');
  assert.deepEqual(fs.readdirSync(path.join(docs, src)), ['index.html'], name);
  const redirect = read(src + 'index.html');
  const refresh = redirect.match(/<meta http-equiv="refresh" content="0; url=([^"]+)">/);
  const fallback = redirect.match(/<a href="([^"]+)">/);
  for (const link of [refresh, fallback]) {
    assert.ok(link, name);
    assert.equal(new URL(link[1], site + src).href, site + dest, name);
  }
  const canonical = '<link rel="canonical" href="' + site + dest + '"';
  assert.ok(redirect.includes(canonical), name);
  assert.ok(!sitemap.includes('/pdf/' + name), name);
  assert.ok(sitemap.includes('<loc>' + site + dest + '</loc>'), name);
  const page = read(dest + 'index.html');
  assert.ok(page.includes(canonical), dest);
  assert.match(page, /<form id="pmForm"/);
  assert.match(page, /<input [^>]*id="pmEm"[^>]*required/);
  assert.match(page, /<select [^>]*id="pmRole"[^>]*required/);
  assert.doesNotMatch(page.match(/<input [^>]*id="pmNl"[^>]*>/)[0], /required|checked/);
  assert.doesNotMatch(page, /href="[^"]*\/(disc|big-five|temperament)-test-[a-z-]+\.pdf"/);
}
console.log('Verified legacy paper links and email forms:', legacy.length);

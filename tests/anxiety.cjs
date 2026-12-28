'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const site = require('../site.config.json');
const anxiety = require('../src/anxiety');
const file = p => path.join(__dirname, '../docs', p);
const read = p => fs.readFileSync(file(p), 'utf8');
const prefix = lang => lang === site.defaultLang ? '' : lang + '/';
const url = lang => site.siteUrl + '/' + prefix(lang) + 'anxiety/';
let total = 0;
for (const l of site.languages) {
  const d = anxiety.read(l);
  assert.equal(d.q.length, 8);
  assert.equal(d.answers.length, 4);
  assert.equal(d.scenes.length, 6);
  assert.equal(d.contents.length, 7);
  const p = anxiety.product(l);
  assert.equal(p.currency, d.currency);
  assert.equal(p.regular, d.amount);
  assert(p.returns.includes('AW-'));
  const root = prefix(l);
  const map = read('sitemap-' + l + '.xml');
  const cover = fs.readFileSync(file(root + 'anxiety/cover.png'));
  assert.equal(cover.readUInt32BE(16), 1200);
  assert.equal(cover.readUInt32BE(20), 630);
  for (const slug of ['', 'gad-7/', 'overthinking/', 'sleep/']) {
    const canonical = url(l) + slug;
    const html = read(root + 'anxiety/' + slug + 'index.html');
    const head = html.split('</head>')[0];
    const has = snippet => assert(head.includes(snippet), canonical + ' missing ' + snippet);
    has('rel="canonical" href="' + canonical + '"');
    has('property="og:url" content="' + canonical + '"');
    has('property="og:image" content="' + url(l) + 'cover.png"');
    has('name="robots" content="index, follow');
    has('hreflang="x-default" href="' + url(site.defaultLang) + slug + '"');
    for (const lang of site.languages) {
      for (const hreflang of [].concat(site.hreflang[lang] || lang)) {
        has('hreflang="' + hreflang + '" href="' + url(lang) + slug + '"');
      }
    }
    assert.match(head, /<title>[^<]+<\/title>/);
    assert.match(head, /name="description" content="[^"]+"/);
    assert(!head.includes('>undefined<'));
    assert.equal(map.split('<loc>' + canonical + '</loc>').length, 2, canonical);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m => JSON.parse(m[1]));
    const entry = ld.find(item => item['@type'] === (slug ? 'Article' : 'WebApplication'));
    assert(entry && entry.url === canonical, canonical);
    assert.equal(entry.isAccessibleForFree, true);
    assert(ld.some(item => item['@type'] === 'BreadcrumbList'));
    if (slug) assert(entry.citation.length >= 2);
    else assert.equal(entry.offers.price, 0);
    assert(!/window\.DISC_ANALYTICS\s*=|webvisor\s*:\s*true|mc\.yandex\.[a-z]+\/metrika\/tag\.js/.test(html), canonical);
    assert.equal(/src="\/result-email-/.test(html),!slug,canonical);
    if(!slug)assert(html.includes("window.resultEmailStep?.('anxiety',null,show,"));
    total++;
  }
}
console.log(total + ' anxiety pages OK, including structured data, privacy, language links, sitemaps and covers');

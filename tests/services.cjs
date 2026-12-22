'use strict';
// Run after build.js. Check the visible price list against the detailed cards and actual destinations.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const cfg = require('../site.config.json');
const disc = require('../src/report-editions.json'), bf = require('../src/bf-editions.json');
const escape = s => s.replaceAll('&','&amp;').replaceAll("'",'&#39;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for (const lang of cfg.languages) {
  const c = require('../src/locales/' + lang + '.json').content;
  const dir = path.join(__dirname, '../docs', lang === cfg.defaultLang ? '' : lang, 'services');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const list = html.match(/<nav class="report-list"[^>]*>(.*?)<\/nav>/)[1];
  const reports = [
    ['disc-standard', disc[lang].standardName, '../extended-report/?edition=standard#buy', 8],
    ['disc-premium', disc[lang].premiumName, '../extended-report/?edition=premium#buy', 13],
    ['big-five-standard', bf[lang].standardName, '../big-five/?edition=standard#last', 8],
    ['big-five-premium', bf[lang].premiumName, '../big-five/?edition=premium#last', 13],
    ['career', c.careerTest.report.name, '../career-test/report/', 0],
    ['disc-pair', c.pair.services.name, '../pair/', 0],
    ['big-five-duo', c.bigfive.duo.h1, '../big-five/duo/', 0]
  ];
  assert.equal((list.match(/<a /g) || []).length, reports.length, lang);
  const price = s => s.match(/<bdi>([^<]+)<\/bdi>/)[1];
  for (const [id, name, link, count] of reports) {
    const row = list.split('href="#report-' + id + '"')[1].split('</a>')[0];
    const parts = html.split('id="report-' + id + '"');
    assert.equal(parts.length, 2, lang + ' ' + id);
    const card = parts[1].split('</section>')[0];
    assert.ok(row.includes(escape(name)) && card.includes(escape(name)), lang + ' ' + name);
    assert.ok(card.includes('href="' + link + '"'), lang + ' ' + link);
    assert.equal((card.match(/<li>/g) || []).length, count, lang + ' ' + id);
    assert.equal(price(row), price(card), lang + ' ' + id);
    assert.match(price(row), /\p{N}/u);
    assert.doesNotMatch(row + card, /\{\w+\}|undefined/);
  }
  const extras = html.split('id="extras"')[1];
  for (const sub of ['gift','business','kit','big-five/report-pack','big-five/facilitator-kit','big-five/career-kit'])
    assert.ok(extras.includes('href="../' + sub + '/"'), lang + ' ' + sub);
  const content = html.slice(html.indexOf('<nav class="report-list"'), html.indexOf('</main>'));
  assert.ok(content.includes('href="../career-test/"') && content.includes('href="../offer/"') && content.includes('href="../refund/"'), lang);
  for (const [, href] of content.matchAll(/href="(\.\.\/[^"?#]+)/g))
    assert.ok(fs.existsSync(path.resolve(dir, href, href.endsWith('/') ? 'index.html' : '')), lang + ' ' + href);
}
console.log('Services OK: 7 reports, contents, prices, links and extras in ' + cfg.languages.length + ' languages');

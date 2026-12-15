#!/usr/bin/env node
// Run after build.js. Compare structure, reference links and scores to the approved Russian texts.
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const cfg = require('../site.config.json'), { slugs, related } = require('../src/bigfive-practice');
const reference = require('../src/locales/ru.json').content.bigfivePractice.articles;
const read = f => fs.readFileSync(path.resolve(__dirname, '../docs', f), 'utf8');
const prefix = lang => lang === cfg.defaultLang ? '' : lang + '/';
const shape = a => a.blocks.map(s => [
  s.match(/^(## |### |> |1\. |- |\| )/)?.[0] || 'p',
  (s.match(/\*\*/g) || []).length,
  s.split('\n').map(line => line.split('|').length),
  Array.from(s.matchAll(/\]\(([^)]+)\)/g), m => m[1]),
  s.startsWith('|') ? s.match(/(?<=\| )\d+(?:–\d+)?(?= \|)/g) : null
]);
const unique = [new Set(),new Set(),new Set()];
let articles = 0, downloads = 0;
for (const lang of cfg.languages) {
  const root = prefix(lang) + 'big-five/', sm = read('sitemap-'+lang+'.xml');
  const g = require('../src/locales/'+lang+'.json').content.bigfivePractice;
  assert.equal(g.articles.length,slugs.length);
  const main = read(root+'index.html');
  for (const [parent, ids] of Object.entries(related)) {
    const body = read(root+parent+'/index.html');
    for (const i of ids) assert(body.includes('href="../'+slugs[i]+'/"'),root+parent);
  }
  for (const [i,slug] of slugs.entries()) {
    const file = root+slug+'/', html = read(file+'index.html'), url = cfg.siteUrl+'/'+file;
    const a = g.articles[i];
    assert.deepEqual(shape(a),shape(reference[i]),url);
    [a.title,a.h1,a.description].forEach((value,i) => {
      assert(value && !unique[i].has(value),url+' duplicate '+value);
      unique[i].add(value);
    });
    assert(main.includes('href="'+slug+'/"'),url);
    assert(html.includes('rel="canonical" href="'+url+'"') && sm.includes('<loc>'+url+'</loc>'),url);
    assert(html.includes('name="robots" content="index, follow') && html.includes('webvisor:false') && !html.includes('webvisor:true'),url);
    const alt = new Set(Array.from(html.matchAll(/<link rel="alternate" hreflang="[^"]+" href="([^"]+)"/g),m => m[1]));
    for (const l of cfg.languages) assert(alt.has(cfg.siteUrl+'/'+prefix(l)+'big-five/'+slug+'/'),url);
    const body = html.split('<main class="content">')[1].split('</main>')[0];
    assert(!/undefined|NaN|\*\*|\]\(|<form\b/.test(body),url);
    assert.equal((body.match(/<h1>/g)||[]).length,1);
    assert.equal((body.match(/<textarea /g)||[]).length,i===1?14:8);
    assert.equal((body.match(/class="bfp-links/g)||[]).length,1);
    for (const m of body.matchAll(/href="#([^"]+)"/g)) assert(body.includes('id="'+m[1]+'"'),url+'#'+m[1]);
    for (const other of slugs) if (other !== slug) assert(body.includes('href="../'+other+'/"'),url);
    const files = Array.from(body.matchAll(/href="([^"]+)" download="/g),x=>x[1]);
    assert.deepEqual(files,i===5?['nina.html','timur.html','worksheet.html']:['worksheet.html']);
    for (const filename of files) {
      const blank = read(file + filename);
      assert(!sm.includes(url+filename) && blank.includes('noindex,nofollow') && blank.includes("default-src 'none'"),file+filename);
      assert(!/localStorage|<form\b|metrika|<script src|fetch\(|XMLHttpRequest/.test(blank),file+filename);
      assert.equal((blank.match(/<textarea [^>]+><\/textarea>/g)||[]).length,filename==='worksheet.html'?(i===1?14:8):0);
      downloads++;
    }
    articles++;
  }
}
console.log({articles,downloads,languages:cfg.languages.length});

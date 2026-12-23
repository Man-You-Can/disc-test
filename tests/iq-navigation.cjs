'use strict';
// Run after build.js. Include nested pages and check the home card outside the shared menus.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const cfg = require('../site.config.json');
const root = path.resolve(__dirname, '../docs');
const site = new URL(cfg.siteUrl);
const prefix = lang => lang === cfg.defaultLang ? '' : lang + '/';
const target = lang => new URL(prefix(lang)+'iq-pilot/',site).href;
const names = Object.fromEntries(cfg.languages.map(lang=>[lang,require('../src/locales/'+lang+'.json').content.tests.iq.name]));
const read = file => fs.readFileSync(path.join(root,file),'utf8');
let menus = 0;
for (const file of fs.readdirSync(root,{recursive:true}).filter(p=>path.basename(p)==='index.html')) {
  const html = read(file);
  const menu = html.match(/<nav class="sitenav\b[^>]*>(.*?)<\/nav>/s);
  if (!menu) continue;
  const lang = file.includes('/') && cfg.languages.includes(file.split('/')[0]) ? file.split('/')[0] : cfg.defaultLang;
  const foot = html.match(/<nav class="materials"[^>]*>(.*?)<\/nav>/s);
  assert(foot,file);
  for (const section of [menu[1].replace(/<details\b.*?<\/details>/gs,''),foot[1]]) {
    const links = [...section.matchAll(/<a href="([^"]*iq-pilot\/)"[^>]*>([^<]+)<\/a>/g)];
    assert.equal(links.length,1,file);
    assert.equal(new URL(links[0][1],new URL(file,site)).href,target(lang),file);
    assert.equal(links[0][2],names[lang],file);
  }
  menus++;
}
for (const lang of cfg.languages) {
  const home = prefix(lang), catalog = home+'tests/';
  const iq = read(home+'iq-pilot/index.html');
  assert.match(iq,/data-go="begin"/);
  const tag = iq.match(/<html lang="([^"]+)"/)[1].toLowerCase();
  assert(tag===lang || tag.startsWith(lang+'-'),lang);
  for (const [file,goal,count] of [[home,'home-iq',1],[catalog,'tests-iq',2]]) {
    const page = read(file+'index.html');
    const main = page.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
    const links = [...main.matchAll(/<a [^>]*href="([^"]+)" data-goal="([^"]+)"[^>]*>(.*?)<\/a>/gs)].filter(m=>m[2]===goal);
    assert.equal(links.length,count,file+goal);
    for (const [,href] of links) assert.equal(new URL(href,new URL(file,site)).href,target(lang));
    assert(!main.includes('iq-pilot/pdf/'));
    if (file===home) assert(links[0][3].includes(names[lang]) && links[0][3].includes('24'),lang);
    else {
      const ld = [...page.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].flatMap(m=>JSON.parse(m[1]));
      const items = ld.find(o=>o['@type']==='ItemList').itemListElement;
      assert.equal(items.filter(o=>o.name===names[lang] && o.url===target(lang)).length,1,lang);
    }
  }
}
console.log(menus,'shared menus and footers,',cfg.languages.length,'home pages and directories OK');

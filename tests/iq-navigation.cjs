'use strict';
// Run after build.js. Include nested pages and check the home card outside the shared menus.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const cfg = require('../site.config.json');
const root = path.resolve(__dirname, '../docs');
const site = new URL(cfg.siteUrl);
const prefix = lang => lang === cfg.defaultLang ? '' : lang + '/';
const target = lang => new URL(prefix(lang)+'iq-pilot/',site).href;
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const guide = require('../src/iq-pilot/guide');
const slugs = ['what','patterns','spatial','numbers','verbal','results','practice','report','faq'];
assert.deepEqual(guide.slugs, slugs);
const locales = Object.fromEntries(cfg.languages.map(lang=>{
  const locale = require('../src/locales/'+lang+'.json');
  return [lang,require('../src/typo')(require('../src/bigfive-guide')(locale))];
}));
const structured = page => [...page.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].flatMap(m=>JSON.parse(m[1]));
let menus = 0;
for (const file of fs.readdirSync(root,{recursive:true}).filter(p=>path.basename(p)==='index.html')) {
  const html = read(file);
  const menu = html.match(/<nav class="sitenav\b[^>]*>(.*?)<\/nav>/s);
  if (!menu) continue;
  const lang = file.includes('/') && cfg.languages.includes(file.split('/')[0]) ? file.split('/')[0] : cfg.defaultLang;
  const dropdowns = [...menu[1].matchAll(/<details class="navmenu iq-menu"><summary(.*?)><span class="nav-mark"><svg class="nav-icon nav-i-iq".*?<\/svg><\/span>([^<]+)<svg.*?<\/summary><div class="navdrop">(.*?)<\/div><\/details>/gs)];
  assert.equal(dropdowns.length,1,file);
  const [,active,label,body] = dropdowns[0];
  const L = locales[lang];
  assert.equal(label,L.content.tests.iq.name,file);
  const start = L.content.bigfive.nav.find(x=>x.slug==='').label;
  const links = [...body.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
  const base = new URL(file,site);
  assert.equal(links.length,slugs.length+1,file);
  assert.equal(links[0][3],start,file);
  assert.equal(new Set(links.map(m=>m[3])).size,links.length,file);
  assert.equal(active.includes('cur'),file.startsWith(prefix(lang)+'iq-pilot/'),file);
  for (const [i,[,href,attrs]] of links.entries()) {
    const url = target(lang)+(i ? slugs[i-1]+'/' : '');
    assert.equal(new URL(href,base).href,url,file);
    assert.equal(attrs.includes('aria-current="page"'),base.href===url+'index.html',file);
  }
  if(!html.includes('class="wrap account-site"')){
    const foot = html.match(/<nav class="materials"[^>]*>(.*?)<\/nav>/s);
    assert(foot,file);
    const direct = [...foot[1].matchAll(/<a href="([^"]*iq-pilot\/)"[^>]*>([^<]+)<\/a>/g)];
    assert.equal(direct.length,1,file);
    assert.equal(new URL(direct[0][1],base).href,target(lang),file);
    assert.equal(direct[0][2],locales[lang].content.tests.iq.name,file);
  }
  menus++;
}
for (const lang of cfg.languages) {
  const home = prefix(lang), catalog = home+'tests/';
  const iq = read(home+'iq-pilot/index.html');
  assert.match(iq,/data-go="begin"/);
  const welcome = iq.match(/<div class="welcome"><nav class="iq-directory".*?<\/nav>/s);
  assert(welcome,lang);
  assert.deepEqual([...welcome[0].matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]),['../',...slugs.map(s=>s+'/')]);
  const sitemap = read('sitemap-'+lang+'.xml');
  for(const slug of slugs) {
    const url = target(lang)+slug+'/', article = read(home+'iq-pilot/'+slug+'/index.html');
    assert(sitemap.includes('<loc>'+url+'</loc>'),url);
    assert(article.includes('<link rel="canonical" href="'+url+'">'),url);
    for(const to of cfg.languages) assert(article.includes('href="'+target(to)+slug+'/"'),url+' '+to);
    assert.match(article,/href="\.\.\/" data-goal="iq-article-start"/);
    assert.equal((article.match(/<a href="\.\.\/[a-z]+\/">/g)||[]).filter(a=>slugs.includes(a.split('/')[1])).length,8,url);
    assert(!article.match(/<article class="iq-guide">.*?undefined.*?<\/article>/s),url);
    const ld = structured(article);
    if(slug==='faq') assert.equal(ld.find(it=>it['@type']==='FAQPage').mainEntity.length,8);
    else if(slug==='report') assert(article.includes('href="../example.pdf"'),url);
    else {
      assert(ld.some(it=>it['@type']==='Article'),url);
      if(slug==='results') assert(article.includes('id="iq-count"'),url);
      else if(slug!=='what') assert.match(article,/<section class="iq-task" id="example">.*?<details><summary>/s);
    }
  }
  const tag = iq.match(/<html lang="([^"]+)"/)[1].toLowerCase();
  assert(tag===lang || tag.startsWith(lang+'-'),lang);
  for (const [file,goal,count] of [[home,'home-iq',1],[catalog,'tests-iq',2]]) {
    const page = read(file+'index.html');
    const main = page.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
    const links = [...main.matchAll(/<a [^>]*href="([^"]+)" data-goal="([^"]+)"[^>]*>(.*?)<\/a>/gs)].filter(m=>m[2]===goal);
    assert.equal(links.length,count,file+goal);
    for (const [,href] of links) assert.equal(new URL(href,new URL(file,site)).href,target(lang));
    assert(!main.includes('iq-pilot/pdf/'));
    if (file===home) assert(links[0][3].includes(locales[lang].content.tests.iq.name) && links[0][3].includes('24'),lang);
    else {
      assert(main.includes('href="../iq-pilot/what/"'),file);
      const ld = structured(page);
      const items = ld.find(o=>o['@type']==='ItemList').itemListElement;
      assert.equal(items.filter(o=>o.name===locales[lang].content.tests.iq.name && o.url===target(lang)).length,1,lang);
    }
  }
}
console.log(menus,'shared menus and footers,',cfg.languages.length,'home pages and directories,',cfg.languages.length*slugs.length,'IQ pages OK');

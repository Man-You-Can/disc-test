#!/usr/bin/env node
// Run after build.js. Inspect the static response only, independently of client scripts.
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const cfg = require('../site.config.json'), dates = require('../src/lastmod.json');
const read = f => fs.readFileSync(path.join(root, 'docs', f), 'utf8');
const langs = cfg.languages;
const prefix = lang => lang === cfg.defaultLang ? '' : lang + '/';
const tags = lang => [].concat(cfg.hreflang[lang] || lang);
const text = s => s.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g,' ').trim();
const shape = a => [a.slug, a.sections.map(s => ['p','ul','ol','after'].map(k => s[k]?.length || 0)), a.faq.length, a.sources.length, a.related];
const reference = require('../src/locales/ru.json').content.bigfive.articles.map(shape);
const index = read('sitemap.xml');
let pages = 0, articles = 0, faq = 0, refs = 0, alternates = 0, sections = 0;
const unique = [new Set(), new Set(), new Set()];
for (const lang of langs) {
  const L = require('../src/typo')(require('../src/bigfive-guide')(JSON.parse(fs.readFileSync(path.join(root, 'src/locales', lang+'.json')))));
  const B = L.content.bigfive;
  assert.deepEqual(B.articles.map(shape), reference, lang);
  const sm = read('sitemap-'+lang+'.xml');
  assert(index.includes(cfg.siteUrl+'/sitemap-'+lang+'.xml'));
  const testPage = read(prefix(lang)+'big-five/index.html');
  const landing = testPage.split('<main')[1].split('</main>')[0];
  if (cfg.bfBuy && cfg.payEndpoint && L.content.product?.pay && B.report?.block) {
    const here = prefix(lang)+'extended-report/', thanks = read(here+'thanks/index.html');
    const url = cfg.siteUrl+'/'+here+'thanks/';
    assert(!sm.includes('<loc>'+url+'</loc>') && thanks.includes('name="robots" content="noindex'),url);
    const card = thanks.match(/<aside id="afterDisc" [^>]*hidden>[\s\S]*?<\/aside>/)?.[0];
    assert(card && thanks.indexOf(card) > thanks.indexOf('id="payStatus"'),url);
    const portrait=thanks.match(/<aside id="(?:afterDiscPortrait|afterDisc)" class="pfPromo pfThanks[^>]*hidden>[\s\S]*?<\/aside>/)?.[0];
    assert(portrait&&portrait.includes('href="../../full-portrait/"')&&portrait.includes('href="../../full-portrait/#sample"'),url);
    assert(thanks.includes('showPortraitReceipt(s,rec)')&&!thanks.includes('__ON_PAY_STATUS__'),url);
    if(lang!=='ru')assert(!/₽|RUB|Зачтём/.test(portrait),url);
    if(lang==='ru'){
      for (const p of ['index.html','failed/index.html']) assert(!read(here+p).includes('id="afterDisc"'),here+p);
    }else{
      assert.equal(new URL(card.match(/href="([^"]+)"/)[1],url).href,cfg.siteUrl+'/'+prefix(lang)+'big-five/?src=disc-thanks');
      assert(thanks.includes('c.onStatus(s)') && !thanks.includes('__ON_PAY_STATUS__'),url);
      for (const p of ['index.html','failed/index.html']) assert(!read(here+p).includes('id="afterDisc"'),here+p);
      const config = JSON.parse(thanks.match(/onStatus: afterDiscStatus\((\{[^\n]+\})\)\}\);/)[1]);
      assert.equal(config.start,L.content.product.pay.thanks.bigFive.start,url);
      const display = s => text(s.replace(/[\u2061-\u2063]/g,''));
      const [,special,regular] = testPage.match(/"priceText":"([^"]+)","regularText":"([^"]+)"/);
      assert(display(config.standard).includes(display(special)),url);
      assert(display(config.standard).includes(display(regular)),url);
      assert(display(config.regular).includes(display(regular)),url);
    }
  }
  for (const slug of ['', 'pdf', ...B.articles.map(a => a.slug)]) {
    const sub = 'big-five/' + (slug ? slug+'/' : '');
    const file = prefix(lang)+sub, url = cfg.siteUrl+'/'+file;
    const html = read(file+'index.html');
    const body = html.split('<main class="content">')[1].split('</main>')[0];
    const a = B.articles.find(x => x.slug === slug);
    const date = dates[lang+':'+sub].d;
    assert(html.includes('<html lang="'+tags(lang)[0]+'" dir="'+L.dir+'">'),url);
    assert(html.includes('<meta name="robots" content="index, follow'),url);
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]),[url],url);
    const entry = sm.split('<url>').filter(x=>x.startsWith('<loc>'+url+'</loc>'));
    assert.equal(entry.length,1,url);
    assert(entry[0].includes('<lastmod>'+date+'</lastmod>'),url);
    const expected = Object.fromEntries(langs.flatMap(l=>tags(l).map(t=>[t,cfg.siteUrl+'/'+prefix(l)+sub])));
    expected['x-default'] = cfg.siteUrl+'/'+sub;
    for (const source of [html,entry[0].split('</url>')[0]]) {
      const pairs = [...source.matchAll(/rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m=>m.slice(1));
      assert.equal(pairs.length,Object.keys(expected).length,url);
      assert.deepEqual(Object.fromEntries(pairs),expected,url);
      alternates+=pairs.length;
    }
    const switcher = html.split('id="langMenu"')[1].split('</ul>')[0];
    const options = [...switcher.matchAll(/<a [^>]*href="([^"]+)"[^>]*data-lang="([^"]+)"/g)];
    assert.equal(options.length,langs.length,url);
    for(const [,href,l] of options)assert.equal(new URL(href,url).href,expected[tags(l)[0]],url);
    const meta = [html.match(/<title>(.+?)<\/title>/)[1],html.match(/name="description" content="([^"]+)"/)[1],body.match(/<h1>(.*?)<\/h1>/)[1]].map(text);
    assert.equal((body.match(/<h1>/g)||[]).length,1,url);
    meta.forEach((v,i)=>{assert(v && !unique[i].has(lang+v),url+' duplicate or empty '+v);unique[i].add(lang+v)});
    assert(!/\*\*|\{name\}|undefined|\ufffd/.test(body),url);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    const entity = type => ld.filter(x=>x['@type']===type);
    assert.equal(ld.length,new Set(ld.map(x=>x['@type'])).size,url);
    assert.equal(ld[0]['@type'],a?'Article':slug?'WebPage':'WebApplication',url);
    assert.equal(ld[0].url,url);
    assert.equal(text(ld[0].name),meta[0],url);
    assert.equal(text(ld[0].description),meta[1],url);
    const trail = entity('BreadcrumbList')[0].itemListElement;
    assert.deepEqual(trail.map(x=>x.item),[cfg.siteUrl+'/'+prefix(lang),...(slug?[cfg.siteUrl+'/'+prefix(lang)+'big-five/']:[]),url],url);
    assert.equal(text(trail.at(-1).name),meta[2],url);
    if(slug)assert(landing.includes('href="'+slug+'/"'),url);
    if(a){
      assert.equal(ld[0].dateModified,date,url);
      assert.equal(ld[0].author['@id'],entity('Organization')[0]['@id'],url);
      assert.equal(text(a.h1),meta[2],url);
      for(const s of a.sections) {
        assert(text(body).includes(text(s.h)),url+' '+s.h);
        for(const v of [...s.p||[],...s.ul||[],...s.ol||[],...s.after||[]])assert(text(body).includes(text(v)),url+' '+v.slice(0,30));
      }
      sections+=a.sections.length;
      assert(body.includes('href="../" data-goal="bf-article-end"'),url);
      assert.equal((body.match(/data-goal="bf-article"/g)||[]).length,a.sections.length>3?1:0,url);
      for(const related of a.related)assert(body.includes('href="../'+related+'/"'),url);
      const bib=body.split('class="bf-src">')[1].split('</ul>')[0];
      assert(bib.includes('href="https://'),url);
      assert.equal((bib.match(/<li /g)||[]).length,a.sources.length,url);
      for(const ref of a.sources) assert(text(bib).includes(text(ref)),url);
      refs+=a.sources.length; articles++;
    } else if(slug){
      assert(!entity('DigitalDocument').length && body.includes('id="pmForm"') && !body.includes('/pdf/big-five-test-'),url);
      assert(body.includes('href="../#paper"') && body.includes('data-goal="bf-paper-online"'),url);
    } else assert(body.includes('id="bfStartBox"') && body.includes('id="bfAbout"'),url);
    if(slug!=='pdf'){
      const questions = entity('FAQPage')[0].mainEntity;
      assert.deepEqual(questions.map(q=>[q.name,q.acceptedAnswer.text]),(a||B).faq.map(it=>[it.q,it.a]),url);
      for(const q of questions)assert(text(body).includes(text(q.name)) && text(body).includes(text(q.acceptedAnswer.text)),url);
      faq+=questions.length;
    }
    pages++;
  }
}
console.log({languages:langs.length,pages,articles,sections,faq,refs,alternates});

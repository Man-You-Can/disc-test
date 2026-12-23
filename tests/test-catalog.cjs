'use strict';
// Run after build.js. Check the content separately from the global navigation.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const config = require('../site.config.json');
const docs = path.join(__dirname, '../docs');
const paths = ['', 'temperament/', 'big-five/', 'career-test/', 'attachment/'];
const sheets = paths.map(p => p + 'pdf/');
const work = ['temperament/work/', 'big-five/work/', 'big-five/job-choice/'];
const reports = ['offer/', 'refund/', 'how-reports-are-made/'];
const common = ['tests/', 'about/', 'services/', 'faq/', 'big-five/mbti/'];
const pages = [...common, ...sheets, 'consent/', 'privacy/', ...reports, ...work];
const prefix = lang => lang === config.defaultLang ? '' : lang + '/';
const base = new URL(config.siteUrl);
for (const lang of config.languages) {
  const local = require('../src/locales/' + lang + '.json').content;
  const root = new URL(prefix(lang), base);
  const sitemap = fs.readFileSync(path.join(docs,'sitemap-'+lang+'.xml'),'utf8');
  for (const page of pages) {
    const url = new URL(page, root);
    const html = fs.readFileSync(path.join(docs, prefix(lang), page, 'index.html'), 'utf8');
    const body = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    assert.ok(body && !/undefined|\{\{[a-zA-Z]+\}\}/.test(body), url.href);
    const links = html => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m => new URL(m[1], url).href);
    function expect(block, targets) {
      assert.ok(block, url.href);
      const actual = links(block);
      for (const dest of targets) assert.ok(actual.includes(new URL(dest, root).href), url.href+' → '+dest);
    }
    if (common.includes(page)) {
      expect(body, paths);
      if (page === 'about/') expect(body,['career-test/what/','attachment/what/','attachment/results/']);
      if (page === 'faq/') assert.match(body, /href="\.\.\/career-test\/"[^>]*>[^<]+<\/a><p>[^<]+<\/p>/);
      if (page === 'big-five/mbti/') {
        expect(body.match(/<section class="test-links available-tests">[\s\S]*?<\/section>/)?.[0],paths);
        const schema = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
          .flatMap(m => JSON.parse(m[1])).find(x => x['@type']==='FAQPage');
        const answer = local.bigfive.articles.find(x=>x.slug==='mbti').faq[1].a;
        assert.ok(schema.mainEntity.some(x=>x.acceptedAnswer.text.replace(/\s+/g,' ') === answer.replace(/\s+/g,' ')), url.href);
        if (lang==='ru') assert.match(answer,/профориентаци/);
      }
    }
    if (sheets.includes(page) || ['consent/','privacy/'].includes(page)) {
      const block = body.match(/<section class="test-links test-sheets">[\s\S]*?<\/section>/)?.[0];
      const other = sheets.filter(p => p !== page);
      expect(block, other);
      assert.equal(links(block).length,other.length,url.href);
      assert.ok(!links(block).some(href=>href.endsWith('.pdf')),url.href);
    }
    if (work.includes(page)) {
      const card = body.match(/<aside class="card career-interest">[\s\S]*?<\/aside>/)?.[0];
      expect(card, ['career-test/']);
      assert.match(card,/data-goal="career-article-start"/);
    }
    if (reports.includes(page)) {
      expect(body.match(/<p class="seealso career-guide">[\s\S]*?<\/p>/)?.[0],['career-test/','career-test/report/']);
    }
    if (reports.includes(page) || ['privacy/', 'consent/'].includes(page)) {
      const {ui,names} = require('../src/attachment/lang/'+lang+'.json');
      const section = body.split('<h2 id="attachment">')[1]?.split('<h2')[0];
      const plain = s => s.replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/gu,' ').trim();
      assert.ok(section && plain(section).includes(plain(names[1])),url.href);
      if (reports.includes(page)) {
        expect(body,['attachment/','attachment/report/','attachment/results/']);
        assert.ok(plain(section).includes(plain(ui.book)),url.href);
      }
      const copy = {
        'consent/':[ui.consent, local.attachment.retention],
        'privacy/':[ui.private, ui.policy, local.attachment.retention],
        'offer/':[ui.terms, local.attachment.order],
        'refund/':local.refund.careerReport.p,
        'how-reports-are-made/':[local.attachment.method, ui.pilot]
      };
      for (const text of copy[page]) assert.ok(plain(section).includes(plain(text)),url.href+' '+text.slice(0,20));
    }
    if (page === 'consent/') {
      assert.match(html, /name="robots" content="noindex/);
      assert.ok(!sitemap.includes('<loc>'+url.href+'</loc>'));
    } else {
      assert.ok(html.includes('rel="canonical" href="'+url.href+'"'), url.href);
      assert.ok(sitemap.includes('<loc>'+url.href+'</loc>'), url.href);
      const variants = [...html.matchAll(/<link rel="alternate" hreflang="[^"]+" href="([^"]+)"/g)].map(m=>m[1]);
      for (const l of config.languages) assert.ok(variants.includes(new URL(prefix(l)+page,base).href),url.href+' '+l);
    }
  }
}
console.log('Catalog links, PDF forms, documents, career recommendations, localized SEO OK on',pages.length*config.languages.length,'pages');

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { languages, defaultLang, siteUrl } = require('../site.config.json');
const docs = path.join(__dirname, '../docs');
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const png = fs.readFileSync(path.join(docs,'img/selfmio-card-v1.png'));
assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
assert.equal(png.readUInt32BE(16), 1200);
assert.equal(png.readUInt32BE(20), 630);

for (const lang of languages) {
  const sub = lang === defaultLang ? '' : lang + '/';
  const page = fs.readFileSync(path.join(docs,sub,'index.html'),'utf8');
  const head = page.slice(0,page.indexOf('</head>'));
  const { homeShare, title, description } = require('../src/typo')(require('../src/locales/'+lang+'.json'));
  function meta(name, value) {
    const attr = name.startsWith('og:') ? 'property' : 'name';
    const tag = '<meta '+attr+'="'+name+'" content="';
    assert.equal(head.split(tag).length, 2, lang+' '+name);
    assert.ok(head.slice(0,4096).includes(tag+escape(value)+'">'), lang+' '+name+' must be early in the head');
  }
  assert.ok(head.includes('<title>'+escape(title)+'</title>'));
  assert.ok(head.includes('<link rel="canonical" href="'+siteUrl+'/'+sub+'">'));
  meta('description', description);
  meta('og:type','website');
  meta('og:site_name','Selfmio');
  meta('og:url',siteUrl+'/'+sub);
  meta('og:image:width','1200');
  meta('og:image:height','630');
  meta('og:image:type','image/png');
  meta('twitter:card','summary_large_image');
  assert.match(homeShare.title,/Selfmio/);
  assert.ok(homeShare.description && homeShare.description !== description);
  for (const prefix of ['og:', 'twitter:']) {
    meta(prefix+'title',homeShare.title);
    meta(prefix+'description',homeShare.description);
    meta(prefix+'image',siteUrl+'/img/selfmio-card-v1.png');
    meta(prefix+'image:alt','Selfmio');
  }
}
console.log(languages.length+' localized home previews, SEO titles, descriptions, URLs and PNG verified.');

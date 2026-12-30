'use strict';
const fs = require('node:fs'), path = require('node:path');
const model = require('./model');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').trim();
const literal = data => JSON.stringify(data).replace(/</g, '\\u003c');

const samples = [1,4,13].map(n=>'report-'+n+'.webp');
const asset = (lang,f) => lang==='ru'?f:'samples/'+lang+'/'+f;
function copySamples(dir,lang) {
  for (const f of samples) fs.copyFileSync(path.join(__dirname,asset(lang,f)),path.join(dir,f));
}
function page(L, esc, payment=null) {
  const t = L.content.careerTest, guide = require('./guide')(L);
  const video = require('../test-video/career-test')(L.lang);
  const {keys, order, pairKey} = model();
  for (const [i, k] of keys.entries()) {
    if (t.groups[k].items.length !== 5) throw Error('Career questions ' + k);
    for (const other of keys.slice(i+1)) {
      if (t.pairs[pairKey(k,other)]?.length !== 5) throw Error('Missing career pair ' + k + other);
    }
  }
  if (new Set(order).size !== 30 || order.some(k=>!t.groups[k[0]]?.items[k[1]])) throw Error('Career order');
  const icon = require('./icons');
  const facts = t.facts.map((f,i)=>`<li>${icon(['list','clock','check'][i])}${esc(f)}</li>`).join('');
  const groups = keys.map(k => {
    const g = t.groups[k];
    return `<li data-dir="${k}"><span class="ct-icon">${icon(k)}</span>
      <div><h3><a href="${guide.groupPath(k)}">${esc(g.name)}</a></h3><p>${esc(g.brief)}</p></div></li>`;
  }).join('');
  const content = `<div id="career">
    <div id="ct-home">
      <section class="ct-hero">
        <div class="ct-copy">
          <div class="ct-kicker">${icon('compass')}${esc(t.name)}</div>
          <h1>${esc(t.headline)}</h1>
          <p class="ct-lead">${esc(t.lead)}</p>
          <ul class="ct-facts">${facts}</ul>
          <div id="ct-actions" class="ct-actions">
            <button type="button" class="ct-primary" id="ct-start" disabled>${esc(t.start)}${icon('arrow')}</button>
            <a href="#example" id="ct-demo">${esc(t.example)}</a>
          </div>
          <noscript>${esc(t.noscript)}</noscript>
          <div class="ct-sub" id="ct-status">${esc(t.caption)}</div>
        </div>
        ${read('landscape.svg')}
      </section>
      ${require('../test-guide').preview(L,'career',esc)}
      ${video.html}
      <section class="ct-section"><h2>${esc(t.directions)}</h2><p class="ct-explain">${esc(t.intro)}</p>
        <ul class="ct-groups">${groups}</ul>
      </section>
      ${guide.directory(esc)}
    ${L.content.hrKits ? `<p class="no-print"><a href="facilitator-kit/">${esc(L.content.hrKits.career.name)}</a></p>` : ''}
      <section id="method" class="ct-section"><h2>${esc(t.how)}</h2>
        ${require('../test-guide').method(L,'career',esc)}
        <p>${esc(t.scoresNote)}</p><p>${esc(L.content.tests.guide.career.privacy)}</p>
        ${t.faq.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </section>
      ${require('../attachment/site').recommendation(L,esc,'../')}
    </div>
    <div id="ct-stage" hidden class="ym-hide-content"></div>
    <div id="ct-alert" role="status"></div>
    </div>`;
  const {groups: groupData, pairs, faq, home, catalog, checkout, sheet, ...copy} = t;
  copy.v1=require('./legacy.json')[L.lang];
  copy.report={...t.report,lang:L.lang,currency:payment.currency,price:payment.price||payment.regular,regular:payment.regular};
  return { navKey:'nav.career', ldType:'WebApplication', noDate:true, privateInputs:true, disableClickmap:true, freeTest:true,
    title:t.title, description:t.description, footer:t.footer, privacy:L.content.tests.guide.career.privacy,
    crumbs:[{name:L.ui['nav.tests'],href:'../tests/',sub:'tests/'},{name:t.nav}],
    application:{applicationCategory:'EducationalApplication',operatingSystem:'Web',isAccessibleForFree:true,
      offers:{'@type':'Offer',price:'0',priceCurrency:payment.currency}},
    files:['build.js','model.js','legacy.json','client.js','report.js','checkout.js','icons.js','style.css','report.css','guide.js','guide.css','guide.'+L.lang+'.json','landscape.svg',...samples.map(f=>asset(L.lang,f))].map(f=>'src/career-test/'+f).concat(video.files),
    testCopy:literal(t), content, css:read('style.css')+'\n'+read('report.css')+'\n'+guide.styles+video.css,
    pageJs:`(${read('client.js')})(${literal({...copy,groups:groupData,pairs})},(${model.toString()})(),${icon.toString()},${read('report.js')},${literal(samples)},${read('checkout.js')},${literal(payment)});`+video.js };
}
module.exports = {page,copySamples};

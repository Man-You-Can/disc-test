'use strict';
// Static content only. Never read a visitor's saved answers when rendering examples.
const scoring = require('./bigfive')();

const css = require('fs').readFileSync(require('path').join(__dirname,'test-guide.css'),'utf8');
const pages = {
  bigfive: ['big-five/', 'results/'],
  temperament: ['temperament/', 'mixed/'],
  career: ['career-test/', 'change-career/'],
  attachment: ['attachment/', 'profiles/']
};
const files = ['src/test-guide.js','src/test-guide.css'];

function chooser(t, links, esc, arrow) {
  const guide = t.guide;
  return '<div class="test-picker">' + Object.entries(guide.questions).map(([key, {question,result}]) => {
    const item = t.items.find(it => it.test === key);
    const time = item.facts[0] + (key === 'temperament' ? ' · ' + guide.minutes : '');
    return `<a href="${links[key].href}" data-goal="tests-${key}">
      <span><strong>${esc(question)}</strong><small>${esc(result)}</small></span>
      <span><b>${esc(item.name)}</b><small>${esc(time)}</small></span>
      <span aria-hidden="true">${arrow}</span></a>`;
  }).join('') + '</div>';
}

// Example sums on the same 10–50 scale as the paper form. Compute the trait
// percentiles with the real scoring function, not by averaging percentiles.
const sample = scoring.score({s:{IT:39, OP:37, IN:33, OR:38, EN:42, AS:28, CO:40, PO:39, VO:25, WI:27}});
function profile(b, esc) {
  return '<div class="sample-scores">' + scoring.TRAITS.map(([id,pair]) =>
    `<div class="sample-trait"><strong>${esc(b.traits[id].name)} <bdi>${sample.tr[id]}</bdi></strong>` +
    pair.map(k=>`<span>${esc(b.aspects[k].name)} <bdi>${sample.asp[k]}</bdi><i aria-hidden="true" style="--score:${sample.asp[k]}%"></i></span>`).join('') +
    '</div>').join('') + `</div><small>${esc(b.result.scaleCap)}</small>`;
}

function map(t, esc) {
  const x = scoring.pctl('E', 68/20), y = 100 - scoring.pctl('N', 47/20);
  const title = esc(t.profiles.MH[0]);
  const cells = ['LH','HH','LL','HL'].map(k => `<span dir="auto">${esc(t.profiles[k][0])}</span>`).join('');
  return `<div class="sample-chart"><div class="sample-map" dir="ltr" aria-hidden="true">
    ${cells}<i style="left:${x}%;top:${100-y}%"></i></div>
    <div><strong>${title}</strong><span>${esc(t.texts.result11)} <bdi>${x}</bdi></span>
    <span>${esc(t.texts.result12)} <bdi>${y}</bdi></span></div></div><small>${esc(t.note)}</small>`;
}

function jobs(t, esc) {
  const [,first,second,third,task] = t.pairs.IA;
  return '<ul class="sample-jobs">' + [first,second,third].map(([job])=>'<li>'+esc(job)+'</li>').join('') +
    `</ul><p><strong>${esc(t.try)}</strong></p><p>${esc(task)}</p>`;
}
function preview(L, key, esc) {
  const c=L.content, g=c.tests.guide, d=g[key];
  const a=key==='attachment' ? require('./attachment/site').data(L.lang) : null;
  const details = {
    career: () => jobs(c.careerTest,esc),
    temperament: () => map(c.temperament,esc),
    bigfive: () => profile(c.bigfive,esc),
    attachment: () => ''
  };
  return `<section class="sample-result" aria-labelledby="sample-heading">
    <strong class="sample-caption">${esc(g.example)}${a?' · '+esc(a.profiles.HL.title):''}</strong>
    <h2 id="sample-heading">${esc(d.heading)}</h2><p>${esc(d.example)}</p>
    ${details[key]()}<p class="sample-read"><a href="${pages[key][1]}#practical">${esc(d.question)}</a></p>
    ${a?'<small>'+esc(a.ui.pilot)+'</small>':''}</section>`;
}

function method(L,key,esc) {
  const c=L.content, d=c.tests.guide[key];
  const refs = {
    career: [['https://www.onetcenter.org/IP.html','O*NET · RIASEC']],
    attachment: [['https://labs.psychology.illinois.edu/~rcfraley/attachment.htm','R. C. Fraley · University of Illinois']],
    bigfive: [['mbti/','Big Five / MBTI'],['disc/',c.tests.items.find(it=>it.test==='disc').name+' / Big Five']],
    temperament: []
  };
  const links=refs[key].map(([url,text])=>`<a href="${url}"><bdi>${esc(text)}</bdi></a>`).join(' · ');
  return `<p class="sample-context">${esc(d.context)}${links?' '+links:''}</p>`;
}
function practical(L,key,slug,esc) {
  if (slug+'/' !== pages[key][1]) return '';
  const d=L.content.tests.guide[key];
  return `<section class="sample-result" id="practical"><h2>${esc(d.question)}</h2><p>${esc(d.answer)}</p></section>`;
}

function enhance(L, sub, opts) {
  const c = L.content;
  if (!c.tests?.guide) return opts;
  const entry = Object.entries(pages).find(([, [base,article]])=>sub===base || sub===base+article);
  if (!entry && sub!=='tests/') return opts;
  const out = {...opts, css:(opts.css||'')+'\n'+css, files:[...(opts.files||[]), ...files]};
  if (!entry) return out;
  const [key,[base]] = entry, d=c.tests.guide[key];
  if (sub !== base) return out;
  const app = opts.application||{};
  const application = {applicationCategory:'EducationalApplication',operatingSystem:'Web',...app,
      isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:app.offers?.priceCurrency||'USD'}};
  return {...out, title:d.title, description:d.description, ldType:'WebApplication',application};
}
module.exports = {chooser, preview, method, enhance, practical};

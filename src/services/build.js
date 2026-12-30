'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const texts=require('../locales/services/catalog.json');
const icon=require('./icons');
const {kits,tariffs,quote,money}=require('./pricing');
const client=require('./client');
const mark=(id,color)=>`<span class="mark ${color}">${icon(id)}</span>`;
const fn=code=>'('+code.toString()+')';
function card(p,e) {
  const {id,tags,name,price,unit,info='',body='',image,color}=p;
  return `<section class="service"><details class="product" id="${id}" data-categories="${tags}">
    <summary>${mark(image,color)}
      <span class="about"><b>${e(name)}</b>${info?`<span>${e(info)}</span>`:''}</span>
      <span class="money"><bdi class="price">${e(price)}</bdi>${unit?`<small>${e(unit)}</small>`:''}</span>
      <span class="fold">${icon('plus')}</span>
    </summary>
    <div class="more-info">${body}</div>
  </details></section>`;
}
function render({L,e,personal,pairs,cabinet,offers,papers,freeTests,terms,cv,payEndpoint}) {
  const {lang,content:c,ui,dateLocale:loc}=L, x=texts[lang], s=c.services, w=c.workshop;
  const t=require('../locales/cabinet/'+lang+'.json');
  const account='../business/account/', currency=s.currency, rates=tariffs[lang];
  for(const key of Object.keys(texts.en))if(!x[key])throw Error('Services '+lang+' '+key);
  const a=(href,text,style='')=>`<a class="${style}" href="${href}">${e(text)} ${icon('arrow')}</a>`;
  const groups={
    team:[t.assign,x.teamHint,'people','blue',x.team],
    codes:[x.codes,x.codeHint,'ticket','green'],
    training:[x.training,x.trainingHint,'board','orange'],
    career:[x.career,x.careerHint,'sign','red'],
    person:[s.catalog.personal,'','user','blue'],
    pairs:[s.catalog.pairs,'','people','red'],
    gift:[c.gift.services.name,'','gift','orange']
  };
  const b2b=[...(cabinet?['team']:[]),'codes','training','career'];
  const b2c=['person','pairs','gift'];
  const tasks=keys=>keys.map(k=>{
    const [label,hint,i,color]=groups[k];
    return `<button type="button" data-cat="${k}" aria-pressed="false">${mark(i,color)}<b>${e(label)}</b>${hint?`<small>${e(hint)}</small>`:''}</button>`;
  }).join('');
  const people=w.people.replace('{n}','10');
  const entries=[];
  function add(p){
    if(!p||!p.tags.split(' ').every(k=>groups[k])||entries.some(q=>q.id===p.id)||!p.name||!p.price)
      throw Error('Invalid service '+lang+' '+p?.id);
    const [, ,i,color]=groups[p.tags.split(' ')[0]];
    entries.push({image:i,color,...p});
  }
  const methods=skus=>skus.map(k=>t[k]).join(' + ');
  const packNames=Object.keys(kits);
  const estimate=id=>a('#calc-'+id,x.cost,'under');
  const checkout=cabinet&&require('./checkout-view')({L,e,t,x,packNames,payEndpoint});
  const buy=id=>`<a href="${account}" class="primary" data-buy="${id}" aria-haspopup="dialog">${e(c.product.pay.button)} ${icon('arrow')}</a>`;
  if(cabinet){
    for(const id of packNames){
      const skus=kits[id];
      add({id,tags:id==='careerKit'?'team career':'team',name:t[id],info:methods(skus),
        image:{workKit:'people',leadKit:'stairs',careerKit:'sign',fullKit:'grid'}[id],
        price:rates?money(loc,currency,quote(skus,10,rates).amount):x.cost,unit:rates?people:'',
        body:`<p>${e(x[id])}</p><div class="act">${buy(id)}${estimate(id)}</div>`});
    }
    add({id:'single',tags:'team',name:x.single,info:[t.shortDISC,t.BF.split(' · ')[0],t.CAREER,t.THINKING].join(' · '),
      price:t.allPrices,image:'list',body:`<p>${e(t.guide)}</p><p>${e(t.privacy)}</p><div class="act">${buy('DISC')}</div>`});
  }
  for(const item of offers){
    const {lead,href,action,extra=[]}=item;
    add({...item,body:`<p>${e(lead)}</p><div class="act">${a(href,action,'primary')}${extra.map(([u,text])=>a(u,text)).join('')}</div>`});
  }
  for(const [tags,reports] of [['person',personal],['pairs',pairs]]){
    for(const p of reports)add({id:'report-'+p.id,tags,name:p.name,price:p.amount,unit:p.label,body:p.body});
  }
  const audience=`<div class="switch" role="group" aria-label="${e(ui['nav.services'])}">
    <button type="button" data-person="company" aria-pressed="true">${e(x.company)}</button>
    <button type="button" data-person="home" aria-pressed="false">${e(x.home)}</button></div>`;
  const example=lang==='ru'&&cabinet?require('../cabinet/team-example-ru'):null;
  const art=read('team.svg');
  const heading=`<div class="st-head"><a href="#pdf" class="under get-pdf" data-goal="services-free-pdf">${icon('down')} ${e(x.pdf)}</a>${audience}</div>
    <div id="org">
      <section class="feature">
        <div><h1>${e(x.title)}</h1><p>${e(cabinet?x.lead:w.lead)}</p>
          <div class="act">${cabinet?buy('workKit')+a('#calc',x.cost,'under')+(example?a('#team-sample','Пример отчёта','under'):''):a('../business/',w.choose,'primary')}</div>
        </div><div class="illustration">${art}</div>
      </section>
      <div class="heading" id="tasks-heading"><h2>${e(x.question)}</h2>${a('#catalog',x.catalog,'under')}</div>
      <div class="tasks" role="group" aria-label="${e(x.question)}">${tasks(b2b)}</div>
    </div>
    <div id="home"><div class="heading"><h2>${e(x.home)}</h2>${a('#personal-catalog',x.catalog,'under')}</div>
    <p class="subtitle">${e(s.lead)}</p><div class="tasks" role="group" aria-label="${e(x.home)}">${tasks(b2c)}</div></div>`;
  const filters=`<div class="catalog-head">
    <div class="head-line"><h2>${e(x.catalog)}</h2>
      <label class="find">${icon('search')}<input type="search" autocomplete="off" class="ym-disable-keys" id="svc-search" placeholder="${e(x.search)}" aria-label="${e(x.search)}"></label></div>
    <div role="group" aria-label="${e(x.catalog)}" class="side">${['all',...b2b,...b2c,'pdf'].map(k=>{
      const [label,,i]=groups[k]||[k==='all'?t.all:x.pdf,'',k==='all'?'grid':'list'];
      return `<button type="button" data-cat="${k}" aria-pressed="false">${icon(i)}${e(label)}<small></small></button>`;
    }).join('')}</div>
  </div>`;
  const calculator=cabinet?`<section id="calc" hidden>
    <div class="heading"><h2>${e(x.estimate)}</h2>${a('#catalog',x.catalog,'under')}</div>
    <div class="estimate"><div class="configure">
      <div class="person-count"><label for="quantity">${e(t.participants)}</label>
        <div class="step" dir="ltr"><button type="button" data-delta="-1" aria-label="${e(t.participants)} −">−</button>
        <input id="quantity" type="number" step="1" value="10" inputmode="numeric" aria-describedby="range-msg">
        <button type="button" data-delta="1" aria-label="${e(t.participants)} +">+</button></div></div>
      <small id="range-msg"></small>
      <div class="presets">${[5,10,25,50,100].map(n=>`<button type="button" data-n="${n}">${n}</button>`).join('')}</div>
      <button type="button" class="peek" data-bill></button>
      <h3>${e(t.chooseKit)}</h3><div class="bundles" role="group" aria-label="${e(t.chooseKit)}">
        ${packNames.map(id=>`<button type="button" data-bundle="${id}" aria-pressed="false"><span class="radio">${icon('check')}</span><span><b>${e(t[id])}</b><small>${e(methods(kits[id]))}</small></span></button>`).join('')}
      </div>
    </div>
    <div class="bill" tabindex="-1">
      <div class="bill-output" aria-live="polite" aria-atomic="true"></div>
      <button type="button" class="saving" hidden></button>
      ${buy('calc')}
      <small>${e(checkout.hint)}</small>
    </div></div>
    <p class="subtitle">${e(t.package)} <span id="tier-note"></span></p>
  </section>`:'';
  const cards=entries.map(p=>card(p,e)).join('');
  const panel=`<section id="selection" tabindex="-1">
    <div class="result-title">${[...b2b,...b2c].map(k=>`<h2 id="${k}" data-heading="${k}">${e(groups[k][4]||groups[k][0])}</h2>`).join('')}</div>
    <p class="subtitle" data-note="team">${e(x.teamNote)}</p>
    <div class="items">${cards}<!--svc-additional--></div>
    <div class="empty" hidden>${e(x.empty)} <button type="button" data-clear>${e(t.all)}</button></div>
    <button type="button" class="under next" hidden>${e(x.more)} ${icon('down')}</button>
  </section>`;
  const pdf=`<section id="pdf" tabindex="-1"><h2>${e(x.pdf)}</h2><p class="subtitle">${e(c.paper.mail.lead)}</p>
    <div class="pdf-grid">${papers.map(({name,test,href})=>`<a href="${href}#paper-request" data-sheet="${test}" data-goal="services-pdf-${test}"><span><small>PDF · ${e(t.free)}</small><b>${e(name)}</b></span><span>${e(c.paper.mail.button)} ${icon('arrow')}</span></a>`).join('')}</div>
  </section>`;
  const help=`<div id="help"><b>${e(x.help)}</b><div>${cabinet?a(account+'#consult',t.consult,'outlined'):''}${a('../help/',ui['nav.help'],'under')}${a('../contact/',ui['nav.contact'],'under')}</div></div>`;
  const content=`<div id="shop"><span id="extras"></span>${heading}${calculator}${filters}${panel}${example?example.services(e):''}${pdf}${help}
    <div class="personal-info">${terms}${cv}</div>${freeTests}${checkout?.html||''}</div>`;
  const labels=Object.fromEntries([...packNames,...new Set(Object.values(kits).flat()),'participants','total','offer','qty','tierHint','invalid','size'].map(k=>[k,t[k]]));
  const options={b2b,b2c,kits,rates,loc,currency,labels,per:x.per,checkout:checkout?.settings};
  const extras=checkout?','+fn(require('./checkout'))+','+fn(require('../cabinet/markets')):'';
  return {content,css:read('../services.css')+require('../full-portrait/build').css+(example?read('team-example-ru.css'):'')+(checkout?read('checkout.css'):''),title:x.title+' · '+ui['nav.services'],description:(cabinet?x.lead:w.lead)+' '+x.pdf,
    pageJs:`${fn(client)}(${JSON.stringify(options).replaceAll('<','\\u003c')},${fn(quote)},${fn(money)}${extras});`};
}

// The account, IQ and EQ builders add the same product terms to several documents.
// Place their services sections inside the catalog, preserving all localized copy and links.
function finish(dir,L,e,regular){
  const types=require('../types').price(L.lang,regular,L.content.services.currency);
  if(L.lang==='ru'){
    fs.mkdirSync(path.join(dir,'business'),{recursive:true});
    for(const file of ['demo.pdf','meeting.pdf']){
      fs.copyFileSync(path.join(__dirname,'../assets/team-ru',file),path.join(dir,'business',file));
    }
  }
  const file=path.join(dir,'services/index.html');
  let html=fs.readFileSync(file,'utf8');
  // The Russian PDF is sold only in RUB. Its account page calculates the credit and amount due.
  const portrait=L.content.services.currency==='RUB'?money(L.dateLocale,'RUB',require('../portrait/model')().price)
    :require('../locales/portrait/'+L.lang+'.json').calc;
  const eq=require('../eq/product').product(L.lang).price;
  const iq=L.lang==='ru'?'990 ₽':require('../iq-pilot/international').pack(L.lang).price;
  let cards='';
  for(const [id,price,image] of [['portrait',portrait,'user'],['thinking',iq,'grid'],['eq',eq,'pulse'],['types',types,'grid']]){
    const re=new RegExp('<section id="'+id+'"><h2>(.*?)</h2>(.*?)</section>','s');
    const m=html.match(re);
    if(!m||!html.includes('<!--svc-additional-->'))throw Error('Missing services entry '+L.lang+' '+id);
    html=html.replace(re,'');
    if(id==='portrait'){
      const labels=require('../locales/full-portrait/'+L.lang+'.json');
      const offer=require('../full-portrait/build').offer('catalog',L.lang);
      const detail='<details class="product" id="portrait" data-categories="person"><summary>'+e(labels.terms)+'<span class="fold">'+icon('plus')+'</span></summary>'+
        '<div class="more-info"><b>'+e(require('../locales/portrait/'+L.lang+'.json').full)+'</b> · <bdi class="price">'+e(price)+'</bdi>'+m[2]+'</div></details>';
      html=html.replace('<div class="items">',()=>'<section class="service pfFeatured">'+offer+detail+'</section><div class="items">');
      continue;
    }
    cards+=card({id,tags:'person',name:m[1],price,image,color:'blue',body:m[2]},v=>v===m[1]?v:e(v));
  }
  fs.writeFileSync(file,html.replace('<!--svc-additional-->',()=>cards));
}
module.exports={render,finish};

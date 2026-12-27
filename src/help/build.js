'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const copy=lang=>require('../locales/help/'+lang+'.json');
const topics={
  tests:'choose free resume repeat trust paper',
  reports:'find pdf email paid sample full credit',
  payment:'missing charged wrong checkout card receipt refund once',
  account:'login code transfer lost dates delete',
  gifts:'buy activate validity used recipient lostgift',
  pair:'invite compare sharing decline',
  company:'team invited password visibility teamreport circle loyalty training invoice',
  privacy:'saved unsubscribe erase'
};
const popular=['missing','find','pdf','code','choose'];
// Original line icons share the stroke and palette used by the navigation.
const paths={
  tests:'M9 5H6a2 2 0 0 0-2 2v13h16V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 13l3 3 5-6',
  reports:'M5 3h10l4 4v14H5zM14 3v5h5M9 17v-3m3 3v-6m3 6v-4',
  payment:'M3 5h18v14H3zM3 10h18M7 15h3',
  account:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
  gifts:'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 7-4 12 8c5-12 11 0 0 0',
  pair:'M12 20 4 12C-1 6 7 0 12 6c5-6 13 0 8 6Z',
  company:'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2m-2 4h2m-2 4h2',
  privacy:'M4 5l8-3 8 3v6q0 7-8 11-8-4-8-11ZM8 12l3 3 5-6',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-2 6 6 6',
  mail:'M3 5h18v14H3zM3 6l9 7 9-7',
  arrow:'M4 12h16m-7-7 7 7-7 7', right:'M9 5l7 7-7 7', close:'M6 6l12 12M6 18 18 6'
};
const icon=k=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const stats=read('stats.js');
function build(L,{esc,email,months}){
  const h=copy(L.lang),p=require('../locales/portrait/'+L.lang+'.json'),u=L.ui,c=L.content;
  const header=require('../locales/navigation/header.json')[L.lang];
  const company=require('../locales/cabinet/public.json')[L.lang];
  const cabinet=require('../locales/cabinet/'+L.lang+'.json');
  const text={pages:p.pages,request:cabinet.request,reset:cabinet.reset,send:u['share.send'],erase:p.erase,voucher:c.product.pay.code.link,months,email,offer:c.offer.linkText};
  const source={repeat:c.faq.items[8],validity:c.gift.faq[1],used:c.gift.faq[2],recipient:c.gift.faq[3],
    lostgift:c.gift.faq[4],sharing:c.pair.faq[1],decline:c.pair.faq[0],training:c.business.faq[3]};
  const actions={
    tests:['tests/',header.compare],disc:['',c.pair.ctaTest],faq:['faq/',u['nav.faq']],paper:['services/#pdf',u['nav.pdf']],
    reports:['portrait/#reports',p.reports],find:['portrait/#reports',h.find],account:['portrait/',header.account],
    save:['portrait/#import',p.importLocal],full:['portrait/#full',p.full],sample:['extended-report/#sample',c.product.sampleTitle],
    example:['big-five/duo/example.pdf',h.example],prices:['services/',u['nav.services']],refund:['refund/',c.refund.h1],
    offer:['offer/',u['nav.offer']],privacy:['privacy/',u['nav.privacy']],gift:['gift/',u['nav.gift']],buy:['gift/#order',c.gift.order.title],
    activate:['extended-report/#buy',c.product.pay.code.link],pair:['pair/',u['nav.pair']],business:['business/account/',company[0]],
    invited:['business/account/#login',company[3]],consult:['business/account/#consult',company[4]],circle:['360-feedback/',require('../feedback360/content')(L.lang).title],
    loyalty:['business/loyalty/',require('../locales/loyalty/'+L.lang+'.json').section],kit:['kit/',c.kit.h1]
  };
  const links={
    choose:'tests',free:'tests prices',resume:'disc',repeat:'disc',trust:'faq',paper:'paper',
    find:'account',pdf:'reports',email:'disc',paid:'sample',sample:'sample example',full:'full',credit:'full',
    missing:'find',charged:'find',card:'offer',receipt:'offer',refund:'refund',once:'prices',
    login:'account',code:'account',transfer:'save',lost:'save',dates:'reports',delete:'account',
    buy:'buy',activate:'activate',validity:'gift',used:'activate',recipient:'gift',lostgift:'gift',
    invite:'pair',compare:'pair',sharing:'pair',decline:'pair',team:'business',invited:'invited',password:'invited',visibility:'business',
    teamreport:'business',circle:'circle',loyalty:'loyalty',training:'kit offer',invoice:'consult',saved:'privacy',erase:'privacy'
  };
  const subjects={};
  const contact=(id='',style='')=>'<a class="hc-contact '+style+'" data-contact="'+id+'" href="../contact/'+(id?'#help-'+id:'')+'">'+icon('mail')+esc(h.contact)+'</a>';
  const list=[],cards=[];
  for(const [section,ids] of Object.entries(topics)){
    const [label,caption]=h.topics[section];
    cards.push(`<a href="#${section}" class="hc-card"><i>${icon(section)}</i><span><b>${esc(label)}</b><small>${esc(caption)}</small></span>${icon('right')}</a>`);
    const rows=ids.split(' ').map(id=>{
      const item=source[id];
      const [q,a]=item?[item.q,item.a]:h.answers[id];
      if(!q||!a||q.length>120)throw Error(L.lang+' help: '+id);
      subjects[id]=q;
      const answer=a.replace(/\{(\w+)\}/g,(_,k)=>{
        if(!text[k])throw Error(L.lang+' help unknown placeholder '+k);
        return text[k];
      });
      const buttons=(links[id]||'').split(' ').filter(Boolean).map(k=>{
        const [target,title]=actions[k];
        if(!title)throw Error(L.lang+' help missing action '+k);
        return `<a href="../${target}" data-action="${k}"${target.endsWith('.pdf')?' target="_blank" rel="noopener"':''}>${esc(title)}${icon('arrow')}</a>`;
      }).join('');
      return `<details id="${id}" data-topic="${section}"><summary>${esc(q)}</summary><div class="hc-answer">
        <p>${esc(answer)}</p><div class="hc-links">${buttons}${contact(id)}</div>
        <div class="hc-vote" hidden><span>${esc(h.useful)}</span><button type="button" data-vote="yes">${esc(h.yes)}</button><button type="button" data-vote="no">${esc(h.no)}</button></div>
        <span class="hc-ack" role="status"></span></div></details>`;
    });
    list.push(`<section class="hc-topic" id="${section}"><h2 tabindex="-1">${esc(label)}</h2><div class="hc-list">${rows.join('')}</div></section>`);
  }
  const main=`<div id="hc">
    <div class="hc-title"><h1>${esc(h.title)}</h1>${contact('','hc-small')}</div>
    <div class="hc-search ym-hide-content" role="search" hidden>${icon('search')}<input id="hc-query" class="ym-disable-keys" type="search" autocomplete="off" maxlength="160" placeholder="${esc(h.search)}" aria-label="${esc(h.search)}"><button type="button" aria-label="${esc(h.clear)}" hidden>${icon('close')}</button></div>
    <div class="hc-layout">
      <section id="hc-popular" hidden><h2>${esc(h.popular)}</h2><div class="hc-list"></div></section>
      <nav id="hc-topics" aria-label="${esc(h.all)}"><h2>${esc(h.all)}</h2><div class="hc-grid">${cards.join('')}</div></nav>
    </div>
    <a class="hc-back" href="#hc" hidden>${icon('arrow')}${esc(h.all)}</a>
    <section id="hc-results" hidden><h2 role="status"></h2><div class="hc-list"></div></section>
    ${list.join('')}
    <aside class="hc-support"><div><h2>${esc(h.prompt)}</h2><p>${esc(h.lead)}</p></div><div>${contact('','hc-primary')}<a dir="ltr" href="mailto:${esc(email)}">${esc(email)}</a></div></aside>
    </div>`;
  const json=o=>JSON.stringify(o).replace(/</g,'\\u003c');
  const js=stats+'\n'+read('client.js')+'\ninitHelp('+json({popular,results:h.results,empty:h.empty,thanks:h.thanks,keywords:h.keywords})+');';
  return {subjects:json(subjects),stats,page:{navKey:'nav.help',noDate:true,title:h.nav+' · Selfmio',description:h.intro,crumbs:[{name:h.nav}],
    noXbar:true,disableClickmap:true,content:main,css:read('style.css'),pageJs:js,files:['src/help/build.js','src/locales/help/'+L.lang+'.json']}};
}
module.exports={build,copy};

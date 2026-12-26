'use strict';
// Catalog HTML is rendered during the build. Filtering never removes a product or rewrites prices.
module.exports=function services(c,quote,money,checkout,markets){
  const root=document.getElementById('shop');
  const get=sel=>root.querySelector(sel), all=sel=>Array.from(root.querySelectorAll(sel));
  const rows=all('.product'), sheets=all('[data-sheet]'), search=get('#svc-search');
  const {labels:t,b2b,b2c,kits,tariffs,loc}=c;
  const tags=p=>p.dataset.categories.split(' ');
  const includes=(p,keys)=>tags(p).some(k=>keys.includes(k));
  const target=(node,focus=false)=>{
    if(!node)return;
    if(focus)node.focus({preventScroll:true});
    node.scrollIntoView({block:'start'});
  };
  const clean=s=>s.toLocaleLowerCase(loc).normalize('NFD').replace(/\p{M}/gu,'')
    .replace(/большая пятерка|биг фаив/g,'big five').replace(/диск/g,'disc').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const match=(s,words)=>words.every(w=>s.includes(w));
  const pageSize=8;
  let mode='tasks',personal=false,category=b2b[0],limit=pageSize;
  let activeKit=Object.keys(kits)[0];
  const calc=get('#calc'),field=get('#quantity'),market=get('#svc-market');
  const openCheckout=checkout&&checkout(get('#checkout'),c,quote,money,markets());
  const setPressed=(name,value)=>all('[data-'+name+']').forEach(el=>el.setAttribute('aria-pressed',el.getAttribute('data-'+name)===value));
  const track=name=>{if(typeof window.discTrack==='function')window.discTrack('services-'+name)};
  function filter(){
    // Keep an explicit country quote separate from catalog prices in the page currency.
    get('#selection').hidden=mode==='calc'&&!!market.value&&market.value!==c.currency;
    const catalog=mode==='catalog';
    const keys=personal?b2c:b2b;
    const words=clean(catalog?search.value:'').split(' ');
    const hits=rows.filter(p=>includes(p,keys)&&match(clean(p.textContent+' '+p.id),words));
    const list=hits.filter(p=>category==='all'||tags(p).includes(category));
    const pdf=sheets.filter(el=>match(clean(el.textContent+' '+el.dataset.sheet+' '+get('#pdf h2').textContent),words));
    const showPDF=!catalog||category==='pdf'||category==='all';
    sheets.forEach(el=>el.hidden=!pdf.includes(el));
    get('#pdf').hidden=!showPDF||!pdf.length;
    rows.forEach(p=>{
      const i=list.indexOf(p);
      p.parentElement.hidden=i<0||i>=limit;
      if(p.parentElement.hidden)p.open=false;
    });
    get('.items').hidden=!list.length;
    get('.next').hidden=list.length<=limit;
    get('.empty').hidden=!!(list.length||(showPDF&&pdf.length));
    all('.side [data-cat]').forEach(btn=>{
      const k=btn.dataset.cat;
      btn.hidden=!['all','pdf',...keys].includes(k);
      btn.querySelector('small').textContent=k==='pdf'?pdf.length:k==='all'?hits.length+pdf.length:hits.filter(p=>tags(p).includes(k)).length;
    });
    all('[data-heading]').forEach(h=>h.hidden=catalog||h.dataset.heading!==category);
    all('[data-note]').forEach(h=>h.hidden=h.dataset.note!==category);
    setPressed('cat',category);
  }
  function display(){
    root.classList.add('ready');
    root.dataset.mode=mode;
    get('#org').hidden=personal||mode!=='tasks';
    get('#home').hidden=!personal||mode!=='tasks';
    get('.catalog-head').hidden=mode!=='catalog';
    get('.personal-info').hidden=!personal;
    get('#help').hidden=personal;
    if(calc){
      calc.hidden=mode!=='calc';
      if(!calc.hidden)calculate();
    }
    setPressed('person',personal?'home':'company');
    filter();
  }
  function route(scroll=true){
    const key=location.hash.slice(1);
    // Keep old links from articles, email, prior results and the language picker working.
    if(key==='pdf'&&root.classList.contains('ready')){
      search.value='';
      if(mode==='catalog')category='pdf';
      filter();
      target(get('#pdf'),true);return;
    }
    const card=rows.find(p=>p.id===key);
    const tag=card?tags(card)[0]:key==='extras'?'codes':key;
    const calcId=key.startsWith('calc-')?key.slice(5):'';
    const [page,cat]=key.split('/');
    const catalog=page==='catalog'||page==='personal-catalog';
    mode=calc&&(key==='calc'||Object.hasOwn(kits,calcId))?'calc':catalog?'catalog':'tasks';
    if(Object.hasOwn(kits,calcId))activeKit=calcId;
    personal=['home','cv','personal-catalog'].includes(page)||b2c.includes(tag);
    const keys=personal?b2c:b2b;
    category=catalog?(keys.concat('pdf').includes(cat)?cat:'all'):mode==='calc'?'codes':keys.includes(tag)?tag:keys[0];
    limit=card?rows.length:pageSize;
    search.value='';
    display();
    if(card){
      card.open=true;
      target(card.querySelector('summary'),true);
    }else if(key==='pdf')target(get('#pdf'),true);
    else if(key==='cv')target(get('#cv'));
    else if(scroll){
      if((b2b.concat(b2c).includes(tag)||key==='extras')&&mode==='tasks'){
        if(get('#selection').getBoundingClientRect().top>innerHeight-160||get('#selection').getBoundingClientRect().top<80)target(get(personal?'#home .tasks':'#org .tasks'));
      }else if(!catalog||!cat)target(get('.st-head'));
    }
  }
  function go(hash){
    if(location.hash==='#'+hash)route();
    else location.hash=hash;
  }
  function calculate(){
    const skus=kits[activeKit],currency=market.value,rates=tariffs[currency];
    const n=field.valueAsNumber, min=Math.ceil(3/skus.length),max=Math.floor(1000/skus.length);
    const valid=rates&&quote(skus,n,rates);
    const format=v=>money(loc,currency,v);
    field.min=min;
    field.max=max;
    field.setAttribute('aria-invalid',!!rates&&!valid);
    get('#range-msg').textContent=t.participants+' · '+min+'–'+max;
    get('#tier-note').textContent=rates?t.tierHint.replace('{bf}',format(rates.bfTen)):'';
    setPressed('bundle',activeKit);
    setPressed('n',String(n));
    all('[data-delta]').forEach(b=>b.disabled=!!valid&&(b.dataset.delta==='1'?n===max:n===min));
    const out=get('.bill-output'), saving=get('.saving'), peek=get('.peek');
    saving.hidden=true;
    get('.bill .primary').hidden=!valid;
    get('.bill>small').hidden=!valid;
    if(!valid){
      peek.textContent=out.textContent=rates?t.invalid+' '+get('#range-msg').textContent:c.checkout.labels.market;
      return;
    }
    const {amount,lines,count,unit}=valid;
    peek.textContent=t.total+' · '+format(amount)+' ↓';
    // Only public product labels and formatted amounts are rendered. Search text stays in the input.
    out.innerHTML=`<div class="bill-top">${t[activeKit]}</div><strong class="big"><bdi>${format(amount)}</bdi></strong>
      <span>${c.per} · <bdi>${format(unit)}</bdi></span><div class="receipt">${lines.map(l=>`<div>
      <span>${t[l.sku]}<small><bdi>${n} × ${format(l.unit)}</bdi></small></span><bdi>${format(l.amount)}</bdi></div>`).join('')}</div>
      <p>${t.qty} · ${count}</p>${n>200?`<small>${t.size}</small>`:''}`;
    const better=[10,Math.ceil(50/skus.length),Math.ceil(100/skus.length)]
      .filter(q=>q>n&&quote(skus,q,rates).amount<amount)
      .sort((a,b)=>quote(skus,a,rates).amount-quote(skus,b,rates).amount)[0];
    if(better){
      saving.hidden=false;
      saving.dataset.n=better;
      saving.textContent=t.offer+' · '+t.participants+' '+better+' · '+format(quote(skus,better,rates).amount);
    }
  }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button,a');
    if(!button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const d=button.dataset;
    if(button.tagName==='A'){
      const href=button.getAttribute('href');
      if(d.buy&&openCheckout){
        event.preventDefault();
        const fromCalc=d.buy==='calc';
        const currency=fromCalc?market.value:tariffs[c.currency]?c.currency:'';
        openCheckout(fromCalc?activeKit:d.buy,fromCalc?field.valueAsNumber:10,currency);
        track('buy');
        return;
      }
      if(href.startsWith('../business/account/'))track('cabinet');
      if(href.startsWith('#calc'))track('calculator');
      if(href==='#catalog'||href==='#personal-catalog')track('catalog');
      if(href===location.hash){event.preventDefault();route()}
      return;
    }
    if(d.person)go(d.person==='home'?'home':'org');
    if(d.cat){
      if(mode==='catalog'){
        category=d.cat;limit=pageSize;
        filter();
        const path=personal?'personal-catalog':'catalog';
        history.replaceState(history.state,'','#'+path+(category==='all'?'':'/'+category));
        if(get('#selection').getBoundingClientRect().top>innerHeight-140)target(get('.side'));
      }else go(d.cat);
      track('category-'+d.cat);
    }
    if(button.matches('.next')){
      const next=rows.find(p=>p.parentElement.hidden&&includes(p,personal?b2c:b2b)&&(category==='all'||tags(p).includes(category))&&
        match(clean(p.textContent+' '+p.id),clean(search.value).split(' ')));
      limit+=pageSize;filter();
      next?.querySelector('summary').focus();
    }
    if('clear'in d){category='all';limit=pageSize;search.value='';filter();search.focus();history.replaceState(history.state,'',personal?'#personal-catalog':'#catalog')}
    if('bill'in d)target(get('.bill'),true);
    if(d.delta||d.n||d.bundle){
      if(d.bundle)activeKit=d.bundle;
      if(d.n)field.value=d.n;
      if(d.delta)field.value=Math.min(+field.max,Math.max(+field.min,Math.round(field.valueAsNumber||0)+Number(d.delta)));
      calculate();
    }
  });
  search.addEventListener('input',()=>{limit=pageSize;filter()});
  if(calc){
    field.addEventListener('input',calculate);
    market.addEventListener('change',()=>{calculate();filter()});
    calculate();
  }
  window.addEventListener('hashchange',()=>route());
  route(false);
};

function attachmentApp(d,model,interpret,checkout,cfg) {
  'use strict';
  const t=d.ui,r=d.reading,qs=d.questions,root=document.getElementById('at'),intro=root.querySelector('#at-intro'),screen=root.querySelector('#at-screen');
  const birds=intro.querySelector('.at-art').innerHTML;
  const $=s=>screen.querySelector(s),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const action=(id,label,primary=false)=>`<button type="button" class="${primary?'at-primary':'at-btn'}" data-at="${id}">${esc(label)}</button>`;
  const count=(n,max)=>`<bdi dir="ltr">${n} / ${max}</bdi>`;
  const track=k=>window.discTrack?.('attachment-'+k);
  const pay=checkout(cfg);
  let answers=[],i=0,scene=0,completed=0,chosen=0,result=null,solo=false,manualFocus=false;
  const price=n=>new Intl.NumberFormat(cfg.lang,{style:'currency',currency:cfg.currency,minimumFractionDigits:0,maximumFractionDigits:2}).format(n);
  function show(body,counter=''){
    intro.hidden=true;screen.hidden=false;screen.innerHTML=body;
    const h=$('h1,h2');
    if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
    window.testHeader(counter);
    if(!counter)screen.scrollIntoView({block:'start'});
  }
  function ask(){
    const v=qs[i],pos=i*2;
    show(`<div class="at-card"><div class="at-row"><strong class="at-tag">${esc(t.scene)}</strong><span>${count(answers.filter(x=>x!==undefined).length,24)}</span></div>
    <div class="at-progress"><i style="width:${100*(i+1)/12}%"></i></div>
    <h1>${esc(v.title)}</h1><p class="at-lead">${esc(v.scene)}</p><p class="at-hint">${esc(t.prompt)}</p>
    ${v.items.map((statement,k)=>`<fieldset><legend>${esc(statement)}</legend><div class="at-radios">${t.labels.map((label,j)=>`<label>
    <input type="radio" name="at${k}" value="${j+1}" ${answers[pos+k]===(j===5?null:j+1)?'checked':''} />
    <span>${j<5?'<b>'+(j+1)+'</b>':''}<small>${esc(label)}</small></span></label>`).join('')}</div></fieldset>`).join('')}
    <p role="alert" class="at-warning"></p><div class="at-row">${action('back',d.back)}${action('next',i===11?t.finish:d.next,true)}</div></div>`,t.scene+' \u2066'+(i+1)+' / 12\u2069');
    screen.onchange=e=>{
      if(!e.target.matches('input[type=radio]'))return;
      let n=+e.target.value;answers[pos+Number(e.target.name.slice(2))]=n===6?null:n;
      $('.at-warning').textContent='';
      $('.at-row>span').innerHTML=count(answers.filter(x=>x!==undefined).length,24);
      completed=0;
    };
  }
  function finish(){
    screen.onchange=null;
    const s=interpret(model,answers);
    if(s.status!=='ok'){
      i=s.review?.length?Math.floor(s.review[0]/2):0;
      show(`<div class="at-card"><h1>${esc(t.result)}</h1><p>${esc(s.status==='uniform'?t.uniform:t.missing)}</p>${action('review',t.change,true)} ${action('reset',t.reset)}</div>`);
      return;
    }
    result=s;scene=chosen=s.focus[0];manualFocus=false;
    if(!completed){
      completed=Date.now();track('finish');window.testPath?.('attachment');
      if(window.resultEmailStep?.('attachment',[s.anxiety,s.avoidance].map(v=>v.index===62.5?62:Math.round(v.index)),report,d.profiles[s.profile].summary))return;
    }
    report();
  }
  const pick=()=>qs.map((q,n)=>`<option value="${n}" ${n===scene?'selected':''}>${n+1}. ${esc(q.title)}</option>`).join('');
  function chart(){
    const a=result.anxiety,v=result.avoidance;
    const names=d.names;
    const labels=[names[3],'',names[5],'','','',names[2],'',names[4]];
    const map=`<div class="at-map" dir="ltr"><div>${esc(t.up)} ↑</div><div class="at-zone" aria-hidden="true">${labels.map((s,k)=>{
      const near=k<3?a.index>79:a.index<21;
      return '<span class="'+(near?'at-flip':'')+'">'+esc(s).replaceAll('-','-<wbr>')+'</span>';
    }).join('')}<i style="left:${v.index}%;bottom:${a.index}%"></i></div><div>${esc(t.right)} →</div></div>`;
    return `<div class="at-data">${map}<div>${[a,v].map((x,n)=>`<div class="at-scale"><div class="at-row"><b>${esc(n?t.avo:t.anx)}</b><span dir="ltr"><strong>${Math.round(x.index)}</strong> / 100</span></div><div class="at-progress"><i style="width:${x.index}%"></i></div>
    <div class="at-hint">${esc(t.average)} ${count(x.mean.toLocaleString(cfg.lang,{minimumFractionDigits:2,maximumFractionDigits:2}),5)} · ${esc(t.count)} ${count(x.n,12)}</div></div>`).join('')}</div></div>`;
  }
  // The two items can be in either order and may be reverse keyed.
  // Only interpret recoded scores. The disclosure always shows original ratings.
  function reading(n,row){
    const {anxiety:a,avoidance:v}=row;
    if(a===null||v===null)return r.missing;
    if(a===3&&v===3)return r.middle;
    const [secure,worried,open,privateFeeling]=r.scenes[n];
    const join=['zh','zh-hant','ja'].includes(cfg.lang)?'':' ';
    return (a<3?secure:a>3?worried:r.midAnxiety)+join+(v<3?open:v>3?privateFeeling:r.midAvoidance);
  }
  function insight(){
    // Prefer a resource and a challenge from different, complete scenes.
    // If all scores point in one direction, never invent the opposite.
    const links=[];
    const pickPoint=list=>list.find(p=>p.i!==result.focus[0]&&!result.rows[p.i].raw.includes(null)&&!links.some(l=>l.i===p.i));
    for(const list of [result.support,result.hard,result.support,result.hard]){
      const point=pickPoint(list);
      if(!point)continue;
      const {i,axis,value}=point;
      const text=r.scenes[i][(axis==='anxiety'?0:2)+Number(value>3)];
      links.push({i,title:value<3?t.help:t.hard,text});
      if(links.length===2)break;
    }
    for(const row of result.rows){
      if(links.length===2)break;
      if(row.i!==result.focus[0]&&row.anxiety===3&&row.avoidance===3&&!links.some(l=>l.i===row.i))
        links.push({i:row.i,title:r.reaction,text:r.middle});
    }
    return `<div class="at-insight">${links.map(({i,title,text})=>
      `<div><h3>${esc(title)}</h3><p>${esc(text)}</p>
      <button type="button" data-scene="${i}">${esc(qs[i].title)} ↓</button></div>`).join('')}</div>`;
  }
  function reflect(){
    const v=qs[scene],row=result.rows[scene],skipped=row.raw.includes(null);
    $('#at-case').innerHTML=`<h3 class="at-case-title">${esc(v.title)}</h3>
      <strong class="at-reaction">${esc(r.reaction)}</strong><p class="at-reading">${esc(reading(scene,row))}</p>
      <div class="at-green"><h3>${esc(t.today)}</h3><p>${esc(skipped?t.oneStep:d.steps[scene])}</p>
        ${skipped?'':`<blockquote>${esc(d.phrases[scene])}</blockquote>`}</div>
      <details class="at-answers"><summary>${esc(t.answers)}</summary><p class="at-scene">${esc(v.scene)}</p>
      <div class="at-given">${v.items.map((x,j)=>`<div><span>${esc(x)}</span><b>${row.raw[j]===null?esc(t.labels[5]):count(row.raw[j],5)+' · '+esc(t.labels[row.raw[j]-1])}</b></div>`).join('')}</div></details>`;
    $('#at-number').innerHTML=count(scene+1,12);
    $('#at-select').value=String(scene);
    $('#at-caption').textContent=v.title;
    if(!skipped&&!manualFocus){chosen=scene;$('#at-focus').value=String(chosen);}
  }
  function report(){
    const p=d.profiles[result.profile];
    const offer=`<div id="at-offer" class="at-card">
    <strong class="at-tag">${esc(t.extended)} · ${esc(t.sheets)}</strong><h2>${esc(r.offer)}</h2>
    <p>${esc(r.pitch)}</p><p><a href="example.pdf" target="_blank" rel="noopener">${esc(t.preview)} · ${esc(t.book)} ↗</a></p>
    <label>${esc(t.focus)}<select id="at-focus">${pick()}</select></label>
    <select id="at-mode" aria-label="${esc(t.tag)}"><option value="talk">${esc(t.talk)}</option><option value="self">${esc(t.self)}</option></select>
    <p class="at-hint">${esc(t.orderInfo)}</p>
    <button class="at-primary" type="button" aria-controls="ct-order" id="ct-buy" aria-expanded="false">${esc(cfg.buy.replace('{price}',price(cfg.price)))}</button>
    <div class="ct-price-hint">${esc(cfg.regularLabel)} <s></s></div>
    <div id="ct-order" hidden><h3>${esc(cfg.orderTitle)}</h3><div class="ct-total">${esc(cfg.total)} <strong></strong></div>${pay.form}</div></div>`;
    show(`<section class="at-card at-summary"><div class="at-top"><div><div class="at-tag">${esc(t.result)}</div><h1>${esc(p.title)}</h1></div><div class="at-art">${birds}</div></div>
      <p class="at-lead">${esc(p.summary)}</p>${chart()}${result.near?'<p>'+esc(t.near)+'</p>':''}${insight()}</section>
      <section class="at-card at-detail"><div class="at-row"><h2>${esc(r.heading)}</h2><span id="at-number"></span></div>
      <p class="at-intro-copy">${esc(r.intro)}</p>
      <div class="at-chooser">${action('prev','←')}<label class="at-switch"><span aria-hidden="true" id="at-caption"></span><select id="at-select" aria-label="${esc(t.select)}">${pick()}</select></label>${action('next-scene','→')}</div>
      <div id="at-case" aria-live="polite"></div><div class="at-save">${action('memo',t.memo,true)}<span class="at-hint">${esc(t.memoInfo)}</span></div></section>
      <div class="at-paperfoot">disc-test.org · ${esc(t.pilot)}</div>
      ${offer}
      <section class="at-text"><h2>${esc(t.method)}</h2><p>${esc(t.limit)}</p><p>${esc(t.pilot)}</p><p>${esc(t.safe)}</p>
      <details><summary>${esc(t.why)}</summary><p>${esc(t.note)}</p><p>${esc(t.calc)}</p><p>${esc(t.zones)}</p>${['anxiety','avoidance'].map((k,n)=>`<p>${esc(n?t.avo:t.anx)} · ${esc(t.sum)} ${result[k].sum} · ${esc(t.count)} ${result[k].n}</p>`).join('')}</details></section>
      <div class="at-row">${action('review',t.change)}${action('reset',t.reset)}</div>`);
    for(const n of ['prev','next-scene'])$('[data-at="'+n+'"]').setAttribute('aria-label',n==='prev'?d.back:d.next);
    for(const link of screen.querySelectorAll('[data-scene]'))link.onclick=()=>{
      scene=Number(link.dataset.scene);reflect();
      $('#at-select').focus({preventScroll:true});
      $('.at-detail').scrollIntoView({block:'start'});
    };
    $('#at-select').onchange=e=>{scene=+e.target.value;reflect();};
    for(const opt of $('#at-focus').options)opt.disabled=result.rows[+opt.value].raw.includes(null);
    $('#at-focus').onchange=e=>{chosen=+e.target.value;manualFocus=true;};
    $('#at-mode').value=solo?'self':'talk';
    $('#at-mode').onchange=e=>{solo=e.target.value==='self';};
    reflect();
    const area=$('#at-offer');
    $('#ct-buy').onclick=e=>{
      const order=$('#ct-order');order.hidden=!order.hidden;e.currentTarget.setAttribute('aria-expanded',String(!order.hidden));
      if(!order.hidden){order.scrollIntoView({block:'start'});$('#ct-name').focus({preventScroll:true});track('report-open');}
    };
    const stamp=completed;
    pay.bind(area,{completed:stamp,current:()=>area.isConnected&&completed===stamp,
      get code(){return ['AT1',answers.map(x=>x===null?'0':x).join(''),chosen,solo?'s':'t',stamp].join('.');}},cfg,price,track);
  }
  function begin(){
    answers=Array(24).fill(undefined);i=0;completed=0;solo=false;result=null;track('start');ask();
  }
  function home(){window.testHeader();screen.hidden=true;screen.replaceChildren();intro.hidden=false;intro.scrollIntoView();intro.querySelector('button').focus({preventScroll:true});}
  screen.addEventListener('click',e=>{
    const cmd=e.target.closest('[data-at]')?.dataset.at;
    if(cmd==='next'){
      if(answers.slice(2*i,2*i+2).includes(undefined)){$('.at-warning').textContent=t.choose;return;}
      if(i===11)finish();else{i++;ask();}
    }else if(cmd==='back'){if(i===0)home();else{i--;ask();}}
    else if(cmd==='review'){if(result)i=scene;ask();}
    else if(cmd==='reset'){answers=[];result=null;completed=0;home();}
    else if(cmd==='prev'||cmd==='next-scene'){scene=(scene+(cmd==='prev'?11:1))%12;reflect();}
    else if(cmd==='memo'){track('memo');window.print();}
  });
  const start=intro.querySelector('#at-start');start.disabled=false;start.onclick=begin;
  pay.returned(show,false);
}

// Runs in mountPortrait.render. Reuse the account's own data, chart bindings,
// import consent, orders and downloads. The original timeline is the fallback.
if(window.smAccount){
 const J=T.j,layout=root.querySelector('.route-layout');
 const methodsPanel=layout.querySelector('#methods'),rec=layout.querySelector('.choose-topic');
 const full=layout.querySelector('#full'),library=root.querySelector('.library');
 let map=document.createElement('div');
 map.className='sm-trail';
 const extra={};
 for(const x of rows)if(records.extra(x.kind)&&(!extra[x.kind]||extra[x.kind].at<x.at))extra[x.kind]=x;
 const combined={...p,...extra};
 const ordered=k=>account?.orders.some(o=>o.source===({disc:'disc',bf:'bigfive',career:'career',at:'attachment'})[k]);
 const name=k=>records.extra(k)?records.title(k):M.titles[k];
 const localPath=x=>{
  const target={disc:'../#last',bf:'../big-five/#last',tp:'../temperament/#result',career:'../career-test/#result'}[x.kind];
  return target&&!x.derived&&matchesLocal(x,local)?target:'';
 };
 const destination=x=>!ordered(x.kind)&&localPath(x)||'#result-'+x.kind;
 const reveal=(id,k)=>{
  if(Object.hasOwn(combined,k)){
   const x=combined[k],href=destination(x);
   location.assign(href.startsWith('#')||matchesLocal(x,read())?href:'#result-'+k);
   return true;
  }
  if(awaiting(k)){root.querySelector('#import')?.scrollIntoView({block:'start'});return true}
  return false;
 };
 const requested=location.hash.match(/^#result-([a-z]+)$/)?.[1];
 const selected=Object.hasOwn(combined,requested)?combined[requested]:null;
 if(selected&&localPath(selected)&&!ordered(requested)&&matchesLocal(selected,read())){
  // A deep link from another test replaces only the intermediate cabinet URL.
  location.replace(localPath(selected));
  return;
 }
 const settings=account?.preferences;
 const mapOptions={
  settingsAvatar:settings&&(settings.avatar!=='letters'||fullName(settings))?portraitAvatar(settings.avatar,settings):null,
  onSettings(){
   location.hash='settings';
   if(!account)login();
  },
  preferred:account?.preferences?.focus?next:null,profile:combined,historyRows:rows,openSaved:reveal,
  paidKinds:account?.orders.filter(o=>o.until).map(o=>o.source)||[]};
 window.smAccount(map,mapOptions);
 if(map.dataset.ready){
  lastCount=count;
  const title=root.querySelector('.page-title'),info=root.querySelector('#import');
  title.querySelector('h1').textContent=T.title;
  if(account)title.querySelector('.shortcuts').insertAdjacentHTML('afterbegin','<a href="#history">'+icon('history',17)+esc(T.history)+'</a>');
  if(selected){
   // Older records may have totals only. Never invent answer pairs, a checkout
   // code or a hidden curve. Encrypted records use their dedicated unlock flow.
   const x=selected,k=x.kind;
   viewKind=k;
   const panel=document.createElement('section');
   panel.className='sm-current panel';
   panel.innerHTML='<div class="sm-details-head">'+esc(name(k))+' · '+date(x.at)+'</div>';
   if(records.extra(k)){
    const href=window.smTestPaths?.[k];
    panel.insertAdjacentHTML('beforeend',records.show(x)+(href?'<a href="'+esc(href)+'">'+esc(T.again)+' '+T.arrow+'</a>':''));
   }else{
    const report=freeReading(M,T,x,journeyCopy);
    if(k==='disc'){
     const original=methodsPanel.querySelector('#step-disc');
     const graph=document.createElement('div');graph.id='step-disc';
     original.querySelector('summary').remove();
     graph.append(...original.childNodes);panel.append(graph);
     const key=M.discKey(x.v);
     if(key&&!ordered(k)){
      const net=Object.fromEntries([...'DISC'].map((letter,i)=>[letter,x.v[i]]));
      const scores=discChartScores(x.v,savedFor(x)?.discMost);
      panel.insertAdjacentHTML('beforeend','<section class="dp-preview"></section>');
      discPages.attach(panel,{net,...scores},{key,p:key[0],s:key[1]},T.reader,null,false,x.at);
     }
    }else{
     panel.insertAdjacentHTML('beforeend','<h2>'+esc(report.title)+'</h2><p class="sm-lead">'+esc(report.intro)+'</p>'+
      details(x)+'<div class="sm-bar">'+reportLink(x)+'<a href="'+paths[k]+'">'+esc(T.again)+' '+T.arrow+'</a></div>');
    }
    const jump=localPath(x);
    const related=k==='disc'?'<a href="../pair/">'+esc(J.paidPair)+'</a><a href="../business/team/">'+esc(J.team)+'</a>':
     k==='bf'?'<a href="../big-five/duo/">'+esc(J.duo)+'</a><a href="../big-five/development-plan/">'+esc(J.plan)+'</a>':'';
    panel.insertAdjacentHTML('beforeend','<div class="sm-bar">'+freeButton(x,'free:'+k)+
     (jump?'<a data-checkout="'+k+'" href="'+jump+'">'+esc(J.openScore)+' '+esc(name(k))+'</a>':'')+'</div>'+
     report.sections.map(([head,...lines])=>'<section class="sm-reading"><h3>'+esc(head)+'</h3>'+lines.map(s=>'<p>'+esc(s)+'</p>').join('')+'</section>').join('')+
     (report.note?'<small>'+esc(report.note)+'</small>':'')+'<div class="sm-links">'+related+'</div>');
   }
   const back=document.createElement('a');back.href='#methods';back.textContent=T.title;
   title.querySelector('h1').replaceChildren(back);
   layout.replaceChildren(panel,map);
   layout.classList.add('sm-detail');
   if(info)layout.after(info);
   root.querySelector('.more')?.remove();
   return;
  }
  const done=path.filter(k=>p[k]).concat(Object.keys(extra));
  const resultRows=done.map(k=>{
   const x=combined[k],extended=records.extra(k),href=destination(x);
   const meta=x.derived?T.derived:date(x.at);
   const lead=extended?'':freeReading(M,T,x,journeyCopy).title;
   const glyph=extended?icon(k==='anxiety'?'lock':'check',21):chart(x);
   return '<a class="sm-result-row" href="'+href+'"'+(href.startsWith('#')?'':' data-checkout="'+k+'"')+'>'+
    '<span class="sm-glyph">'+glyph+'</span><span class="sm-label"><strong>'+esc(name(k))+'</strong> <small>'+esc(meta)+'</small>'+
    (lead?'<span>'+esc(lead)+'</span>':'')+'</span>'+(ordered(k)?icon('file',16):'')+'<b>'+esc(J.open)+'</b>'+icon('right',16)+'</a>';
  }).join('');
  function remaining(order){
   const keys=order.filter(k=>!p[k]);
   if(!count)keys.sort((a,b)=>Number(b==='disc')-Number(a==='disc'));
   return keys;
  }
  const pending=remaining(path);
  const pendingRows=pending.map(k=>{
   const hint=awaiting(k)?T.found:k==='bf'&&canResume(p)?T.resume:reasons[k];
   return '<a class="sm-result-row sm-pending" href="'+availableLink(k)+'"><span class="sm-glyph">'+icon(k==='at'?'heart':k==='career'?'job':k==='disc'?'disc':'flag',20)+'</span>'+
    '<span class="sm-label"><strong>'+esc(name(k))+'</strong><span>'+esc(hint)+'</span></span>'+
    '<small class="duration">'+(awaiting(k)?esc(T.importLocal):icon('clock',14)+esc(minutes(k)))+'</small>'+icon('right',16)+'</a>';
  }).join('');
  const progress=count+J.sep+'5';
  const headingText=T.lang==='ru'&&done.length?'Мои результаты':T.myTests;
  methodsPanel.className='panel sm-results';
  methodsPanel.innerHTML='<div class="row"><h2>'+esc(headingText)+'</h2><small title="'+esc(T.full)+'">'+progress+'</small></div><div>'+resultRows+
   (done.length&&pendingRows?'<h3 class="sm-remaining">'+esc(T.lang==='ru'?'Осталось пройти':leftLabel)+'</h3>':'')+pendingRows+'</div>'+
   '<small>'+esc(T.overlap)+'</small>';
  function linkResults(){
   for(const a of rec.querySelectorAll('a[href^="#step-"]')){
    const x=combined[a.hash.slice(6)];
    if(x){a.href=destination(x);if(!a.getAttribute('href').startsWith('#'))a.dataset.checkout=x.kind}
   }
  }
  linkResults();
  const pendingLinks=new Map(Array.from(methodsPanel.querySelectorAll('.sm-pending'),(a,i)=>[pending[i],a]));
  syncRoute=state=>{
   linkResults();
   const order=remaining(state.path);
   const list=methodsPanel.querySelector('.sm-pending')?.parentElement;
   if(list)list.append(...order.map(k=>pendingLinks.get(k)));
   if(!settings?.focus||state.next===mapOptions.preferred)return;
   const replacement=document.createElement('div');
   replacement.className='sm-trail';
   mapOptions.preferred=state.next;
   window.smAccount(replacement,mapOptions);
   if(replacement.dataset.ready){
    // Let WebKit resolve the reordered rows before swapping the map above them.
    // Otherwise its scroll anchor can jump by the full height of the map.
    void map.offsetHeight;
    map.replaceWith(replacement);
    map=replacement;
   }
  };
  full.querySelector('h2').insertAdjacentHTML('afterend','<div class="sm-progress"><small>'+esc(T.filled.replace('{n}',count))+'</small><div aria-hidden="true">'+
   [1,2,3,4,5].map(i=>'<i'+(i<=count?' class="filled"':'')+'></i>').join('')+'</div></div>');
  if(T.lang==='ru'){
   full.querySelector('.eyebrow').innerHTML=icon('spark',17)+'Полный портрет';
   full.querySelector('h2').textContent='Как ваши черты связаны между собой';
   full.querySelector('p').textContent='Один разбор пяти методик с примерами для работы, общения и близких отношений.';
  }
  const main=document.createElement('div'),side=document.createElement('div');
  main.className='sm-main';side.className='sm-main sm-summary';
  main.append(methodsPanel);
  if(canImport){
   info.classList.add('sm-import');
   if(account)main.prepend(info);
   else main.append(info);
  }
  main.append(rec);
  side.append(full);
  // Stack each column independently so opening a history entry cannot move the reports.
  if(account){
   main.append(library.querySelector('#reports'));
   side.append(library.querySelector('#history'));
   library.remove();
  }
  layout.before(map);
  layout.classList.add('sm-dashboard');
  layout.replaceChildren(main,side);
  root.querySelector('.more')?.remove();
  return;
 }
}

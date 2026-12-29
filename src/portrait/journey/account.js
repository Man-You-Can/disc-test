// Runs in mountPortrait.render. Reuse the account's own data, chart bindings,
// import consent, orders and downloads. The original timeline is the fallback.
if(window.smAccount){
 const J=T.j,layout=root.querySelector('.route-layout');
 const methodsPanel=layout.querySelector('#methods'),rec=layout.querySelector('.choose-topic');
 const full=layout.querySelector('#full'),library=root.querySelector('.library');
 let map=document.createElement('div');
 map.className='sm-trail';
 const ordered=k=>account?.orders.some(o=>o.source===({disc:'disc',bf:'bigfive',career:'career',at:'attachment'})[k]);
 const localPath=x=>{
  const target={disc:'../#last',bf:'../big-five/#last',tp:'../temperament/#result',career:'../career-test/#result'}[x.kind];
  return target&&!x.derived&&matchesLocal(x,local)?target:'';
 };
 const reveal=(id,k)=>{
  if(Object.hasOwn(combined,k)){
   location.hash='result-'+k;
   return true;
  }
  if(awaiting(k)){location.hash='import';return true}
  return false;
 };
 const settings=account?.preferences;
 const mapOptions={
  settingsAvatar:settings&&(settings.avatar!=='letters'||fullName(settings))?portraitAvatar(settings.avatar,settings):null,
  onSettings(){
   location.hash='settings';
   if(!account)login();
  },
  preferred:account?.preferences?.focus?next:null,profile:combined,historyRows:rows,openSaved:reveal,
  paidKinds:account?.orders.filter(o=>o.until).map(o=>o.source)||[]};
 let setReports=window.smAccount(map,mapOptions);
 if(map.dataset.ready){
  lastCount=count;
  const title=root.querySelector('.page-title'),info=root.querySelector('#import');
  title.querySelector('h1').textContent=T.title;
  if(account)title.querySelector('.shortcuts').insertAdjacentHTML('afterbegin','<a href="#history">'+icon('history',17)+esc(T.history)+'</a>');
  // Keep the original DISC graph and its bound controls when the timeline becomes a list.
  const graph=document.createElement('div');
  if(p.disc){
   const original=methodsPanel.querySelector('#step-disc');
   graph.id='step-disc';
   original.querySelector('summary').remove();
   graph.append(...original.childNodes);
  }
  function reading(x){
   // Older records may have totals only. Never invent answer pairs, a checkout
   // code or a hidden curve. Encrypted records use their dedicated unlock flow.
   const k=x.kind;
   const panel=document.createElement('section');
   panel.className='sm-current panel';
   panel.innerHTML='<div class="sm-details-head">'+date(x.at)+(x.derived?' · '+esc(T.derived):'')+'</div>';
   if(records.extra(k)){
    const href=window.smTestPaths?.[k];
    panel.insertAdjacentHTML('beforeend',records.show(x)+(href?'<a href="'+esc(href)+'">'+esc(T.again)+' '+T.arrow+'</a>':''));
   }else{
    const report=freeReading(M,T,x,journeyCopy);
    if(k==='disc'){
     panel.append(graph);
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
     (jump?'<a data-checkout="'+k+'" href="'+jump+'">'+esc(T.resultPage)+' '+T.arrow+'</a>':'')+'</div>'+
     report.sections.map(([head,...lines])=>'<section class="sm-reading"><h3>'+esc(head)+'</h3>'+lines.map(s=>'<p>'+esc(s)+'</p>').join('')+'</section>').join('')+
     (report.note?'<small>'+esc(report.note)+'</small>':'')+'<div class="sm-links">'+related+'</div>');
   }
   return panel;
  }
  const done=path.filter(k=>p[k]).concat(Object.keys(extra));
  const resultRows=done.map(k=>{
   const x=combined[k],extended=records.extra(k);
   const meta=x.derived?T.derived:date(x.at);
   const lead=extended?'':freeReading(M,T,x,journeyCopy).title;
   const glyph=extended?icon(k==='anxiety'?'lock':'check',21):chart(x);
   return '<a class="sm-result-row" href="#result-'+k+'">'+
    '<span class="sm-glyph">'+glyph+'</span><span class="sm-label"><strong>'+esc(resultName(k))+'</strong> <small>'+esc(meta)+'</small>'+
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
    '<span class="sm-label"><strong>'+esc(resultName(k))+'</strong><span>'+esc(hint)+'</span></span>'+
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
    const k=a.hash.slice(6);
    if(combined[k])a.href='#result-'+k;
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
   const updateMap=window.smAccount(replacement,mapOptions);
   if(replacement.dataset.ready){
    // Let WebKit resolve the reordered rows before swapping the map above them.
    // Otherwise its scroll anchor can jump by the full height of the map.
    void map.offsetHeight;
    map.replaceWith(replacement);
    map=replacement;
    setReports=updateMap;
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
  // Keep history in the summary column so it cannot move the results list.
  if(account)side.append(library.querySelector('#history'));
  const reportList=library.querySelector('#reports');
  reportList.querySelector('h2').remove();
  library.remove();
  layout.before(map);
  layout.classList.add('sm-dashboard');
  layout.replaceChildren(main,side);
  root.querySelector('.more')?.remove();

  // Keep the route mounted so returning also preserves open history entries,
  // the selected topic, and the map position. Only test kinds go in the URL.
  const screen=document.createElement('section');
  screen.className='report-screen';
  let listScroll=0,origin;
  changeReport=(initial=false)=>{
   const hash=location.hash,kind=hash.match(/^#result-([a-z]+)$/)?.[1];
   const item=kind&&Object.hasOwn(combined,kind)?combined[kind]:null;
   const active=hash==='#reports'||!!kind;
   if(!viewKind&&active&&!initial){
    routeScroll=window.scrollY;
    origin=document.activeElement;
    listScroll=0;
   }
   if(viewKind==='reports')listScroll=window.scrollY;
   if(viewKind){
    document.querySelectorAll('.dp-reader').forEach(el=>{el.close();el.remove()});
    if(dialog.open)dialog.close();
   }
   viewKind=active?item?.kind||'reports':'';
   title.hidden=layout.hidden=active;
   if(info&&!canImport)info.hidden=active;
   setReports(active);
   if(!active){
    screen.remove();
    document.title=originalTitle;
    const target=['#history','#methods','#import','#full'].includes(hash)&&root.querySelector(hash);
    if(target)target.scrollIntoView({block:'start'});
    else{
     if(origin?.isConnected)origin.focus({preventScroll:true});
     window.scrollTo({top:routeScroll,behavior:'instant'});
    }
    return;
   }
   const heading=item?resultName(item.kind):T.reports;
   const back=item?'#reports':'#home';
   document.title=heading+' · '+T.title+' · Selfmio';
   screen.innerHTML='<header class="pref-header"><a class="profile-back" href="'+back+'">'+icon('right',17)+
    esc(item?T.allReports:J.route)+'</a><span aria-hidden="true">/</span><h1 tabindex="-1">'+esc(heading)+'</h1>'+
    (item?'<a class="report-route" href="#home">'+icon('flag',17)+esc(J.route)+'</a>':'')+'</header>';
   screen.append(item?reading(item):reportList);
   if(!screen.isConnected)layout.before(screen);
   if(!initial)screen.querySelector('h1').focus({preventScroll:true});
   window.scrollTo({top:item?0:listScroll,behavior:'instant'});
  };
  if(location.hash==='#reports'||/^#result-[a-z]+$/.test(location.hash))changeReport(true);
  return;
 }
}

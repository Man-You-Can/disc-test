// Runs in mountPortrait.render so all existing login, order, matching,
// credit and free PDF actions keep their original data and event handlers.
if(window.smAccount){
 const J=T.j;
 const layout=root.querySelector('.route-layout');
 const methodsPanel=layout.querySelector('.timeline');
 const rec=layout.querySelector('.choose-topic');
 const full=layout.querySelector('#full');
 const map=document.createElement('div'),side=document.createElement('aside');
 map.className='sm-trail';side.className='sm-aside';
 side.setAttribute('aria-label',T.myTests);
 const main=document.createElement('div');main.className='sm-main';
 const featured=document.createElement('section');featured.className='sm-current panel';
 const extra={};
 for(const x of rows)if(records.extra(x.kind)&&(!extra[x.kind]||extra[x.kind].at<x.at))extra[x.kind]=x;
 const combined={...p,...extra};
 const selected=Object.values(combined).filter(x=>!x.derived).sort((a,b)=>b.at-a.at)[0];
 function showSaved(x){
  const k=x.kind;
  if(records.extra(k)){
   const t=T.records.tests[k],path=window.smTestPaths?.[k];
   featured.innerHTML='<div class="eyebrow">'+esc(t[0])+' · '+date(x.at)+'</div>'+records.show(x)+
    (path?'<div class="sm-bar"><a href="'+esc(path)+'">'+esc(T.again)+' '+T.arrow+'</a></div>':'');
   return;
  }
  const report=freeReading(M,T,x,journeyCopy);
  const localMatch=matchesLocal(x,local);
  const detailsPath={disc:'../#last',bf:'../big-five/#last',tp:'../temperament/#result',career:'../career-test/#result'}[k];
  const jump=localMatch&&detailsPath?'<a class="btn" data-checkout="'+k+'" href="'+detailsPath+'">'+esc(J.openScore)+' '+esc(M.titles[k])+'</a>':'';
  const related=k==='disc'?'<a href="../pair/">'+esc(J.paidPair)+'</a><a href="../business/team/">'+esc(J.team)+'</a>':
   k==='bf'?'<a href="../big-five/duo/">'+esc(J.duo)+'</a><a href="../big-five/development-plan/">'+esc(J.plan)+'</a>':'';
  const title=esc(report.title),lead=esc(report.intro);
  featured.innerHTML='<div class="eyebrow">'+esc(M.titles[k])+' · '+date(x.at)+'</div><h2>'+title+'</h2>'+
   '<p class="sm-lead">'+lead+'</p><div class="sm-bar">'+jump+reportLink(x)+'</div>'+
   '<details><summary>'+esc(J.scales)+'</summary>'+details(x)+'</details>'+
   '<div class="sm-links">'+related+'</div><div class="sm-bar">'+freeButton(x,'free:'+k)+'</div>';
 }
 if(selected)showSaved(selected);
 const reveal=(id,k,fromList)=>{
  if(!Object.hasOwn(combined,k)){
   if(account&&available.some(x=>x.kind===k)){
    root.querySelector('#import').scrollIntoView({block:'start'});
    return true;
   }
   return false;
  }
  if(k==='disc'){
   // The full result page reads disc.last. Another tab may have replaced it.
   if(fromList&&matchesLocal(combined[k],read()))return false;
   openStep(methodsPanel.querySelector('#step-disc'));return true;
  }
  if(matchesLocal(combined[k],local)&&['bf','career','tp'].includes(k))return false;
  showSaved(combined[k]);featured.scrollIntoView({block:'start'});return true;
 };
 // The signed-in map reflects saved results. Pending imports stay on this device.
 window.smAccount(map,{profile:combined,historyRows:rows,sidebar:side,openSaved:reveal,paidKinds:account?.orders.filter(o=>o.until).map(o=>o.source)||[]});
 if(map.dataset.ready){
  // The account remains usable without the map script or when scripts are cached across a release.
  layout.before(map);
  const info=root.querySelector('#import');
  if(canImport&&(account||selected)){
   info.classList.add('sm-import');
   if(account)main.append(info);
   else{
    // Keep the guest's featured result above the save prompt.
    const sourceText=info.querySelector('.source').firstChild;
    if(sourceText?.nodeType===Node.TEXT_NODE)sourceText.remove();
   }
  }
  const ring=layout.querySelector('.ring');
  methodsPanel.querySelector('h2').textContent=T.lang==='ru'?'Разделы полного портрета':T.full+' · '+T.myTests;
  methodsPanel.querySelector('.row a').replaceWith(ring);
  if(selected)main.append(featured);
  if(selected&&canImport&&!account)main.append(info);
  main.prepend(methodsPanel);
  main.append(rec,full);
  // Keep the two desktop stacks independent. The same panels stay in reading order on narrow screens.
  const library=root.querySelector('.library');
  const primary=document.createElement('div'),secondary=document.createElement('div');
  primary.className=secondary.className='sm-column';
  primary.append(main,library.querySelector('#reports'));
  secondary.append(side,...library.children);
  layout.replaceChildren(primary,secondary);
  library.remove();
  root.querySelector('.more')?.remove();
  if(/^#result-[a-z]+$/.test(location.hash)){
   const k=location.hash.slice(8);
   if(k==='disc'&&combined.disc){
    requestAnimationFrame(()=>openStep(methodsPanel.querySelector('#step-disc')));
   }else if(Object.hasOwn(combined,k)){
    showSaved(combined[k]);requestAnimationFrame(()=>featured.scrollIntoView({block:'start'}));
   }
   history.replaceState(null,'',location.pathname);
  }
  lastCount=count;
  return;
 }
}

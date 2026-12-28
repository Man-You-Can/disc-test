// Runs in mountPortrait.render so all existing login, order, matching,
// credit and free PDF actions keep their original data and event handlers.
if(window.smAccount){
 const layout=root.querySelector('.route-layout');
 const methodsPanel=layout.querySelector('.timeline');
 const rec=layout.querySelector('.choose-topic');
 const full=layout.querySelector('#full');
 const map=document.createElement('div'),side=document.createElement('aside');
 map.className='sm-trail';side.className='sm-aside';
 side.setAttribute('aria-label','Тесты по вершинам');
 const main=document.createElement('div');main.className='sm-main';
 const featured=document.createElement('section');featured.className='sm-current panel';
 const selected=Object.values(p).filter(x=>!x.derived).sort((a,b)=>b.at-a.at)[0];
 function showSaved(x){
  const k=x.kind,report=freeReading(M,T,x,journeyCopy);
  const localMatch=matchesLocal(x,local);
  const detailsPath={disc:'../#last',bf:'../big-five/#last',tp:'../temperament/#result',career:'../career-test/#result'}[k];
  const jump=localMatch&&detailsPath?'<a class="btn" data-checkout="'+k+'" href="'+detailsPath+'">Открыть результат '+esc(M.titles[k])+'</a>':'';
  const related=k==='disc'?'<a href="../pair/">DISC на двоих</a><a href="../business/team/">DISC для команды</a>':
   k==='bf'?'<a href="../big-five/duo/">Big Five на двоих</a><a href="../big-five/development-plan/">План развития</a>':'';
  const title=esc(report.title),lead=esc(report.intro);
  featured.innerHTML='<div class="eyebrow">'+esc(M.titles[k])+' · '+date(x.at)+'</div><h2>'+title+'</h2>'+
   '<p class="sm-lead">'+lead+'</p><div class="sm-bar">'+jump+reportLink(x)+'</div>'+
   '<details><summary>Показатели по шкалам</summary>'+details(x)+'</details>'+
   '<div class="sm-links">'+related+'</div><div class="sm-bar">'+freeButton(x,'free:'+k)+'</div>';
 }
 if(selected)showSaved(selected);
 const reveal=(id,k)=>{
  if(!Object.hasOwn(p,k)){
   if(account&&available.some(x=>x.kind===k)){
    root.querySelector('#import').scrollIntoView({block:'start'});
    return true;
   }
   return false;
  }
  if(matchesLocal(p[k],local)&&['disc','bf','career','tp'].includes(k))return false;
  showSaved(p[k]);featured.scrollIntoView({block:'start'});return true;
 };
 // Show locally completed steps too, but never mix their scores into account reports.
 const visible=account?{...M.combine(available),...p}:p;
 window.smAccount(map,{profile:visible,sidebar:side,openSaved:reveal,paidKinds:account?.orders.filter(o=>o.until).map(o=>o.source)||[]});
 if(map.dataset.ready){
  // The account remains usable without the map script or when scripts are cached across a release.
  layout.before(map);
  const info=root.querySelector('#import');
  if(selected&&canImport&&!account){
   // The featured result and its existing order link stay above import details.
   info.classList.add('sm-import');
   const sourceText=info.querySelector('.source').firstChild;
   if(sourceText?.nodeType===Node.TEXT_NODE)sourceText.remove();
  }
  const ring=layout.querySelector('.ring');
  methodsPanel.querySelector('h2').textContent='Разделы полного портрета';
  methodsPanel.querySelector('.row a').replaceWith(ring);
  if(selected)main.append(featured);
  if(selected&&canImport&&!account)main.append(info);
  main.append(rec,full,methodsPanel);
  layout.replaceChildren(main,side);
  root.querySelector('.more')?.remove();
  lastCount=count;
  return;
 }
}

// Из ссылки рассылки: фрагмент убираем до загрузки счётчиков. В аналитику письма
// не передаются ни ответы, ни профиль, ни код результата, ни контактные данные.
var bfInvite = (function(){
  var re=/^#bm=([A-Za-z0-9_-]{32})$/, m=re.exec(location.hash), key='disc.bfInvite';
  var tag, params=new URLSearchParams(location.search);
  if(m) {
    try{ history.replaceState(null,'',location.pathname+location.search); }
    catch(e){ location.replace(location.pathname+location.search); return; }
  }
  function forget(){ tag=null; try{ sessionStorage.removeItem(key); }catch(e){} }
  function allowed(){
    var st=lsGet('disc.consent'), mode=(window.DISC_ANALYTICS||{}).mode;
    try{ if(localStorage.getItem('disc.nostat')==='1')return false; }catch(e){return false}
    return st!=='essential' && (mode==='always'||st==='analytics');
  }
  if(m) {
    forget();
    if(params.get('utm_campaign')==='bf-invite' && params.get('src')==='bfmail')
      tag={t:m[1],until:Date.now()+7*86400000};
  } else if(params.has('yclid') || (params.has('src') && params.get('src')!=='bfmail') ||
            (params.has('utm_campaign') && params.get('utm_campaign')!=='bf-invite')) {
    forget();
  } else {
    try{tag=JSON.parse(sessionStorage.getItem(key))}catch(e){}
  }
  if(!tag || !/^[A-Za-z0-9_-]{32}$/.test(tag.t) || !allowed()){ forget(); return; }
  try{sessionStorage.setItem(key,JSON.stringify(tag))}catch(e){}
  function current(){
    if(!tag || !(Date.now()<tag.until) || !allowed()){ forget(); return; }
    return tag.t;
  }
  function signal(event){
    var t=current();
    if(!t)return;
    try{
      fetch('https://api.disc-test.org/bf-mail/event',{method:'POST',keepalive:true,
        credentials:'omit',referrerPolicy:'no-referrer',body:JSON.stringify({t:t,event:event})}).catch(function(){});
    }catch(e){}
  }
  // HTTP-проверки ссылок не считаем посещением. Ждём действия на видимой странице.
  function activity(e){
    if(!e.isTrusted || document.visibilityState!=='visible')return;
    ['pointerdown','keydown','wheel','touchstart'].forEach(function(k){document.removeEventListener(k,activity,true)});
    signal('visit');
  }
  if(m)['pointerdown','keydown','wheel','touchstart'].forEach(function(k){document.addEventListener(k,activity,{capture:true,passive:true})});
  return {signal:signal,current:current};
})();

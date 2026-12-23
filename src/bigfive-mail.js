// The invitation key is a fragment, never a request parameter. Strip it before analytics.
var bfInvite = (function(){
  var m=/^#bm=([A-Za-z0-9_-]{32})$/.exec(location.hash), key='disc.bfInvite';
  var tag, params=new URLSearchParams(location.search);
  if(m) {
    try{ history.replaceState(null,'',location.pathname+location.search); }
    catch(e){ location.replace(location.pathname+location.search); return; }
  }
  function forget(){ tag=null; try{ sessionStorage.removeItem(key); }catch(e){} }
  function save(){ try{sessionStorage.setItem(key,JSON.stringify(tag))}catch(e){} }
  function allowed(){
    var st=lsGet('disc.consent'), mode=(window.DISC_ANALYTICS||{}).mode;
    try{ if(localStorage.getItem('disc.nostat')==='1')return false; }catch(e){return false}
    return st!=='essential' && (mode==='always'||st==='analytics');
  }
  var other=params.has('yclid') || (params.has('src') && params.get('src')!=='bfmail') ||
            (params.has('utm_campaign') && params.get('utm_campaign')!=='bf-invite');
  if(m || other)forget();
  if(other || !allowed()){ forget(); return; }
  if(m) {
    tag={t:m[1],until:Date.now()+7*86400000};
    // Old redirects have already counted the click. A new landing gets a new ID,
    // shared by both API hosts, subsequent events and refreshes of this tab.
    if(params.get('utm_content')!=='button'){
      try{
        tag.id=Array.from(crypto.getRandomValues(new Uint8Array(16)),function(b){return ('0'+b.toString(16)).slice(-2)}).join('');
      }catch(e){return}
    }
    save();
  } else {
    try{tag=JSON.parse(sessionStorage.getItem(key))}catch(e){}
  }
  function current(){
    if(!tag || !/^[A-Za-z0-9_-]{32}$/.test(tag.t) || !(Date.now()<tag.until) || !allowed()){ forget(); return; }
    return tag.t;
  }
  if(!current())return;
  var hosts=['https://api2.disc-test.org','https://api1.disc-test.org'], preferred=0;
  function signal(event){
    var t=current();
    if(!t || !window.fetch)return;
    var body=JSON.stringify({t:t,event:event,id:tag.id});
    function send(index,attempt){
      if(current()!==t)return;
      var ctrl=window.AbortController?new AbortController():null, done=false;
      var timer=setTimeout(function(){ if(ctrl)ctrl.abort(); finish(false); },2500);
      function finish(ok,stop){
        if(done)return;
        done=true;clearTimeout(timer);
        if(current()!==t)return;
        if(ok){
          preferred=index;
          if(tag.id && !tag.ack){tag.ack=true;save()}
        }else if(!stop && attempt===0)send(1-index,1);
        else if(!stop && attempt===1)setTimeout(function(){send(1-index,2)},5000);
      }
      try{
        fetch(hosts[index]+'/bf-mail/event',{method:'POST',keepalive:true,body:body,
          credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl?ctrl.signal:undefined})
          .then(function(r){finish(r.ok,r.status===400 || r.status===429)},function(){finish(false)});
      }catch(e){finish(false)}
    }
    send(preferred,0);
  }
  function landing(){
    if(!current() || !tag.id || tag.ack)return;
    if(document.prerendering){document.addEventListener('prerenderingchange',landing,{once:true});return}
    signal('click');
  }
  landing();
  // Only an action on a visible page counts as an active visit.
  function activity(e){
    if(!e.isTrusted || document.visibilityState!=='visible')return;
    ['pointerdown','keydown','wheel','touchstart'].forEach(function(k){document.removeEventListener(k,activity,true)});
    signal('visit');
  }
  if(m)['pointerdown','keydown','wheel','touchstart'].forEach(function(k){document.addEventListener(k,activity,{capture:true,passive:true})});
  return {signal:signal,current:current};
})();

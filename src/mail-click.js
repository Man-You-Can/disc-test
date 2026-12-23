// The report opens locally. Never send its code or keep the mail tag in browser history.
(function(){
  var m=/^#(r=DISC1\.[A-Za-z0-9_-]+)&ml=([A-Za-z0-9_-]{22})$/.exec(location.hash);
  if(!m)return;
  try{history.replaceState(null,'',location.pathname+location.search+'#'+m[1])}catch(e){return}
  function allowed(){
    try{
      var consent=lsGet('disc.consent');
      return localStorage.getItem('disc.nostat')!=='1' && consent!=='essential' &&
        ((window.DISC_ANALYTICS||{}).mode==='always'||consent==='analytics');
    }catch(e){return false}
  }
  function landing(){
    if(!allowed()||!window.fetch)return;
    var id;
    try{
      id=Array.from(crypto.getRandomValues(new Uint8Array(16)),function(b){return ('0'+b.toString(16)).slice(-2)}).join('');
    }catch(e){return}
    var body=JSON.stringify({t:m[2],id:id});
    function send(attempt){
      if(!allowed())return;
      var ctrl=window.AbortController?new AbortController():null, done=false;
      var timer=setTimeout(function(){if(ctrl)ctrl.abort();finish(false)},2500);
      function finish(ok){
        if(done)return;
        done=true;clearTimeout(timer);
        if(ok)return;
        if(!attempt)send(1);
        else if(attempt===1)setTimeout(function(){send(2)},5000);
      }
      var host=attempt===1?'https://api1.disc-test.org':'https://api2.disc-test.org';
      try{
        fetch(host+'/pay/mail-click',{method:'POST',keepalive:true,body:body,credentials:'omit',
          redirect:'error',referrerPolicy:'no-referrer',signal:ctrl?ctrl.signal:undefined})
          .then(function(r){finish(r.status===204 || r.status===400 || r.status===429)},function(){finish(false)});
      }catch(e){finish(false)}
    }
    send(0);
  }
  if(document.prerendering)document.addEventListener('prerenderingchange',landing,{once:true});
  else landing();
})();

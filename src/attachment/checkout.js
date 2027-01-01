function attachmentCheckout(cfg) {
  const T=cfg.labels, esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const endpoint = cfg?.endpoint;
  const live = endpoint && location.origin===new URL(cfg.site).origin && location.protocol==='https:';
  // Static copies and localhost previews must never submit a real order.
  const allowed = live || (endpoint && /^https?:$/.test(location.protocol) && new URL(endpoint,location.href).origin===location.origin);
  const number = /^AT-[A-Z0-9-]{4,40}$/;
  const storeKey = order=>'disc.attachment.order.'+order;
  const post = async (path, body)=>{
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),25000);
    try {
      const r=await fetch(endpoint+path,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        body:JSON.stringify(body),signal:controller.signal});
      return await r.json();
    } finally { clearTimeout(timer); }
  };
  const form=`<form id="ct-payment" class="ym-hide-content ym-disable-keys" method="post">
    <label>${esc(T.t36)}<input id="ct-name" dir="auto" autocomplete="name" maxlength="60" placeholder="${esc(T.t50)}"></label>
    <label>${esc(T.t37)}<input id="ct-email" type="email" dir="ltr" autocomplete="email" required maxlength="64" inputmode="email" spellcheck="false"></label>
    <label>${esc(T.t38)}<input id="ct-email-again" type="email" dir="ltr" autocomplete="off" required maxlength="64" inputmode="email" spellcheck="false"></label>
    <label class="ct-accept"><input type="checkbox" id="ct-consent" required>
    <span>${esc(T.t39)} <a href="../consent/#attachment" target="_blank" rel="noopener">${esc(T.consentLink)}</a> · <a href="../privacy/#attachment" target="_blank" rel="noopener">${esc(T.t40)}</a></span></label>
    <p>${esc(T.t41)} <a href="../offer/#attachment" target="_blank" rel="noopener">${esc(T.t42)}</a> · <a href="../refund/#attachment" target="_blank" rel="noopener">${esc(T.t43)}</a></p>
    <button class="ct-primary" type="submit" id="ct-submit">${esc(T.t44)}</button>
    <p role="alert" id="ct-problem"></p>
    <button type="button" class="ct-link" hidden id="ct-retry-price">${esc(T.t48)}</button>
    <p>${esc(T.t45)}</p>
  </form>`;

  function bind(area, data, t, price, track) {
    const get=key=>area.querySelector('#ct-'+key);
    function fillAccountName(field){
      if(!field||field.value)return;
      let edited=false,filled='';
      field.addEventListener('input',()=>{edited=true});
      const reset=()=>{edited=true;if(filled&&field.value===filled)field.value=''};
      window.addEventListener('storage',e=>{if(e.key==='disc.portrait.changed')reset()});
      window.addEventListener('pagehide',reset,{once:true});
      fetch('https://api.disc-test.org/pay/portrait/report-name',{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionMode:'cookie'}),signal:window.AbortSignal?.timeout?.(6000)})
        .then(r=>r.json()).then(data=>{
          if(!edited&&field.isConnected&&!field.value&&data.ok&&data.name&&data.name.length<=field.maxLength){
            field.value=filled=data.name;
          }
        }).catch(()=>{});
    }
    if(live)fillAccountName(get('name'));
    const order=get('order'), submit=get('submit'), problem=get('problem'), f=get('payment');
    let shown=0, busy=false, corrected=null, leaving=false;
    const retryPrice=get('retry-price');
    const paint=()=>{
      if (!f.isConnected || busy) return;
      const n=allowed && discPriceNow();
      const regular=n?.regular || cfg.regular;
      const discounted=(!allowed || discOffer.on===true) && Date.now()<data.completed+(n?.minutes||cfg.minutes)*60000;
      const offer=n?.offer ?? cfg.price;
      shown=corrected ?? (discounted && offer>0 && offer<regular ? offer : regular);
      get('buy').firstChild.textContent=t.buy.replace('{price}',price(shown));
      area.querySelector('.ct-price-hint').hidden=shown>=regular;
      area.querySelector('.ct-price-hint s').textContent=price(regular);
      order.querySelector('.ct-total strong').textContent=price(shown);
      submit.textContent=T.t0.replace('{price}',price(shown));
      if (allowed) {
        const ready=!!n && (cfg.lang==='ru' ? discOffer.data?.attachmentReport : discOffer.data?.attachmentReportIntl)===true;
        submit.disabled=!ready || leaving;
        if (!ready) submit.textContent=T.t1;
        if (discOffer.data && !ready) problem.textContent=T.t2;
        retryPrice.hidden=!!n || discOffer.on!==false;
        if (!retryPrice.hidden) problem.textContent=T.t3;
        else if (ready && problem.textContent===T.t3) problem.textContent='';
      }
    };
    paint();
    if (allowed) {
      // Answers live in this tab only. Retry the price request without reloading the page.
      retryPrice.onclick=()=>{
        if (busy || leaving || retryPrice.hidden) return;
        retryPrice.hidden=true;
        problem.textContent='';
        discOfferRefresh(endpoint+'/offer',paint);
      };
      discOffer(endpoint+'/offer',paint);
    }
    else {
      submit.disabled=true;
      problem.textContent=T.t4;
    }
    order.addEventListener('toggle',paint);

    if (allowed) f.oninput=()=>{if (!submit.disabled) problem.textContent='';};
    f.onsubmit=async ev=>{
      ev.preventDefault();
      if (busy || leaving || !allowed || submit.disabled) return;
      const name=get('name').value.trim().normalize('NFC').replace(/\s+/g,' '), email=get('email').value.trim();
      if (name && !/^\p{L}[\p{L}\p{M} .'’-]{0,59}$/u.test(name)) {
        get('name').focus(); problem.textContent=T.t5; return;
      }
      if (email.toLowerCase()!==get('email-again').value.trim().toLowerCase()) {
        get('email-again').focus(); problem.textContent=T.t6; return;
      }
      if (!get('consent').checked) return;
      const proof=window.discReportProof?.(true);
      if (!proof) {problem.textContent=T.t7;return;}
      if (!data.current()) {problem.textContent=T.t8;return;}
      busy=true; submit.disabled=true; problem.textContent='';
      submit.textContent=T.t9;
      try {
        const body={lang:cfg.lang,from:'result',email,name,code:data.code,price:shown,proof,consent:true};
        const j=await post('/attachment/order',window.discOrderAttribution?.(body)||body);
        if (!j.ok) {
          if (['offer expired','offer off','price'].includes(j.error) && j.price>0) {
            corrected=+j.price;
            problem.textContent=T.t10;
          } else {
            problem.textContent=({
              'bad email':T.t11, 'bad name':T.t12,
              'bad code':T.t13,
              'too many':T.t14,
              pending:T.t15,
              'pay disabled':T.t16
            })[j.error] || T.t17;
          }
          return;
        }
        if (!number.test(j.order) || !/^[a-zA-Z0-9_-]{24}$/.test(j.key)) throw Error();
        const to=j.paid ? new URL('?order='+j.order,location.href) : new URL(j.url);
        if (live ? to.protocol!=='https:' : to.origin!==location.origin) throw Error();
        localStorage.setItem(storeKey(j.order), JSON.stringify({key:j.key,at:Date.now()}));
        track('report-order');
        location.assign(to.href);
        leaving=true;
        window.addEventListener('pageshow',()=>{leaving=false;submit.disabled=false;paint();},{once:true});
        return;
      } catch {
        problem.textContent=T.t18;
      } finally {busy=false; if (!leaving) {submit.disabled=false;paint();}}
    };
  }
  function returned(screen, complete) {
    const params=new URLSearchParams(location.search), order=params.get('order');
    if (!number.test(order)) return false;
    screen(`<section class="ct-card ct-paid"><div class="ct-kicker">${esc(T.t46)} `+order+`</div>
      <h1>${esc(T.t47)}</h1><p role="status" id="ct-state"></p>
      <button type="button" class="ct-link" hidden id="ct-check">${esc(T.t48)}</button>
      <p><a href="../contact/">${esc(T.t49)}</a></p>
      <a class="ct-link ct-result-link" href="./`+(complete?'#result':'')+`">`+(complete?esc(T.t19):esc(T.t20))+`</a></section>`,'');
    const text=document.querySelector('#ct-state'), title=text.previousElementSibling, again=document.querySelector('#ct-check');
    let rec;
    try {
      rec=JSON.parse(localStorage.getItem(storeKey(order)));
      if (rec && Date.now()-rec.at>34*86400000) {localStorage.removeItem(storeKey(order));rec=null;}
    } catch {}
    if (!allowed || !rec?.key) {
      title.textContent=T.t21;
      text.textContent=T.t22;
      return true;
    }
    let timer, attempts=0, pending=false;
    const check=async()=>{
      if (pending || !text.isConnected) return;
      pending=true; clearTimeout(timer); again.hidden=true;
      try {
        const info=await post('/status',{order,key:rec.key,proof:window.discReportProof?.()});
        if (!info.ok) throw Error();
        const st=info.status;
        const messages={
          new:[T.t23,T.t24],
          paid:[T.t25,info.reportReady?T.t26:T.t27],
          sent:[T.t28,T.t29],
          refunded:[T.t30,T.t31],
          failed:[T.t32,T.t33]
        };
        [title.textContent,text.textContent]=messages[st];
        if (!['sent','paid'].includes(st) && text._reportBox) {text._reportBox.remove();text._reportBox=null;}
        window.discReportAction?.(text,info,order,rec.key,check);
        text._reportBox?.querySelector('button')?.classList.add('ct-primary');
        if (['new','paid'].includes(st)) {
          if (++attempts<18) timer=setTimeout(check,4000);
          else again.hidden=st==='paid' && !info.reportReady;
        }
      } catch {
        title.textContent=T.t34;
        text.textContent=T.t35;
        again.hidden=false;
      } finally {pending=false;}
    };
    again.onclick=check;
    check();
    return true;
  }
  return {form,bind,returned};
}

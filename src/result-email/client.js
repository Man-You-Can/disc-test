// Called once by the finish action of a first-party test. A saved result, a
// demonstration and payment recovery must not call this hook.
function mountResultEmail(t,css){
  'use strict';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const star='<span class="star" aria-hidden="true"> *</span>';
  const track=(test,event)=>{if(test==='anxiety')return;try{window.discTrack?.((test==='disc'?'':test+'-')+'estep-'+event)}catch{}};
  const first=text=>(String(text||'').trim().match(/^.*?[.!?。؟！](?=\s|$|[\u3040-\u9fff])/u)||[text])[0];
  const mark=s=>esc(s).replace(/PDF/,'<b>PDF</b>');
  const contact=resultContact(t.endpoint,t.version);
  window.resultEmailSaved=contact.remember;
  let active=false;
  window.resultEmailStep=function(test,values,show,intro='',discSend=null){
    if(active)return true;
    if(!Object.hasOwn(t.tests,test)||!window.HTMLDialogElement||!HTMLDialogElement.prototype.showModal)return false;
    const guide=test==='anxiety';
    const copy=guide?t.guide:t;
    const anchor=guide?'anxiety-email':'result-email';
    const link=(slug,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(t.home)+slug+'/#'+anchor+'">'+esc(text)+'</a>';
    if(test==='iq')intro=t.correct+' · '+values.reduce((a,b)=>a+b,0)+' / 24';
    const dialog=document.createElement('dialog');
    let id;
    try{
      id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      dialog.id='result-email';dialog.dir=t.dir;dialog.className='ym-hide-content';
      dialog.setAttribute('aria-labelledby','esTitle');
      dialog.innerHTML='<style>'+css+'</style><div class="frame"><div class="ehead">'+
        '<div class="brand"><span class="wordmark" dir="ltr">'+t.logo+'</span></div>'+
        '<div class="completed"><span aria-hidden="true">✓</span>'+esc(t.done)+'</div></div>'+
        '<h1 id="esTitle" tabindex="-1" autofocus class="etitle">'+esc(t.title)+'</h1>'+
        '<p class="hook"><strong class="es-test-name">'+esc(t.tests[test])+'</strong>'+esc(first(intro))+'</p>'+
        '<div class="card"><div class="heading"><div class="preview" aria-hidden="true">'+
        ['#c9453d','#d6961f','#3a9a69','#3b6fb6'].map((c,i)=>'<span style="--fill:'+c+';--w:'+([78,65,25,32][i])+'%"></span>').join('')+
        '</div><p>'+mark(copy.offer)+'</p></div><form id="esForm" novalidate autocomplete="on">'+
        '<label for="esEm" class="field">'+esc(t.email)+star+'</label>'+
        '<input type="email" name="email" dir="ltr" class="ym-disable-keys" id="esEm" autocomplete="email" inputmode="email" maxlength="120" placeholder="name@example.com" aria-describedby="esHint" required>'+
        '<p id="esHint" class="hint">'+esc(test==='disc'?t.stored:copy.transmit)+' '+link('privacy',t.more)+'</p>'+
        '<label class="es-consent pd"><input id="esPd" name="consent" type="checkbox" required><span>'+link('consent',t.pd)+star+'</span></label>'+
        (t.newsletter?'<label class="es-consent sub"><input id="esSub" name="subscribe" type="checkbox"><span>'+esc(t.sub)+'</span></label>':'')+
        '<div class="err" role="alert"></div><button class="primary" type="submit">'+esc(t.send)+'</button></form>'+
        '<button type="button" class="skip" id="esSkip">'+esc(t.skip)+'</button></div></div>';
      const find=s=>dialog.querySelector(s),form=find('form'),email=find('#esEm'),pd=find('#esPd'),sub=find('#esSub'),send=find('.primary'),skip=find('#esSkip'),error=find('.err');
      let busy=false,closed=false;
      const binding=contact.bind(email,pd,sub);
      function reveal(action,callback){
        if(closed)return;
        closed=true;active=false;binding.close();
        dialog.close();dialog.remove();
        track(test,action);callback();
      }
      function leave(){reveal(busy?'open':'skip',show)}
      skip.onclick=leave;
      dialog.oncancel=e=>{e.preventDefault();leave()};
      function waiting(on){
        busy=on;
        [email,pd,sub,send].forEach(el=>{if(el)el.disabled=on});
        binding.sync();
        send.textContent=on?t.wait:t.send;
        skip.textContent=on?t.open:t.skip;
      }
      form.onsubmit=async e=>{
        e.preventDefault();
        if(busy||closed)return;
        error.textContent='';
        binding.sync();
        const to=email.value.trim(),subscribe=!!sub?.checked&&!sub.disabled;
        if(!/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]{2,}$/.test(to)||to.length>120){error.textContent=t.bad;email.focus();return}
        const ref=binding.reference();
        if(!ref&&!pd.checked){error.textContent=t.required;pd.focus();return}
        if(discSend&&!ref){reveal('send',()=>discSend(to,subscribe,t.version));return}
        waiting(true);
        const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),40000);
        try{
          if(discSend){
            const finish=await discSend(to,subscribe,t.version,ref);
            if(!closed)reveal('send',finish);
            return;
          }
          const res=await fetch(t.endpoint,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ctrl.signal,
            body:JSON.stringify({action:'testResult',token:t.token,test,lang:t.lang,requestId:id,to,...(guide?{}:{scores:values}),...(ref?{consentRef:ref}:{consent:true}),consentV:copy.version,subscribe})});
          const data=await res.json();
          if(!res.ok||!data.ok||!data.pdf)throw Error(data.error||'mail');
          contact.remember(to,subscribe&&data.subscribed===true,{id,test,lang:t.lang},data.consentRef);
          if(subscribe&&data.subscribed)track(test,'subscribe');
          if(!closed)reveal('send',show);
          const note=document.createElement('div');
          note.setAttribute('role','status');
          note.className='ym-hide-content';
          note.style.cssText='position:fixed;bottom:15px;left:50%;transform:translateX(-50%);background:#1b2735;color:white;max-width:90vw;width:max-content;padding:12px 18px;font:15px/1.4 Arial,sans-serif;overflow-wrap:anywhere;border-radius:10px;z-index:2147483640;pointer-events:none';
          note.textContent=copy.sent.replace('{email}',()=>to);
          document.body.append(note);setTimeout(()=>note.remove(),4500);
        }catch(err){
          if(!closed){
            waiting(false);
            if(ref&&err.message==='consent required'){
              binding.invalidate();error.textContent=t.required;pd.focus();return;
            }
            send.textContent=t.retry;
            error.textContent=t.failed.replace('{email}',()=>to);track(test,'error');
          }
        }finally{clearTimeout(timer)}
      };
      document.body.appendChild(dialog);dialog.showModal();active=true;
      track(test,'show');
      return true;
    }catch{dialog.remove();active=false;return false}
  };
}

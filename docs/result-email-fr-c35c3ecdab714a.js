(function(){
// Shared by all individual tests. A returning visitor may edit or clear the
// address. A saved address alone never proves a newsletter subscription.
function resultContact(endpoint,version){
  const validRef=s=>typeof s==='string'&&/^[1-9][0-9]{0,17}\.[a-f0-9]{64}$/.test(s);
  const key='selfmio.resultContact.v1', day=()=>Math.floor(Date.now()/86400000);
  const normalize=s=>typeof s==='string'?s.trim().toLowerCase():'';
  const address=s=>typeof s==='string'&&s.trim().length<=120&&/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]{2,}$/.test(s.trim())?s.trim():'';
  function get(k){try{return localStorage.getItem(k)}catch{return null}}
  function read(k){try{return JSON.parse(get(k))}catch{return null}}
  function save(v){try{localStorage.setItem(key,JSON.stringify(v))}catch{}}
  const signed=()=>get('selfmio.resume')==='1';
  const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),
    n=>n.toString(16).padStart(2,'0')).join('');
  const proof=code=>digest('selfmio:result-contact:v1:'+code);
  // DISC replaces disc.last before opening the dialog. Take the old record
  // once, before that happens. Never send its code, email or answers to check.
  const legacy=get(key)===null&&!signed()?read('disc.last'):null;
  function previous(){
    if(get(key)!==null){
      const v=read(key);
      if(!v)return {};
      if(!address(v.email)||!Number.isInteger(v.day)||Math.abs(day()-v.day)>365){save(null);return {}}
      return v;
    }
    const email=address(read('disc.who')?.email)||address(legacy?.sent&&legacy.email);
    if(!email)return {};
    return {email,day:day()};
  }
  async function migrate(v){
    if(get(key)!==null||!legacy?.subOk||normalize(legacy.email)!==normalize(v.email))return;
    if(!Array.isArray(legacy.m)||!Array.isArray(legacy.l)||!legacy.t)return;
    const r=legacy,raw=JSON.stringify({n:r.name,e:r.email||'',p:r.pos||'',t:r.t,m:r.m.join(''),l:r.l.join('')});
    const code='DISC1.'+btoa(unescape(encodeURIComponent(raw))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    v.proof=await proof(code);
    v.when=Math.floor(Date.parse(r.sent||r.subOk)/86400000);
    if(get(key)===null&&!signed())save(v);
  }
  let serial=0;
  async function remember(to,confirmed,source,consentRef){
    const email=address(to);
    if(!email||signed())return;
    const old=previous(),n=++serial;
    const v=normalize(old.email)===normalize(email)?{...old,email,day:day()}:{email,day:day()};
    if(validRef(consentRef))v.consentRef=consentRef;
    save(v);
    if(!confirmed)return;
    try{
      // Mirrors SUMMARY1 in result-email.js. This receipt never contains scores.
      const code=typeof source==='string'?source:'SUMMARY1.'+await digest([source.id,source.test,source.lang,normalize(email)].join('/'));
      const id=await proof(code);
      if(n===serial&&!signed()&&read(key)?.email===email)save({...v,proof:id,when:day()});
    }catch{} // No Web Crypto: offer the optional unchecked box.
  }
  function bind(email,pd,sub){
    const account=signed(),saved=account?{}:previous();
    let edited=false,closed=false,active='',granted='',ref='',last='';
    if(saved.email&&!email.value)email.value=saved.email;
    last=normalize(email.value);
    const ctrl=new AbortController();
    function sync(){
      const value=normalize(email.value);
      if(last!==value){
        pd.checked=false;
        if(sub)sub.checked=false;
      }
      last=value;
      const covered=!!ref&&value===granted;
      if(covered)pd.checked=false;
      pd.closest('label').hidden=covered;
      pd.required=!covered;
      pd.disabled=covered||email.disabled;
      if(!sub)return;
      const hidden=!!active&&value===active;
      if(hidden)sub.checked=false;
      sub.closest('label').hidden=hidden;
      sub.disabled=hidden||email.disabled;
    }
    function edit(){edited=true;sync()}
    email.addEventListener('input',edit);
    email.addEventListener('change',edit);
    function changed(e){
      if(e.key!==null&&e.key!=='selfmio.resume'&&e.key!==key)return;
      // Do not leave an account address in another tab after logout.
      if(e.key===key&&e.newValue!=='null'&&e.newValue!==null)return;
      ctrl.abort();active=granted=ref='';
      if(!edited)email.value='';
      pd.checked=false;
      if(sub)sub.checked=false;
      sync();
    }
    window.addEventListener('storage',changed);
    async function lookup(){
      const data={sessionMode:'cookie'};
      if(!account){
        if(!saved.email)return;
        if(validRef(saved.consentRef))data.consentRef=saved.consentRef;
        if(sub&&!saved.proof)await migrate(saved);
        if(sub&&/^[a-f0-9]{64}$/.test(saved.proof)&&Number.isInteger(saved.when)){
          data.proof=saved.proof;data.day=saved.when;
        }
        if(closed||(!data.proof&&!data.consentRef))return;
      }
      // Use the canonical API host for the account cookie. No test name,
      // address, answers or current result are sent in this request.
      const url=new URL('/pay/portrait/result-contact',new URL(endpoint,location.href));
      const response=await fetch(url,{method:'POST',credentials:account?'include':'omit',referrerPolicy:'no-referrer',
        cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal});
      if(!response.ok||closed)return;
      const info=await response.json();
      if(!info.ok||closed||ctrl.signal.aborted||email.disabled||signed()!==account)return;
      if(account&&info.guest===true){
        save(null);
        try{localStorage.removeItem('selfmio.resume')}catch{}
        return;
      }
      const target=address(account?info.email:saved.email);
      if(!target)return;
      if(account&&!edited&&!email.value&&!pd.checked&&!sub?.checked){email.value=target;last=normalize(target)}
      if(info.subscribed===true)active=normalize(target);
      if(info.consentV===version&&validRef(info.consentRef)&&(account||info.consentRef===saved.consentRef)){
        ref=info.consentRef;granted=normalize(target);
      }
      sync();
    }
    const timer=setTimeout(()=>ctrl.abort(),2500);
    lookup().catch(()=>{}).finally(()=>clearTimeout(timer));
    function invalidate(){
      ctrl.abort();ref=granted='';pd.checked=false;
      const v=read(key);
      if(!account&&v?.consentRef&&v.consentRef===saved.consentRef){delete v.consentRef;save(v)}
      sync();
    }
    return {sync,invalidate,reference:()=>granted===normalize(email.value)?ref:'',close(){closed=true;ctrl.abort();clearTimeout(timer);window.removeEventListener('storage',changed)}};
  }
  return {bind,remember};
}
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
mountResultEmail({"lang":"fr","dir":"ltr","brand":"Test DISC","title":"Votre résultat est prêt","done":"Test terminé","email":"Votre e-mail","offer":"Vous recevrez un PDF gratuit avec un graphique et un lien vers votre résultat.","stored":"Nous conservons votre adresse e-mail et votre résultat.","more":"En savoir plus","pd":"Je consens au traitement de mes données personnelles pour cette demande de PDF et les suivantes","sub":"Je souhaite recevoir des conseils, de nouveaux tests et des offres spéciales","send":"Voir mon résultat et recevoir le PDF","skip":"Voir le résultat sans indiquer mon adresse e-mail","open":"Voir le résultat","transmit":"Nous utiliserons votre e-mail et vos scores pour envoyer le rapport.","bad":"Indiquez une adresse e-mail valide","required":"Cochez la case de consentement au traitement des données personnelles : sans ce consentement, nous ne pouvons pas accepter vos données.","wait":"Préparation du PDF…","retry":"Renvoyer","failed":"L’e-mail n’a pas pu être envoyé à {email}.","sent":"Votre résultat a été envoyé à {email}.","version":"2027-01-01.1","logo":"\u003csvg aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" width=\"48\" height=\"48\" viewBox=\"0 0 48 48\">\u003cpath fill=\"#D65346\" d=\"M2 19C2 8.5 9.5 2 19 2H22V19Q22 22 19 22H2Z\"/>\u003ccircle fill=\"#E59C1B\" cx=\"36\" cy=\"12\" r=\"10\"/>\u003cpath fill=\"#30936A\" d=\"M2 26H19Q22 26 22 29V46H19C9.5 46 2 39.5 2 29Z\"/>\u003cpath fill=\"#3B6FB6\" d=\"M26 26H46C46 38 38 46 26 46Z\"/>\u003c/svg>Selfmio","correct":"Bonnes réponses","home":"/fr/","endpoint":"https://api.disc-test.org/","token":"kR7UiShTyG7Wws7t16NkgKN3","newsletter":true,"guide":{"version":"2027-01-01.1","offer":"Nous vous enverrons par e-mail un guide gratuit au format PDF qui présente les fourchettes de scores du GAD-7, ainsi qu’un lien vers des explications détaillées.","transmit":"Ni la demande ni l’e-mail ne contiennent vos réponses, votre score ou vos notes.","sent":"Guide envoyé à {email}."},"tests":{"disc":"Test DISC","bigfive":"Big Five","temperament":"Test de tempérament","career":"Test d’orientation professionnelle","attachment":"Test de style d’attachement","socionics":"Test de socionique","enneagram":"Ennéagramme","types":"16 types de personnalité","eq":"Intelligence émotionnelle","iq":"Test de QI","anxiety":"Test d’anxiété"}},"#result-email *{box-sizing:border-box}\n#result-email{color-scheme:light;--ink:#1b2027;--muted:#505b6b;--green:#146047;--line:#d9dde3;--paper:#f3f4f6;--surface:#fff;--link:#275b9a}\n#result-email{margin:0;color:var(--ink);background:var(--paper);font:16px/1.45 'Golos Text',Arial,sans-serif}\n#result-email .frame{width:min(100%,598px);margin:0 auto;padding:0 18px 26px}\n#result-email .ehead,#result-email .brand,#result-email .completed,#result-email .wordmark,#result-email .heading{display:flex;align-items:center}\n#result-email .ehead{justify-content:space-between;padding:21px 0;gap:8px}\n#result-email .brand{font-family:Unbounded,Arial,sans-serif;font-size:15px;letter-spacing:.015em;font-weight:500;gap:9px}\n#result-email .wordmark{font:600 16px/1.1 Unbounded,Arial,sans-serif;gap:.32em;letter-spacing:.06em}\n#result-email .wordmark svg{flex:none;width:1.35em;height:1.35em}\n#result-email .completed{gap:5px;font:13px 'Golos Text',Arial; color:var(--green)}\n#result-email .completed svg{height:16px;width:16px}\n#result-email .etitle{font:500 clamp(23px,6.6vw,32px)/1.2 Unbounded,Arial,sans-serif;margin:8px 0 12px;letter-spacing:-.02em}\n#result-email p{margin:0}\n#result-email .hook{font-size:clamp(17px,4.7vw,20px);line-height:1.36;letter-spacing:-.008em;text-wrap:pretty;margin:0 0 18px}\n#result-email .card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:22px;box-shadow:0 5px 16px -11px #1f31362b}\n#result-email .heading{gap:16px;line-height:1.43;font-size:16px;padding:0 0 17px;border-bottom:1px solid #e6e9ed;margin:0 0 15px}\n#result-email .heading b{font-weight:600}\n#result-email .preview{display:flex;flex-direction:column;justify-content:center;gap:5px;flex:none;width:52px;height:65px;padding:8px;background:#fff;box-shadow:0 3px 6px #1e273314,3px -3px 0 -1px #edf0f3,3px -3px 0 0 #d9dfe6;border:1px solid #cfd7e0;border-radius:5px}\n#result-email .preview:before{content:'PDF';font:500 8px Unbounded,Arial;letter-spacing:.03em}\n#result-email .preview span{border-radius:3px;height:3px;background:linear-gradient(to right,var(--fill) var(--w),#e8ebef var(--w))}\n#result-email input,#result-email button{font:inherit}\n#result-email input[type=email]{border:1px solid #adb8c3;border-radius:9px;background:var(--surface);width:100%;margin:5px 0 7px;padding:11px 12px;font-size:16px;height:48px;color:var(--ink)}\n#result-email input::placeholder{color:#727d8a}\n#result-email a{color:var(--link);text-decoration-thickness:1px;text-underline-offset:2px}\n#result-email .field{display:block;font-size:15px;font-weight:600}\n#result-email .hint{font-size:13px;line-height:1.35;color:var(--muted)}\n#result-email .es-consent{display:flex;align-items:flex-start;gap:10px;font-size:14px;cursor:pointer;line-height:1.38}\n#result-email input[type=checkbox]{flex:0 0 auto;margin:1px 0 0;width:20px;height:20px;accent-color:var(--green);cursor:pointer}\n#result-email .pd{margin:13px 0 12px}\n#result-email .sub{margin:0 0 17px}\n#result-email button{cursor:pointer}\n#result-email button:focus-visible,#result-email input:focus-visible,#result-email a:focus-visible{outline:3px solid #417fc0;outline-offset:3px}\n#result-email .primary{border:0;border-radius:10px;background:var(--ink);color:#fff;font-size:16px;line-height:1.2;padding:13px 6px;width:100%;min-height:50px;font-weight:600;letter-spacing:-.015em}\n#result-email .primary:hover{background:#303943}\n#result-email .skip{display:block;margin:4px auto -9px;background:none;border:0;text-underline-offset:3px;text-decoration:underline;color:var(--ink);padding:11px 0;font-size:15px;min-height:44px}\n#result-email [hidden]{display:none!important}\n@media (max-width:520px){\n#result-email .frame{padding:0 14px 18px}\n#result-email .ehead{padding:16px 1px 13px}#result-email .brand{font-size:14px}#result-email .completed{font-size:12px}\n#result-email .etitle{margin-top:5px;margin-bottom:9px}\n#result-email .hook{margin-bottom:14px}\n#result-email .card{padding:16px}\n#result-email .heading{gap:14px;padding-bottom:13px;margin-bottom:11px;font-size:15px;line-height:1.34}\n#result-email .preview{width:44px;height:57px;padding:6px;gap:4px}\n#result-email .es-consent{gap:9px}#result-email .pd{margin:12px 0 10px}\n#result-email .primary{font-size:clamp(14px,4.1vw,16px);min-height:48px}\n#result-email input[type=email]{height:46px}\n#result-email .skip{margin-bottom:-10px}\n}\n@media (max-width:360px){#result-email .card{padding:13px}#result-email .frame{padding:0 12px 16px}#result-email .ehead{padding-top:13px}#result-email .skip{font-size:14px}#result-email .hook{font-size:16px}}\n#result-email{position:fixed;inset:0;box-sizing:border-box;width:100%;height:100%;max-width:none;max-height:none;overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere;border:0;padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0);background:var(--paper);text-align:start}\n#result-email::backdrop{background:#f3f4f6}\n#result-email .brand{min-width:0;flex-wrap:wrap;line-height:1.4;letter-spacing:0}\n#result-email .completed{flex:none}\n#result-email .ehead{flex-wrap:wrap}\n#result-email .etitle{display:block;color:var(--ink);outline:0}\n#result-email .heading{display:flex}\n#result-email .card{margin:0;text-align:start}\n#result-email .es-consent{border:0;padding:0;font-weight:400;text-align:start;justify-content:flex-start}\n#result-email .pd span{min-width:0;text-wrap:pretty}\n#result-email .pd[hidden]+.sub{margin-top:13px}\n#result-email .hint{margin-bottom:13px}\n#result-email .sub{padding:0;background:none;border:0;color:inherit}\n#result-email .skip,#result-email .primary{white-space:normal;max-width:100%;font-family:inherit;text-align:center}\n#result-email input{font-family:inherit;min-width:0}\n#result-email .err,#result-email .star{color:#ae312c}\n#result-email .err{font-size:14px;margin-bottom:8px}\n#result-email .err:empty{display:none}\n#result-email .primary:disabled{opacity:.7;cursor:progress}\n#result-email .preview{color:#1b2027}\n#result-email form{margin:0;display:block}\n#result-email .es-consent a{color:var(--link)}\n#result-email .es-test-name{display:block;font-weight:600;letter-spacing:-.012em;line-height:1.28;text-wrap:balance;margin-bottom:4px}\n#result-email .preview{background-color:white}\n@media (prefers-color-scheme:dark){\n #result-email{color-scheme:dark;--paper:#14171b;--surface:#1c2026;--ink:#edf0f4;--muted:#b9c3cf;--line:#3a424b;--link:#9fc6ff;--green:#87d8b8}\n #result-email .primary{background:#eef1f4;color:#16191c}\n #result-email .primary:hover{background:#d8e2ec}\n #result-email .err,#result-email .star{color:#ffa799}\n #result-email input::placeholder{color:#a1aab8}\n}");
})();
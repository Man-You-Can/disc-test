'use strict';
function loyEscape(v){return String(v??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]);}
function loyForm(t,kind,form,model,preview){
 const E=loyEscape,k=t[kind],scores=Array.from({length:11},(_,i)=>i);
 const codes=kind==='customer'?['quality','price','speed','service','ease','support','other']:['manager','pay','growth','load','team','conditions','recognition','other'];
 const radio=(name,i,label,selected,required=false)=>`<label><input type="radio" name="${name}" value="${i}" ${selected===i?'checked':''} ${required?'required':''}><span>${E(label)}</span></label>`;
 const follow=k.followUp[model.score<=6?'low':model.score<=8?'middle':'high'];
 return `<div class="lo-form"><h2>${E(form.brand)}</h2>${form.intro?'<p>'+E(form.intro)+'</p>':''}
 <fieldset><legend>${k.question}</legend>
 <div class="lo-scale" dir="ltr">${scores.map(i=>radio('score',i,i,model.score,true)).join('')}</div>
 <div class="lo-ends" dir="ltr"><b dir="auto">0 · ${t.scale.min}</b><b dir="auto">10 · ${t.scale.max}</b></div></fieldset>
 <div id="lo-more" ${model.score==null?'hidden':''}>
 <fieldset><legend>${t.reasons}</legend><p>${t.maxThree}</p>
 <div class="lo-choices">${k.topics.map((v,i)=>`<label><input type="checkbox" name="reason" value="${codes[i]}" ${model.reasons?.includes(codes[i])?'checked':''}>${E(v)}</label>`).join('')}</div></fieldset>
 ${form.comments?`<label><b id="lo-follow" aria-live="polite">${follow}</b><small>${t.context?.[kind+'Hint']||t.commentHint}</small>
 <textarea name="comment" rows="3" maxlength="1000" dir="auto">${E(model.comment)}</textarea></label>`:''}
 ${(form.extra||[]).map((x,i)=>`<fieldset><legend>${E(x.question)}</legend>
 <div class="${x.scale?'lo-scale lo-five':'lo-options'}" dir="${x.scale?'ltr':t.dir}">${(x.scale?[1,2,3,4,5]:x.options).map((label,j)=>radio('ex'+i,j,label,model.extra?.[i])).join('')}</div>
 ${x.scale?'<div dir="ltr" class="lo-ends"><span>'+E(x.options[0])+'</span><span>'+E(x.options[1])+'</span></div>':''}</fieldset>`).join('')}
 </div>${preview?'<p>'+(t.context?.previewHint||t.sample)+'</p>':''}</div>`;
}
function loySync(el,model,t,kind){
 const score=el.querySelector('[name=score]:checked');
 if(score){
   model.score=Number(score.value);
   el.querySelector('#lo-more').hidden=false;
   const f=el.querySelector('#lo-follow');
   if(f)f.textContent=t[kind].followUp[model.score<=6?'low':model.score<=8?'middle':'high'];
 }
 model.comment=el.querySelector('[name=comment]')?.value||'';
 model.reasons=Array.from(el.querySelectorAll('[name=reason]:checked'),x=>x.value);
 for(const x of el.querySelectorAll('[name=reason]'))x.disabled=!x.checked&&model.reasons.length>=3;
 model.extra=[0,1,2].map(i=>el.querySelector('[name=ex'+i+']:checked')).map(x=>x?Number(x.value):null);
}

;
'use strict';
(async()=>{
 const root=document.documentElement,area=document.querySelector('main'),err=document.querySelector('#lo-err'),E=loyEscape;
 const fragment=new URLSearchParams(location.hash.slice(1));
 history.replaceState(null,'',location.pathname);
 window.addEventListener('hashchange',()=>{if(location.hash)location.reload();});
 const type=['w','i','s','b','demo'].find(k=>fragment.has(k)),token=fragment.get(type),demo=type==='demo';
 const names=JSON.parse(root.dataset.names),origin=root.dataset.api;
 const random=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
 const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),n=>n.toString(16).padStart(2,'0')).join('');
 let t=window.LoyaltyLocale,model={},data,locked=false,pending,secret,device;
 async function call(op,b){
   const r=await fetch(origin+'/loyalty/v1/'+op,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
   const v=await r.json();
   if(!r.ok||v.error)throw Error(v.error||'unavailable');
   return v;
 }
 function status(msg,retry){
   err.textContent=msg;
   if(retry){const btn=document.createElement('button');btn.textContent=t.ui.retry;btn.onclick=()=>guard(retry);err.append(' ',btn);}
   if(msg)err.focus();
 }
 async function guard(fn){
   if(locked)return;
   locked=true;area.inert=true;status('');
   try{await fn();}catch(e){
    const code=e.message,k=['missing','invalid','forbidden'].includes(code)?'linkError':code;
    status(t[k]||t.ui[k]||(k==='capacityReached'?t.closed:t.ui.unavailable),['missing','alreadySubmitted','closed','capacityReached'].includes(code)?null:fn);
   }finally{locked=false;area.inert=false;}
 }
 async function locale(l){
   if(l===t.lang)return t;
   if(!Object.hasOwn(names,l))throw Error('invalid');
   const r=await fetch('/loyalty-ui/'+l+'.json?v=20270102',{credentials:'omit',redirect:'error'});
   const pack=await r.json();if(pack.lang!==l)throw Error('unavailable');return pack;
 }
 function render(){
   const {form:f,kind:k}=data;
   document.title=t[k].title;
   root.lang=t.lang==='pt'?'pt-BR':t.lang;root.dir=t.dir;
   area.innerHTML=`<div class="lo-row"><b>${demo?(t.context?.previewHint||t.sample):t[k].title}</b><select aria-label="${t.ui.locale}" id="lo-language">
     ${f.langs.map(l=>'<option value="'+l+'" '+(l===t.lang?'selected':'')+'>'+E(names[l])+'</option>').join('')}</select></div>
     ${data.logo?'<img class="lo-logo" src="data:image/png;base64,'+data.logo+'" alt="">':''}
     ${demo?'':`<p>${t.free} ${t.protect} ${k==='employee'?t.teams:''}</p>
     <small>${E(f.legal)} · ${E(f.contact)} ${data.due?' · '+t.ui.deadline+' '+new Date(data.due).toLocaleString(t.lang,{timeZone:f.zone})+' '+E(f.zone):''}</small>`}
     <form autocomplete="off">${loyForm(t,k,demo?{...f,brand:t[k].title}:f,model,false)}
     ${demo?`<p><a href="${t.prefix}business/loyalty/${k}s/">${t.demoEnd}</a></p>`:`<p>${t.storage} · ${E(data.policyVersion)}</p>
     <details id="lo-consent"><summary>${E(t.sales.consent)}</summary><div class="lo-consent">
       <p>${E(f.legal)} · ${E(f.contact)}</p><p>${E(t.sales.seller)} · ${E(t.sales.contact)}</p>
       <p>${E(t.sales.purpose)}</p><p>${E(t.sales.private)}</p><p>${E(t.sales.processing)}</p>
       <p>${E(t.sales.retention)}</p></div></details>
     <p><a target="_blank" rel="noopener noreferrer" href="${t.prefix}privacy/#loyalty">${E(t.sales.policy)}</a></p>
     <label class="lo-check"><input name="accepted" type="checkbox" required>${E(t.sales.agree)}</label>
     <div class="lo-row"><button type="submit" class="lo-primary">${t.submit}</button>
     ${data.personal?'<button type="button" id="lo-decline">'+t.decline+'</button>':''}</div>`}</form>`;
   loySync(area,model,t,k);
   area.querySelector('form').oninput=()=>loySync(area,model,t,k);
   area.querySelector('#lo-language').onchange=e=>{
      const l=e.target.value;e.target.value=t.lang;
      guard(async()=>{
        const pack=await locale(l);
        if(!demo)data=await call('locale',{lang:l,pass:data.pass,device});
        t=pack;render();setTimeout(()=>area.querySelector('#lo-language')?.focus(),0);
      });
   };
   if(data.personal)area.querySelector('#lo-decline').onclick=()=>{
      if(confirm(t.context?.declineConfirm||t.decline+'?'))guard(async()=>{await call('decline',{pass:data.pass,confirm:true});end('',t.declined);});
   };
   area.querySelector('form').onsubmit=e=>{
     e.preventDefault();if(demo||locked)return;
     guard(async()=>{
       loySync(area,model,t,k);
       if(model.score==null||!area.querySelector('[name=accepted]').checked)throw Error('submitError');
       secret??=random();
       pending??={lang:t.lang,pass:data.pass,policyVersion:data.policyVersion,formVersion:f.version,accepted:true,key:random(),
        score:model.score,comment:model.comment,reasons:model.reasons,extra:model.extra.flatMap((option,question)=>option==null?[]:[{question,option}]),
        withdrawDigest:await digest(secret)};
       area.querySelector('form').inert=true;
       await call('submit',pending);
       const url=location.origin+t.prefix+'loyalty/respond/#w='+secret;
       end(`<p>${t.withdrawHint}</p><label>${t.withdraw}<input dir="ltr" readonly value="${E(url)}" id="lo-receipt"></label>
          <button id="lo-copy">${t.ui.copy}</button>${data.kiosk?'<button id="lo-next">'+t.ui.next+'</button>':''}`);
       area.querySelector('#lo-copy').onclick=async()=>{
          const x=area.querySelector('#lo-receipt');x.select();
          try{await navigator.clipboard.writeText(x.value);status(t.context?.copied||t.ui.success);}catch{}
       };
       if(area.querySelector('#lo-next')){
         const next=()=>{area.replaceChildren();secret=null;guard(start);};
         const timer=setTimeout(next,60000);
         area.querySelector('#lo-next').onclick=()=>{clearTimeout(timer);next();};
       }
     });
   };
 }
 function end(extra='',heading=t.thanks){
   area.innerHTML='<h1>'+heading+'</h1>'+extra;area.scrollIntoView();
   model={};pending=secret=data=null;
 }
 async function start(){
   if(type==='w'&&/^[\w-]{43}$/.test(token)){
     area.innerHTML=`<h1>${t.withdraw}</h1><p>${t.storage}</p><button>${t.ui.confirm}</button>`;
     area.querySelector('button').onclick=()=>guard(async()=>{await call('withdraw',{token,confirm:true});end('',t.context?.withdrawn||t.ui.revoked);});
     return;
   }
   if(demo&&['customer','employee'].includes(token)){
     data={form:{langs:Object.keys(names),extra:[],comments:token==='customer'},kind:token};
   }else{
     if(!type||!token)throw Error('missing');
     if(type==='s'){
       const key='loy.'+await digest(token);
       try{device=localStorage.getItem(key)||random();localStorage.setItem(key,device);}catch{device=random();}
     }
     data=await call('open',{lang:t.lang,device,token,bridge:type==='b'});
     t=await locale(data.lang);
   }
   render();
 }
 await guard(start);
})();

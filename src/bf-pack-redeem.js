function mountBfPack({t,box,code,endpoint,lang,esc:e}){
 const section=document.createElement('section');
 section.className='bf-redeem ym-disable-keys';
 section.innerHTML=`<button type="button" class="linkbtn" id="bpOpen" aria-expanded="false" aria-controls="bpRedeem">${e(t.open)}</button>
 <form id="bpRedeem" hidden method="post">
 <h3>${e(t.title)}</h3><p>${e(t.subtitle)}</p>
 <label for="bpToken">${e(t.token)}</label><input id="bpToken" placeholder="BF5-XXXX-XXXX-XXXX-XXXX" maxlength="32" autocomplete="off" spellcheck="false" required>
 <label for="bpName">${e(t.name)}</label><input id="bpName" autocomplete="given-name" maxlength="60" required>
 <label for="bpEmail">${e(t.email)}</label><input type="email" id="bpEmail" placeholder="name@example.com" autocomplete="email" maxlength="64" required>
 <button class="btn" type="submit">${e(t.send)}</button><div id="bpFeedback" role="status"></div>
 <p class="small">${e(t.accept).replace('{offer}',`<a href="../offer/">${e(t.offer)}</a>`)} <a href="../privacy/">${e(t.privacy)}</a></p>
 <button type="button" class="linkbtn" id="bpClose">${e(t.back)}</button></form>
 <div role="status" id="bpDone" hidden tabindex="-1"><h3>${e(t.done)}</h3><p></p></div>`;
 const sum=document.querySelector('.bf-res .bf-sum');
 box.before(section);
 const $=s=>section.querySelector(s),form=$('form'),open=$('#bpOpen'),send=$('button[type=submit]'),err=$('#bpFeedback');
 const note=document.createElement('a');note.className='bp-result-link';note.href='#bpRedeem';
 note.textContent=location.hash==='#code'?t.link:t.open;
 if(sum)sum.after(note);
 function toggle(on,focus){
  box.hidden=on;form.hidden=!on;open.hidden=on;open.setAttribute('aria-expanded',String(on));
  note.textContent=on?t.link:t.open;
  if(focus){section.scrollIntoView({block:'start'});(on?$('#bpToken'):open).focus({preventScroll:true})}
 }
 open.onclick=note.onclick=event=>{event.preventDefault();toggle(true,true)};
 $('#bpClose').onclick=()=>toggle(false,true);
 if(location.hash==='#code')toggle(true,false);
 form.onsubmit=async ev=>{
  ev.preventDefault();if(send.disabled)return;
  const token=$('#bpToken').value.trim().toUpperCase().replace(/[\s-]/g,''),name=$('#bpName').value.trim(),email=$('#bpEmail').value.trim();
  if(!/^BF5[A-HJ-NP-Z2-9]{16}$/.test(token)){err.textContent=t.invalid;return}
  if(!/^\p{L}[\p{L}\p{M} .'’-]*$/u.test(name)){err.textContent=t.badName;return}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){err.textContent=t.badEmail;return}
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),25000);
  for(const field of form.elements)field.disabled=true;
  err.textContent=t.wait;
  try{
   const r=await fetch(endpoint+'/bf-pack/redeem',{method:'POST',body:JSON.stringify({lang,token,name,email,code}),cache:'no-store',signal:c.signal,referrerPolicy:'no-referrer'});
   const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'invalid');
   const done=$('#bpDone');form.reset();form.hidden=true;note.remove();
   done.querySelector('p').textContent=t.success.replace('{email}',()=>email).replace('{ref}',j.ref);
   done.hidden=false;done.focus();
   try{window.discTrack?.('bf-pack-redeem')}catch{}
  }catch(ex){
   err.textContent=({invalid:t.invalid,expired:t.expired,used:t.used,'bad name':t.badName,'bad email':t.badEmail,'too many':t.busy})[ex.message]||t.error;
   for(const field of form.elements)field.disabled=false;
  }finally{clearTimeout(timer)}
 };
}

function initFacilitatorKit({endpoint, price, currency, lang, status:t, sku='bf-facilitator', prefix='BFF', filename='Big-Five-facilitator', storage='bf.facilitator.'}) {
  const el=id=>document.getElementById(id);
  const form=el('ckForm'), submit=form.querySelector('button'), input=el('ckEmail');
  const box=el('ckReturn'), message=el('ckState'), retry=el('ckRetry'), get=el('ckGet');
  const track=(goal,params)=>{try { window.discTrack?.(sku+'-'+goal,params); } catch {}};
  const read=k=>{try {return JSON.parse(sessionStorage.getItem(storage+k));} catch {return null;}};
  const write=(k,value)=>{try {sessionStorage.setItem(storage+k,JSON.stringify(value));} catch {}};
  const valid=no=>typeof no==='string' && no.startsWith(prefix+'-') && /^[A-Z]{3}-\d{6}-[A-Z0-9]{6}$/.test(no);
  const query=new URLSearchParams(location.search);
  const order=query.get('order'), saved=valid(order)?read(order):null;
  const record=saved && (saved.lang||'ru')===lang ? saved : null;
  const post=async(path,data)=>{
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),25000);
    try {
      const r=await fetch(endpoint+path,{method:'POST',body:JSON.stringify(data),signal:controller.signal,cache:'no-store',referrerPolicy:'no-referrer'});
      if(path==='/'+sku+'/file'){
        if(!r.ok||!r.headers.get('content-type')?.includes('application/zip')) throw Error('download');
        return await r.blob();
      }
      return await r.json();
    } finally {clearTimeout(timer);}
  };
  function proof(){
    let id=read('proof');
    if(!id) {
      id=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
      write('proof',id);
    }
    return id;
  }
  function busy(value){submit.disabled=value;input.readOnly=value;}
  busy(false);
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    const email=input.value.trim(), error=el('ckError');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.length>64){error.textContent=t.bad;input.focus();return;}
    busy(true);track('buy');error.textContent=t.wait;
    try {
      const data={email,lang,currency,price,proof:proof()};
      const j=await post('/'+sku+'/order',window.discOrderAttribution?.(data)||data);
      if(!j.ok||!valid(j.order)||!/^[a-zA-Z0-9_-]{24}$/.test(j.key)||new URL(j.url).protocol!=='https:')throw Error(j.error||'payment');
      write(j.order,{key:j.key,lang,price,currency});write('last.'+lang,j.order);
      track('start');location.assign(j.url);
    } catch (e) {
      busy(false);
      error.textContent=({'bad email':t.bad,price:t.price,'too many':t.limit})[e.message]||t.error;
    }
  });
  async function check(attempt=0){
    retry.hidden=true;
    message.textContent=t.pending;
    try {
      const j=await post('/status',{order,key:record.key});
      if(!j.ok)throw Error();
      if(j.status==='sent'||j.status==='paid'){
        if(!record.counted){track('paid',{order_price:record.price||price,currency:record.currency||currency});record.counted=true;write(order,record);}
        message.textContent=t[j.status];get.hidden=false;
        return;
      }
      if(j.status==='failed'||j.status==='refunded'){
        message.textContent=t[j.status];
        el('buy').hidden=false;document.querySelector('.ck-cta').hidden=false;
        return;
      }
      if(j.status==='new'&&attempt<6){setTimeout(()=>check(attempt+1),4000);return;}
    } catch {}
    message.textContent=query.get('pay')==='fail'?t.failed:t.unknown;
    retry.hidden=false;
    if(query.get('pay')==='fail'){el('buy').hidden=false;document.querySelector('.ck-cta').hidden=false;}
  }
  retry.onclick=()=>check();
  get.onclick=async()=>{
    get.disabled=true;
    try {
      const data=await post('/'+sku+'/file',{order,key:record.key});
      const a=document.createElement('a');
      a.href=URL.createObjectURL(data);a.download=filename+'-'+lang+'.zip';document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);track('download');
    }catch{message.textContent=t.noFile;}finally{get.disabled=false;}
  };
  if(valid(order)||query.get('access')==='expired'){
    box.hidden=false;
    el('buy').hidden=true;document.querySelector('.ck-cta').hidden=true;
    if(valid(order))el('ckOrder').textContent=t.order.trim()+' \u2066'+order+'\u2069';
    if(record?.key)check();
    else message.textContent=valid(order)?t.missing:t.expired;
    box.focus();
  }
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return;
    busy(false);el('ckError').textContent='';
    const last=read('last.'+lang);
    if(!order&&valid(last)&&read(last)?.key)location.replace('?order='+last+'&pay=fail');
  });
}

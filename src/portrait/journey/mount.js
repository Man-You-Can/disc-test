function installJourney(tests,css,endpoint){
 window.smTestPaths=Object.fromEntries(tests.slice(1).map(t=>[t.kind,t.href]));
 async function savedRoute(){
  try{
   if(localStorage.getItem('selfmio.resume')!=='1')return;
   // The session cookie belongs to the canonical API host, not a payment replica.
   const reply=await fetch(new URL(endpoint+'/portrait/me',location.href),{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionMode:'cookie',lang:J.lang,journey:1,progressOnly:true}),signal:AbortSignal.timeout(2400)});
   const r=await reply.json();
   if(r.ok&&Array.isArray(r.steps))return r.steps;
  }catch{}
 }
 function pending(k,v,at,attempt){
  const kind=tests[k].kind,key=k===5?'disc.portrait.at':'selfmio.pending.'+kind;
  return ()=>{
   if(!v)return true;
   try{
    let old;
    try{old=JSON.parse(sessionStorage.getItem(key))}catch{}
    const same=old?.kind===kind&&old.at&&old.attempt===attempt&&JSON.stringify(old.v)===JSON.stringify(v);
    sessionStorage.setItem(key,JSON.stringify({kind,v,at:at||(same?old.at:Date.now()),attempt}));
    return true;
   }catch{return false}
  };
 }
 let dispose=null,priceWatch=null;
 function mount(host,options){
  if(dispose){dispose();dispose=null}
  priceWatch?.disconnect();priceWatch=null;
  try{
   dispose=showJourney(host,options,tests,css);
   host.dataset.ready='true';
  }catch(error){
   host.remove();
   options.sidebar?.remove();
   console.error('Selfmio map',error);
  }
 }
 window.smAccount=mount;
 window.smResult=(element,current,afterResult=false,v,at,attempt)=>{
  if(!element?.isConnected||element.querySelector('.sm-trail'))return;
  const host=document.createElement('div');
  host.className='sm-trail ym-hide-content no-print';
  host.setAttribute('data-nosnippet','');
  if(afterResult)element.append(host);else element.prepend(host);
  let sidebar;
  if(current===1){
   sidebar=document.createElement('aside');
   sidebar.className='sm-aside ym-hide-content no-print';
   sidebar.setAttribute('aria-label',J.testsTitle);
   host.after(sidebar);
  }
  const transfer=pending(current,v,at,attempt);
  if(current!==5&&current!==11)transfer();
  const connect=historyRows=>{if(host.isConnected)mount(host,{current,sidebar,transfer,historyRows})};
  let signed=false;
  try{signed=localStorage.getItem('selfmio.resume')==='1'}catch{}
  if(signed)savedRoute().then(connect);else connect();
  if(!host.isConnected)return;
  // Jump directly to the live edition picker. It remains the only source of prices.
  if(current===1||current===2){
   const offer=element.querySelector(current===1?'#extOffer':'#bfBuy');
   const title=element.querySelector(current===1?'.sit-profile':'.bf-res .bf-profile');
   if(offer&&title&&!element.querySelector('.sm-pick')){
    const jump=document.createElement('button');
    jump.type='button';jump.className='sm-pick no-print';
    const price=offer.querySelector('.basic .rates bdi');
    const sync=()=>{
     const amount=price?.textContent.trim();
     jump.textContent=J.pickReport+' · '+tests[current].name+(amount?' '+J.from+' '+amount:'');
    };
    sync();
    if(price){
     priceWatch=new MutationObserver(sync);
     priceWatch.observe(price,{childList:true,subtree:true,characterData:true});
    }
    jump.onclick=()=>{
     const target=offer.querySelector('.sit-offer')||offer;
     window.scrollTo({top:Math.max(0,scrollY+target.getBoundingClientRect().top-92),behavior:'instant'});
    };
    title.after(jump);
    // The full profile credit applies to ruble orders only.
    if(J.lang==='ru'){
     const credit=document.createElement('p');
     credit.className='sm-credit no-print';
     credit.innerHTML='Оплату личного отчёта в рублях зачтём при покупке <a href="'+J.home+'#full">полного портрета личности</a>. Для зачёта укажите одну и ту же почту.';
     offer.after(credit);
    }
   }
  }
 };
 if(window.smPending){
  const args=window.smPending;delete window.smPending;
  window.smResult(...args);
 }
}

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
   const journey=showJourney(host,options,tests,css);
   dispose=journey.dispose;
   host.dataset.ready='true';
   return journey.setReports;
  }catch(error){
   host.remove();
   options.sidebar?.remove();
   console.error('Selfmio map',error);
  }
 }
 window.smAccount=mount;
 window.smResult=(element,current,afterResult=false,v,at,attempt)=>{
  const options=typeof afterResult==='object'?afterResult:null;
  const disc=current===1?options:null;
  const fromMail=!!options?.fromMail;
  if(options)afterResult=false;
  if(!element?.isConnected||element.querySelector('.sm-trail'))return;
  const host=document.createElement('div');
  host.className='sm-trail ym-hide-content no-print';
  host.setAttribute('data-nosnippet','');
  // Keep the result and first practical step together, including on restored attempts.
  const before={1:'#extOffer',2:'#bfBuy',3:'#tp-callout',4:'#ct-offer',5:'#at-offer',7:'.fine'};
  const anchor=!afterResult&&before[current]&&element.querySelector(before[current]);
  if(anchor)anchor.before(host);else element.append(host);
  let sidebar;
  if(current===1){
   const crumb=document.createElement('div'),back=document.createElement('a');
   crumb.className='sm-crumb no-print ym-hide-content';
   back.href=J.home;back.textContent=J.portrait;
   const name=document.createElement('strong');
   name.textContent=tests[current].name;
   crumb.append(back,name,document.createTextNode(disc?.stamp?' · '+disc.stamp:''));
   element.prepend(crumb);
   sidebar=document.createElement('aside');
   sidebar.className='sm-aside ym-hide-content no-print';
   sidebar.setAttribute('aria-label',J.testsTitle);
   element.append(sidebar);
  }
  const transfer=pending(current,v,at,attempt);
  // Viewing a link must not replace another pending attempt. Save is still explicit.
  if(!fromMail&&current!==5&&current!==11)transfer();
  const connect=historyRows=>{
   const saved=disc&&historyRows?.some(row=>row.kind==='disc'&&row.at===disc.at);
   if(host.isConnected)mount(host,{current,sidebar,transfer,historyRows,saved,fromMail,pdf:disc?.pdf});
  };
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
     const target=offer.querySelector('.dp-preview')||offer.querySelector('.sit-offer')||offer;
     window.scrollTo({top:Math.max(0,scrollY+target.getBoundingClientRect().top-92),behavior:'instant'});
    };
    title.after(jump);
   }
  }
 };
 if(window.smPending){
  const args=window.smPending;delete window.smPending;
  window.smResult(...args);
 }
}

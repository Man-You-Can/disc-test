function installJourney(tests,css){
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
   console.error('Selfmio: карта временно недоступна',error);
  }
 }
 window.smAccount=mount;
 window.smResult=(element,current,afterResult=false)=>{
  if(!element?.isConnected||element.querySelector('.sm-trail'))return;
  const host=document.createElement('div');
  host.className='sm-trail ym-hide-content no-print';
  host.setAttribute('data-nosnippet','');
  if(afterResult)element.append(host);else element.prepend(host);
  let sidebar;
  if(current===1){
   sidebar=document.createElement('aside');
   sidebar.className='sm-aside ym-hide-content no-print';
   sidebar.setAttribute('aria-label','Мои тесты');
   host.after(sidebar);
  }
  mount(host,{current,sidebar});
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
     jump.textContent='Выбрать отчёт '+tests[current].name+(amount?' от '+amount:'');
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
    const credit=document.createElement('p');
    credit.className='sm-credit no-print';
    credit.innerHTML='Оплату личного отчёта в рублях зачтём при покупке <a href="/ru/portrait/#full">полного портрета личности</a>. Для зачёта укажите одну и ту же почту.';
    offer.after(credit);
   }
  }
 };
 if(window.smPending){
  const [element,k,after]=window.smPending;delete window.smPending;
  window.smResult(element,k,after);
 }
}

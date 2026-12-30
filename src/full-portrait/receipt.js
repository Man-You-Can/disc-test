// An estimate for this order only. The account reconciles all qualifying purchases by email.
function showPortraitReceipt(status,rec){
 const box=document.getElementById('afterDisc');
 if(!box)return;
 box.hidden=!['paid','sent'].includes(status)||!!(rec.currency&&rec.currency!=='RUB');
 box.onclick=null;
 if(box.hidden)return;
 const price=/*__PRICE__*/,amount=Number(rec.price)*100;
 if(rec.currency==='RUB'&&Number.isSafeInteger(amount)&&amount>0&&amount<=price){
   // Carry only the example amount to the next page in this tab, never an address or order key.
   box.onclick=e=>{
     if(e.target.closest('a')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
       try{sessionStorage.setItem('disc.portrait.estimate',JSON.stringify({amount,at:Date.now()}))}catch{}
     }
   };
   const rub=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100);
   document.getElementById('afterDiscTitle').textContent='Зачтём '+rub(amount)+' за DISC в стоимость портрета';
   box.querySelector('.pfPrices div+div dd').textContent=price>amount?rub(price-amount):'Без доплаты';
 }
}

// International pages use the account currency and disclose the delivery language at each step.
function showOffer({owned,n,credit,due,ready,time,unsaved,next,account,unavailable}){
 el('progressTop').hidden=!n&&!credit&&!owned;
 const progress=owned?U.owned:ready?U.savedAll:number(U.progress,n);
 el('progressTop').innerHTML='@@check@@ '+progress+(credit&&!owned?' · '+U.credited+' '+rub(credit):'');
 el('time').textContent=owned?U.reports:n===4?U.complete:n||time!==35?number(U.left,time):U.duration;
 const action=owned?U.reports:ready?(due?U.order:U.noCharge):!next?U.save:n?U.resume:U.start;
 many('[data-start]').forEach(a=>{
   a.querySelector('span').textContent=action;
   a.href=owned?accountPath+'#reports':ready?accountPath+'#checkout':next||accountPath+'#save';
 });
 el('checkResults').href=accountPath+(unsaved?'#save':'#full');
 el('checkResults').querySelector('span').textContent=unsaved?U.save:U.check;
 el('costLabel').textContent=owned?U.full:credit?U.due:U.cost;
 el('fee').textContent=owned||!due?'':U.once;
 el('money').textContent=owned?U.owned:due?rub(due):U.noCharge;
 el('discount').textContent=credit&&!owned?U.price+' '+rub(M.price)+' · '+U.credited+' '+rub(credit):'';
 el('credit').textContent=owned?U.snapshot:U.buy+' '+U.credit;
 if(!account){
   const a=document.createElement('a');a.href=accountPath+'#full';a.textContent=U.calc;
   el('credit').append(' ',a);
 }
 el('condition').textContent=owned?U.retention:unavailable?U.offline:U.thanks;
}

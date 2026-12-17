// Одинаковое предложение под вопросами DISC и Big Five. Меняется только пояснение
// к цене, срок и сумму платежа по-прежнему определяет форма заказа (payForms).
function reportPriceHTML(labels, esc, button){
  return '<div class="report-discount" hidden>'+
    '<div class="report-regular"><span></span> <s></s></div><strong></strong></div>'+
    button+'<p class="report-payment">'+esc(labels.payment)+'</p><p class="report-delivery">'+esc(labels.delivery)+'</p>';
}

function reportPeriod(labels, minutes){
  // В русском после «в течение» нужен родительный падеж, в польском после przez — винительный.
  if(!labels.periodUnits) return discDuration(minutes);
  var hours=minutes%60===0, n=hours ? minutes/60 : minutes;
  var forms=hours ? labels.periodUnits.hour : labels.periodUnits.minute;
  var plural=new Intl.PluralRules(document.documentElement.lang).select(n);
  return n+'\u00a0'+forms[plural==='one'?0:plural==='few'?1:2];
}

function bindReportPrice(box, labels, pay, group, f){
  var discount=box.querySelector('.report-discount'), regular=discount.querySelector('.report-regular');
  var button=box.querySelector('button span'), note=discount.querySelector('strong');
  function write(el,text){ if(el.textContent!==text) el.textContent=text; }
  function render(){
    // Используем готовую строку формы, включая валюту и отдельные акции по ссылке из письма.
    var actual=f.big.querySelector('.xnew') || f.big;
    write(button,labels.buy.replace('{amount}',function(){return actual.textContent.replace(/ /g,'\u00a0');}));
    var live=discPriceNow(), offer=pay.offer;
    var usual=live ? live.regular : offer ? offer.regular : 0;
    var saved=Math.round(usual*100)-Math.round(f.price*100);
    if(f.deal.hidden || (!f.saleMode && (!offer || saved<=0))){
      discount.hidden=true;
      return;
    }
    // У распродаж свой срок. В ряде языков у них нет сравнения с прежней ценой.
    var old=f.big.querySelector('.xold');
    regular.hidden=!old;
    if(old){
      write(regular.querySelector('span'),offer.regularLabel);
      write(regular.querySelector('s'),old.lastChild.textContent.replace(/ /g,'\u00a0'));
    }
    if(f.saleMode) write(note,f.dealS.textContent);
    else {
      var minutes=(live && live.minutes) || offer.ms/60000;
      var period=reportPeriod(labels,minutes).replace(/ /g,'\u00a0');
      write(note,labels.priceNote.replace('{saving}',discNum(saved/100)).replace('{period}',period));
    }
    discount.hidden=false;
  }
  group.onOffer(render);
  // При смене сумм или срока в панели сама скидка может остаться включённой.
  discOfferWatch(render);
  new MutationObserver(render).observe(f.big,{childList:true,subtree:true,characterData:true});
}

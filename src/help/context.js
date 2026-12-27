// Some checkout panels are created only after the test. Add plain links only,
// without changing any input, event handler or submit button.
module.exports=function contextualHelp(url,labels){
  const targets={
    'form.xpay, #ct-payment, #checkout form, #giftOrder, #pairOrder, #bizBuy, #ckForm, #ddOrder, #bpForm, #eq-checkout form, [id^="ty-checkout"] form, [id^="sc-"] details form, .practice .buyform':'payment',
    '.xcodebox':'activate',
    '.gf-acts':'activate',
    '.ct-paid, .practice .order-state, #sc-order:not(:empty), #ty-order:not(:empty), #eq-order:not(:empty), #ty-order-pair:not(:empty)':'missing'
  };
  function add(box,id){
    if(box.querySelector(':scope > .selfmio-help'))return;
    const link=document.createElement('a');
    link.className='selfmio-help';link.href=url+'#'+id;link.textContent=labels[id];
    link.target='_blank';link.rel='noopener noreferrer';
    link.style.cssText='display:block;width:fit-content;font-size:14px;line-height:1.45;margin-block:10px;text-decoration:underline;text-underline-offset:3px;color:inherit';
    box.append(link);
  }
  const selector=Object.keys(targets).join(',');
  function inspect(el){
    if(el.nodeType!==1||el.classList.contains('selfmio-help'))return;
    function match(node){
      for(const rule in targets)if(node.matches(rule))return add(node,targets[rule]);
    }
    if(el.matches(selector))match(el);
    el.querySelectorAll(selector).forEach(match);
  }
  inspect(document.body);
  new MutationObserver(records=>{
    for(const record of records)for(const child of record.addedNodes){
      if(child.nodeType!==1||!child.isConnected||child.classList.contains('selfmio-help'))continue;
      if(record.target.matches('.practice .order-state,#sc-order,#ty-order,#eq-order,#ty-order-pair'))add(record.target,'missing');
      inspect(child);
    }
  }).observe(document.body,{subtree:true,childList:true});
};

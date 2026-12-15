// Дополнение к initBizBuy. Цены комплектов пересчитываются при снятии галочки.
function initWorkshop(c, money, unit, track, amount, plural) {
  var w = c.copy, t = c.T;
  var range = t.checkQty.replace('{min}',c.min).replace('{max}',c.max);
  var $ = c.$, kit = $('#bizKit'), team = $('#bizTeam'), qty = $('#bizQty');
  var added = '', sizeSet = '', interests = $('#bizForm').querySelectorAll('input[name=interest]');
  var emailSet = '', previousInterest = null;
  function extra(){ return kit.checked ? c.kitPrice : 0; }
  function draw(n, u) {
    var subtotal = amount(n,u,0);
    $('#wsSubtotal').textContent = money(subtotal);
    $('#wsKitRow').hidden = !kit.checked;
    $('#wsTeamRow').hidden = !team.checked;
    $('#wsSize').hidden = !kit.checked || (n >= 4 && n <= 30);
    $('#wsSize').textContent = n < 4 ? w.few : w.many;
    $('#bizOrg').required = team.checked;
    $('#wsDelivery').textContent = kit.checked ? w.delivery : w.codesOnly;
    document.querySelectorAll('.ws-choice[data-n]').forEach(function(el) {
      var k = Number(el.dataset.n);
      el.querySelector('strong').textContent = money(amount(k,unit(k),extra()));
      el.querySelector('small:last-child').textContent = k + (c.L.lang === 'ja' ? '' : ' ') + plural(k,t.units) + (kit.checked ? ' + ' + w.shortKit : '');
    });
    $('#bizBuy [data-d="-1"]').disabled = n <= c.min;
    $('#bizBuy [data-d="1"]').disabled = n >= c.max;
  }
  function bind(refresh, count) {
    kit.addEventListener('change', function(){ if(qty.validity.valid) refresh(); else invalid(); track('workshop-kit-toggle', {kit: +kit.checked}); });
    $('#wsCodes').addEventListener('click', function(){ kit.checked = false; qty.value = c.min; refresh(); });
    $('#bizBuy').addEventListener('click', function(e){
      var b = e.target.closest('.ws-choice[data-n]');
      if(b) track('workshop-preset', {qty: +b.dataset.n, kit: +kit.checked});
    });
    $('#wsInvoice').addEventListener('click', function(e){
      if(!qty.validity.valid){e.preventDefault(); qty.reportValidity(); return;}
      track('workshop-invoice');
      refresh();
      var k = count(), em = $('#bEmail'), size = $('#bSize'), msg = $('#bMsg');
      var org = team.checked ? $('#bizOrg').value.trim() : '';
      var quote = [w.invoice, t.qtyLabel + ' · ' + k + ' × ' + money(unit(k)),
        kit.checked ? w.kit + ' · ' + money(extra()) : w.withoutKit,
        team.checked ? w.team + (org ? ' · ' + org : '') : w.withoutReport,
        t.total + ' · ' + money(amount(k,unit(k),extra()))].join('\n');
      if(!em.value || em.value === emailSet) em.value = emailSet = $('#bizEmail').value.trim();
      if(!size.value || size.value === sizeSet) {
        size.selectedIndex = k <= 10 ? 1 : k <= 50 ? 2 : k <= 100 ? 3 : 4;
        sizeSet = size.value;
      }
      interests[0].checked = true;
      if(!interests[1].checked || previousInterest === interests[1].checked) interests[1].checked = previousInterest = team.checked;
      var own = msg.value;
      if(added && own.startsWith(added)) own = own.slice(added.length).trimStart();
      if(own.length + quote.length + 2 <= msg.maxLength) {
        added = quote; msg.value = quote + '\n\n' + own;
      }
    });
    // Считаем один показ за открытие страницы, в том числе при прокрутке без клика.
    var example = $('#example h2');
    if(example && 'IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function(entries){
        if(entries.some(function(entry){ return entry.isIntersecting && entry.intersectionRatio >= 0.5; })){
          observer.disconnect(); track('workshop-example');
        }
      }, {threshold:0.5});
      observer.observe(example);
    } else {
      if(location.hash === '#example') track('workshop-example');
      else $('#wsExampleLink').addEventListener('click',function(){ track('workshop-example'); },{once:true});
    }
  }
  function restore(rec) {
    if(rec && rec.qty) {
      qty.value = rec.qty; kit.checked = !!rec.kit; team.checked = !!rec.team;
      $('#bizEmail').value = rec.email || '';
    }
  }
  function invalid(){
    $('#bizPay').textContent = range;
    $('#bizTotal').textContent = $('#wsSubtotal').textContent = '—';
    $('#bizPrice').textContent = range;
    $('#wsKitRow').hidden = !kit.checked;
    $('#wsTeamRow').hidden = !team.checked;
    $('#wsSize').hidden = true;
    document.querySelectorAll('.ws-choice[data-n]').forEach(function(el){ el.setAttribute('aria-pressed','false'); });
  }
  function status(text,rec){
    text.refunded = ['err',w.refund];
    if(rec.kit){
      text.paid[1] = w.paid;
      text.sent[1] = w.sent;
    }
  }
  return {extra:extra, draw:draw, bind:bind, restore:restore, invalid:invalid, status:status,
    unknown:w.unknown,
    priceChanged:w.changed};
}

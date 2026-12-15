// Дополнение к initBizBuy. Цены комплектов пересчитываются при снятии галочки.
function workshopRu(c, money, unit, track) {
  var $ = c.$, kit = $('#bizKit'), team = $('#bizTeam'), qty = $('#bizQty');
  var added = '', sizeSet = '', interests = $('#bizForm').querySelectorAll('input[name=interest]');
  var emailSet = '', previousInterest = null;
  function extra(){ return kit.checked ? c.kitPrice : 0; }
  function draw(n, u) {
    var subtotal = n*u;
    $('#wsSubtotal').textContent = money(subtotal);
    $('#wsKitRow').hidden = !kit.checked;
    $('#wsTeamRow').hidden = !team.checked;
    $('#wsSize').hidden = !kit.checked || (n >= 4 && n <= 30);
    $('#wsSize').textContent = n < 4 ? 'Сценарий рассчитан минимум на четверых. Можно пригласить ещё одного человека с бесплатным результатом.' : 'Для занятия разделите участников на группы до 30 человек. Одного набора хватит на все встречи одного ведущего.';
    $('#bizOrg').required = team.checked;
    $('#wsDelivery').textContent = kit.checked ? 'Коды и материалы придут отдельными письмами после оплаты.' : 'После оплаты вы получите список кодов и файл для Excel.';
    document.querySelectorAll('.ws-choice[data-n]').forEach(function(el) {
      var k = Number(el.dataset.n);
      el.querySelector('strong').textContent = money(unit(k)*k + extra());
      el.querySelector('small:last-child').textContent = k + ' кодов' + (kit.checked ? ' + набор' : ' без набора');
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
      refresh();
      var k = count(), em = $('#bEmail'), size = $('#bSize'), msg = $('#bMsg');
      var org = team.checked ? $('#bizOrg').value.trim() : '';
      var quote = 'Прошу выставить счёт. Количество кодов DISC — ' + k + ' по ' + money(unit(k)) + '. ' +
        (kit.checked ? 'С набором ведущего ('+money(extra())+').' : 'Без набора ведущего.') +
        (team.checked ? ' Нужен отчёт о команде' + (org ? ' «'+org+'»' : '') + '.' : ' Без отчёта о команде.') +
        ' Итого ' + money(k*unit(k)+extra()) + '.';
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
    if(location.hash === '#example') track('workshop-example');
  }
  function restore(rec) {
    if(rec && rec.qty) {
      qty.value = rec.qty; kit.checked = !!rec.kit; team.checked = !!rec.team;
      $('#bizEmail').value = rec.email || '';
    }
  }
  function invalid(){
    $('#bizPay').textContent = 'Проверьте количество кодов';
    $('#bizTotal').textContent = $('#wsSubtotal').textContent = '—';
    $('#bizPrice').textContent = 'Укажите от ' + c.min + ' до 1 000 кодов';
    $('#wsKitRow').hidden = !kit.checked;
    $('#wsTeamRow').hidden = !team.checked;
    $('#wsSize').hidden = true;
    document.querySelectorAll('.ws-choice[data-n]').forEach(function(el){ el.setAttribute('aria-pressed','false'); });
  }
  function status(text,rec){
    text.refunded = ['err','Платёж возвращён.'];
    if(rec.kit){
      text.paid[1] = 'Оплата прошла. Коды и набор придут двумя письмами на {email}.';
      text.sent[1] = 'Коды и набор ведущего отправлены на {email}. Проверьте оба письма и папку «Спам».';
    }
  }
  return {extra:extra, draw:draw, bind:bind, restore:restore, invalid:invalid, status:status,
    unknown:'Проверьте почту, указанную при оформлении. Если после оплаты письма не пришли, свяжитесь с нами.',
    priceChanged:'Цена изменилась. Обновите страницу и проверьте новую сумму.'};
}

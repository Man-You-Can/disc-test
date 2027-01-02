// Общее событие для кнопок «Купить» и их переводов. Учитываем клик до
// валидации формы, без повторного события при отправке заказа или переходе в банк.
(function () {
  'use strict';
  var buy = [
    'form.xpay:not(.xcoding) button[type=submit]', // DISC, Большая пятёрка и набор ведущего
    '#bizPay', '#poPay', '#ckForm button[type=submit]', '#bpForm button[type=submit]',
    'button#ct-buy', 'button[data-buy]', 'a[data-buy]' // отчёты и витрина услуг
  ].join(',');
  document.addEventListener('click', function (event) {
    var v = window.DISC_VISIT;
    if (!event.isTrusted || !v || !v.url || location.hostname !== v.host || navigator.webdriver) return;
    var button = event.target.closest && event.target.closest(buy);
    if (!button || button.disabled) return;
    try {
      var consent = (localStorage.getItem('disc.consent') || '').replace(/"/g, '');
      if (localStorage.getItem('disc.nostat') === '1' || consent === 'essential' ||
          ((window.DISC_ANALYTICS || {}).mode === 'optin' && consent !== 'analytics')) return;
      fetch(v.url, {method:'POST', body:JSON.stringify({action:'buyClick', token:v.token}),
        keepalive:true, credentials:'omit', referrerPolicy:'no-referrer'}).catch(function () {});
    } catch (_) {} // Ошибка статистики не мешает покупке.
  }, true);
})();

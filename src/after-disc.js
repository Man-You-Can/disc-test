/* Только страница «Спасибо» за личный DISC. Состояние оплаты сообщает initPayThanks.
   Данные заказа DISC не нужны. Срок для Big Five считается от самого теста, как в buyMount. */
function afterDiscStatus(T){
  var box = $('#afterDisc'), paid = false, watching = false, completedAt = 0, timer;
  function part(name){ return box.querySelector('.bf-next-' + name); }
  function showPrice(){
    clearTimeout(timer);
    if(box.hidden) return;
    var n = discPriceNow(), text = T.separate;
    if(n){
      var remaining = n.minutes * 60000 - (completedAt ? Math.max(0, Date.now() - completedAt) : 0);
      var promo = discOffer.on === true && n.offer > 0 && remaining > 0;
      text = discPriceStr(promo ? T.standard : T.regular);
      if(promo && completedAt) timer = setTimeout(showPrice, Math.min(remaining, 2147483647));
    }
    part('cost').textContent = text;
  }
  function trackView(){
    if(watching) return;
    watching = true;
    box.querySelector('a').addEventListener('click', function(){ payTrack('bf-after-disc-click'); });
    if(!window.IntersectionObserver){ payTrack('bf-after-disc-view'); return; }
    var io = new IntersectionObserver(function(entries){
      if(!box.hidden && entries.some(function(e){return e.isIntersecting && e.intersectionRatio >= 0.5;})){
        io.disconnect();
        payTrack('bf-after-disc-view');
      }
    }, {threshold:0.5});
    io.observe(box);
  }
  function render(){
    var purchase = lsGet('disc.bfpay');
    if(!paid || (purchase && purchase.done)){ box.hidden = true; clearTimeout(timer); return; }
    var progress = lsGet('disc.bf'), last = lsGet('disc.bfLast');
    var resume = progress && progress.v === 1 && /^[0-5]{100}$/.test(progress.a) && /[1-5]/.test(progress.a) && /0/.test(progress.a);
    var ready = !resume && last && (/^[1-5]{100}$/.test(last.a) || (last.s &&
      'IT OP IN OR EN AS CO PO VO WI'.split(' ').every(function(k){ var v = last.s[k]; return Number.isInteger(v) && v >= 10 && v <= 50; })));
    var link = box.querySelector('a');
    completedAt = ready ? +last.d : 0;
    link.hash = ready ? 'last' : '';
    $('#afterDiscTitle').textContent = ready ? T.lastTitle : T.title;
    part('intro').textContent = ready ? T.lastIntro : T.intro;
    link.querySelector('span').textContent = ready ? T.open : resume ? T.resume : T.start;
    part('time').textContent = ready ? '' : resume ? T.saved : T.time;
    part('time').hidden = part('free').hidden = !!ready;
    box.hidden = false;
    discOffer(null, showPrice);
    trackView();
  }
  // Тест открывается отдельно, чтобы здесь осталась кнопка скачивания DISC.
  window.addEventListener('storage', function(e){
    if(!e.key || e.key === 'disc.bfpay' || e.key === 'disc.bfLast' || e.key === 'disc.bf') render();
  });
  window.addEventListener('pageshow', function(e){ if(e.persisted) render(); });
  return function(status){
    paid = status === 'paid' || status === 'sent';
    render();
  };
}

// Экран результата. Текст совета зависит от ведущего стиля, реплика — от второго
// (для одиночного стиля от первого). При ровном профиле не полагаемся на порядок букв при равенстве.
function situationIcon(key){
  var paths = {
    decline:'M6 17 2.5 20V6A2.5 2.5 0 0 1 5 3.5h14A2.5 2.5 0 0 1 21.5 6v8.5A2.5 2.5 0 0 1 19 17ZM8 10.3h8',
    disagree:'M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M2 20v-1.6A4.4 4.4 0 0 1 6.4 14h4.2a4.4 4.4 0 0 1 4.4 4.4V20M15.6 3.6a3.6 3.6 0 0 1 0 6.8m2 3.8A4.4 4.4 0 0 1 21.5 19v1',
    work:'M5 7h14a2.5 2.5 0 0 1 2.5 2.5v8.5a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 18V9.5A2.5 2.5 0 0 1 5 7ZM8 7V5a1.8 1.8 0 0 1 1.8-1.8h4.4A1.8 1.8 0 0 1 16 5v2M2.5 11.5q9.5 5 19 0M12 12.5v3',
    next:'m9 6 6 6-6 6', down:'m6 9 6 6 6-6', tick:'m4 12 5 5 11-11',
    forward:'M4 12h16m-6-6 6 6-6 6', back:'M20 12H4m6-6-6 6 6 6'
  };
  return '<svg class="sit-icon sit-'+key+'" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}

function situationScores(sc){
  return '<div class="sit-scores no-print" role="group" aria-label="'+esc(t('report.statsTitle'))+'">'+KEYS.map(function(k){
    var n = pct(sc.net[k]);
    return '<div style="--mark:'+colorVar(k)+'"><b>'+k+'</b><span>'+esc(L.keys[k])+'</span><strong dir="ltr">'+n+'%</strong>'+
      '<i aria-hidden="true"><i style="width:'+n+'%"></i></i></div>';
  }).join('')+'</div>';
}

function situationHTML(T, PB, href){
  var options = ['decline','disagree','work'].map(function(key){
    return '<button class="sit-topic" type="button" data-topic="'+key+'" aria-controls="sitReply" aria-pressed="false">'+
      '<span class="sit-symbol">'+situationIcon(key)+'</span><span>'+esc(T[key].question)+'</span>'+situationIcon('next')+situationIcon('tick')+'</button>';
  }).join('');
  return '<section id="extOffer" class="sit-panel no-print" aria-labelledby="sitTitle">'+
    '<div class="sit-questions"><div class="sit-header"><h2 id="sitTitle">'+esc(T.title)+'</h2><p>'+esc(T.hint)+'</p></div>'+
    '<div class="sit-body"><div class="sit-options" role="group" aria-labelledby="sitTitle">'+options+'</div>'+
    '<div class="sit-result" hidden><button type="button" class="link sit-all">'+situationIcon('back')+esc(T.back)+'</button>'+
    '<div id="sitReply" aria-live="polite" aria-atomic="true"><h2></h2><p></p><blockquote></blockquote></div></div></div></div>'+
    '<div class="sit-offer"><div><h2>'+esc(T.inside)+'</h2><p id="sitBenefit">'+esc(T.summary)+'</p></div>'+
    '<div class="sit-buy"><button type="button" class="btn" aria-controls="sitCheckout" aria-expanded="false"><span></span>'+situationIcon('forward')+'</button>'+
    '<p>'+esc(T.delivery)+'</p><p class="sit-price" hidden></p></div></div>'+
    '<div class="sit-extras">'+(PB.sample ? '<a href="'+href+'#sample">'+esc(PB.sample)+'</a>' : '')+
    (PB.pay.code ? '<button type="button" class="link sit-code">'+esc(PB.pay.code.link)+'</button>' : '')+'</div></section>';
}

function bindSituations(box, T, cls, PB, pf, form){
  var graph = $('#sitGraph'), details = $('#sitDetails');
  graph.addEventListener('click', function(){
    graph.setAttribute('aria-expanded', String(!details.classList.toggle('sit-folded')));
  });
  var options = box.querySelectorAll('.sit-topic'), reply = box.querySelector('.sit-result');
  var back = box.querySelector('.sit-all'), current = null;
  function choose(button){
    current = button;
    var key = button && button.dataset.topic;
    options.forEach(function(el){ el.setAttribute('aria-pressed', String(el === button)); });
    box.classList.toggle('sit-chosen', !!key);
    reply.hidden = !key;
    $('#sitBenefit').textContent = key ? T[key].offer : T.summary;
    if(!key) return;
    var q = T[key];
    reply.querySelector('h2').textContent = q.question;
    reply.querySelector('p').textContent = q.advice[cls.flat ? 'flat' : cls.p];
    reply.querySelector('blockquote').textContent = q.example[cls.flat ? 'S' : cls.s || cls.p];
    if(back.getClientRects().length){
      back.focus({preventScroll:true});
      if(back.getBoundingClientRect().top < 0) back.scrollIntoView({block:'start'});
    }
    payTrack('situation-'+key);
  }
  options.forEach(function(button){
    button.addEventListener('click', function(){ choose(current === button ? null : button); });
  });
  back.addEventListener('click', function(){
    var last = current;
    choose(null);
    if(last) last.focus({preventScroll:true});
  });

  // Источник цен тот же, что в payForms. Метки discPriceStr сохраняются для
  // обновления цены из панели, в том числе если срок изменён без смены тарифа.
  var O = PB.pay.offer, offer = box.querySelector('.sit-offer'), buy = offer.querySelector('button');
  var note = offer.querySelector('.sit-price'), code = box.querySelector('.sit-code');
  function withAmount(label, amount){
    return discPriceStr(label.replace('{amount}', function(){ return amount.replace(/ /g, '\u00a0'); }));
  }
  pf.onOffer(function(on){
    var normal = O ? O.regularText : PB.price.split(' · ')[0];
    var amount = O && on ? O.priceText : normal;
    buy.querySelector('span').textContent = withAmount(T.buy, amount);
    note.textContent = withAmount(T.priceNote, normal);
    note.hidden = !on;
  });
  if(window.IntersectionObserver){
    var visibility = new IntersectionObserver(function(entries){
      if(!entries[0].isIntersecting || entries[0].intersectionRatio < .9) return;
      visibility.disconnect();
      payTrack('situation-price-view');
    }, {threshold:.9});
    visibility.observe(buy);
  }
  form.id = 'sitCheckout';
  form.hidden = true;
  var close = document.createElement('button');
  close.className = 'link sit-close';
  close.type = 'button';
  close.textContent = T.close;
  form.insertBefore(close, form.firstChild);
  var opener = buy;
  function openForm(button){
    opener = button;
    offer.hidden = true;
    form.hidden = false;
    if(code) code.hidden = true;
    buy.setAttribute('aria-expanded','true');
    var toggle = form.querySelector('.xcodelink');
    if(toggle && !toggle.hidden && (toggle.getAttribute('aria-expanded') === 'true') !== (button === code)) toggle.click();
    if(button === buy){
      payTrack('ext-click');
      payTrack('situation-buy', {topic:current ? current.dataset.topic : 'direct'});
      close.focus({preventScroll:true});
    }
    form.scrollIntoView({block:'start'});
  }
  buy.addEventListener('click', function(){ openForm(buy); });
  if(code) code.addEventListener('click', function(){ openForm(code); });
  close.addEventListener('click', function(){
    var codeLink = form.querySelector('.xcodelink');
    if(pf.busy || (codeLink && codeLink.hidden)) return;
    if(code) code.hidden = false;
    offer.hidden = false;
    form.hidden = true;
    buy.setAttribute('aria-expanded','false');
    opener.focus();
  });
}

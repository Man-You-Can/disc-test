/* Покупка расширенного отчёта: блок «Купить» на странице отчёта и страницы «Спасибо» и «Оплата не прошла».
   Сборка вставляет этот файл в три страницы, когда в site.config.json задан payEndpoint — адрес сервера оплаты:
     POST <payEndpoint>/order   {code, email, source, lang, price} → {ok: true, order, key, url} или {ok: false, error}
                                (price — цена в рублях, которую показала форма, только в языке со специальной ценой; error 'offer expired' — её срок вышел)
     POST <payEndpoint>/status {order,key,proof}               → {ok: true, status: 'new' | 'paid' | 'sent' | 'failed' | 'refunded'}
   url — платёжная страница банка; после оплаты банк возвращает покупателя на …/extended-report/thanks/?order=<номер>,
   после отказа — на …/extended-report/failed/?order=<номер>. key — ключ заказа: по нему страница «Спасибо» спрашивает статус.
   Заказ, созданный в этом браузере, хранится в localStorage (disc.pay): номер, ключ, e-mail и отметки о сработавших целях.
   Цели Метрики: ext-page-buy (нажата «Купить»), ext-pay-start (заказ создан, переход на оплату), ext-pay-error (сервер оплаты
   не ответил или отказал), ext-pay-done (старая цель Prodamus на странице «Спасибо», с суммой), ext-pay-fail (страница «Оплата не прошла»). */
var PAY_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, PAY_EMAIL_MAX = 64;   // 64 знака — предел поля e-mail в кассовом чеке
function payTrack(goal, params){
  // Аналитика необязательна на каждом этапе оформления заказа.
  try{ if(window.discTrack) window.discTrack(goal, params); }catch(e){}
}
// После потери ответа ищем уже созданный заказ DISC. Второго запроса на создание нет.
function payOrderResponse(endpoint, path, body){
  var options = {method:'POST', body:JSON.stringify(body)};
  function request(url){
    return fetch(url, options).then(function(res){
      if(!res.ok && res.status >= 500) throw new Error('unavailable');
      return res.json();
    });
  }
  var result = request(endpoint + path);
  return path === '/order' ? result.catch(function(){ return request(endpoint + '/order/recover'); }) : result;
}
function payOrderFromUrl(){ var m = /[?&]order=([A-Za-z0-9_-]{4,50})(?:&|$)/.exec(location.search); return m ? m[1] : ''; }

/* Источник покупки для таблицы заказов: ?src=… в адресе (ссылки из письма, PDF, бота), иначе отметка экрана результата
   (sessionStorage disc.src: result-top, result-block), иначе services (пришли со страницы «Услуги») или page. */
function paySource(){
  var m = /[?&]src=([a-z0-9-]{1,20})(?:&|$)/.exec(location.search), s = '';
  try{ if(m) sessionStorage.setItem('disc.src', m[1]); s = sessionStorage.getItem('disc.src') || ''; }catch(e){ s = m ? m[1] : ''; }
  return s || (/\/services\/(?:$|[?#])/.test(document.referrer) ? 'services' : 'page');
}

/* Код результата для заказа — тот же формат, что у encodeResult на странице теста */
function payCode(r){
  function b64e(s){ return btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
  return 'DISC1.' + b64e(JSON.stringify({n:r.name||'', e:r.email||'', p:r.pos||'', t:r.t, m:r.m.join(''), l:r.l.join('')}));
}

/* Специальная цена на час после теста (T.offer — build.js, payOffer; сейчас только русская версия). Срок отсчитывается от более раннего
   из двух моментов: прохождение этого результата (r.t) и первое прохождение теста на этом устройстве (localStorage disc.offer — его ставит
   payOfferMark в конце теста, повторное прохождение срок не продлевает). Возвращает время окончания (мс) или 0. Сервер оплаты проверяет срок
   по r.t сам и цену вне срока не примет. */
function payOfferUntil(O, t, lsGet){
  if(!O) return 0;
  var a = Date.parse(t), s = lsGet ? lsGet('disc.offer') : null, b = s && Date.parse(s.t);
  if(isNaN(a)) return 0;
  return Math.min(a, b && !isNaN(b) ? b : a) + O.ms;
}
function payOfferMark(r, lsGet, lsSet){ if(!lsGet('disc.offer')) lsSet('disc.offer', {t: r.t}); }
/* обратный отсчёт: до часа — «59:59», дольше — «23:59:59» (срок специальной цены в панели бывает до суток) */
function payClock(ms){ var s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), two = function(n){ return (n < 10 ? '0' : '') + n; }; s %= 60;
  return h ? h + ':' + two(m) + ':' + two(s) : m + ':' + two(s); }

/* Формы покупки одной страницы: поле e-mail, кнопка «Купить», строка гарантии (T.guarantee) и условие оферты. Формы на странице
   работают вместе: e-mail набирается в одной — появляется в остальных, на время перехода к оплате все кнопки заняты.
   Ими пользуются страница отчёта (initPayBuy) и экран результата на главной (src/template.html: покупка без перехода на страницу отчёта).
   c: {T (тексты content.product.pay, noteHtml и errorHtml — готовая разметка; T.offer — специальная цена), endpoint, L, esc, lsGet, lsSet}.
   add({id, code, t, source, email, price, priceEl}) → {form, input, btn, st}: форма ещё не вставлена в страницу; price — цена крупно над кнопкой,
   priceEl — готовый элемент цены на странице (страница отчёта), t — время прохождения теста (для срока специальной цены).
   Пока специальная цена действует, вместо цены — зачёркнутая обычная и специальная, под кнопкой — обратный отсчёт; по окончании срока
   (или по ответу сервера «offer expired») формы показывают обычную цену. g.onOffer(fn) — fn(on) при смене цены (закреплённая кнопка).
   Специальная цена показывается, только когда она включена в панели (discOffer в src/common.js; с 2026-10-25): пока ответа нет — обычная цена;
   ответ сервера «offer off» (выключили, пока страница была открыта) — формы переходят на обычную цену. Цены и срок — из панели, когда ответ
   сервера уже есть (discPriceNow), иначе — со сборки (T.offer); ответ «price» (цену только что сменили) — формы спрашивают цены заново.
   Распродажа для подписчиков (с 2026-11-08; T.sale — тексты content.product.pay.sale, сервер — private/server/src/sale.js): форма, открытая по ссылке
   из письма распродажи (источник sale или sale2), показывает цену распродажи с отсчётом до конца её последнего дня — цены, срок и повод из ответа сервера
   (discOffer.data.sale[язык]; с 2026-11-12 распродажа бывает в несколько дней, повод — {occasion}, в языках ЕС — без зачёркнутой цены, T.sale.plain);
   переключатель специальной цены на неё не влияет. Сервер принимает цену распродажи только в её сутки, позже — «offer expired», и форма переходит на обычную цену.
   Те же формы — у отчёта «Большая пятёрка» (с 2026-11-16, src/bigfive.js; цены и скидки те же): c.orderPath — адрес заказа ('/bigfive/order'),
   c.body(code, email, o, price) — тело запроса, c.goals — цели {buy, start, error}, c.payKey — запись о заказе в браузере ('disc.bfpay': отметка покупки
   отчёта DISC не ставится), c.ownOffer — срок специальной цены только от времени этого теста (без отметки первого теста DISC на устройстве). */
function payForms(c){
  var T = c.T, esc = c.esc, O = T.offer || null, g = {busy:false, forms:[], subs:[], tick:0}, G = c.goals || {buy:'ext-page-buy', start:'ext-pay-start', error:'ext-pay-error'};
  /* включена ли специальная цена в панели (discOffer в src/common.js): true — да, false — нет, null — ответа ещё нет (до ответа — обычная цена) */
  function flag(){ if(typeof discOffer !== 'function') return true; return discOffer.on === true ? true : discOffer.on === false ? false : null; }
  /* числа для заказа и отсчёта: из ответа сервера (цены и срок из панели), пока его нет — со сборки */
  function nums(){ var n = typeof discPriceNow === 'function' ? discPriceNow() : null;
    return {price: n && n.offer ? n.offer : O ? O.price : 0, regular: n ? n.regular : O ? O.regular : 0, ms: n && n.minutes ? n.minutes * 60000 : O ? O.ms : 0}; }
  var pstr = function(x){ return typeof discPriceStr === 'function' ? discPriceStr(x) : x; };
  var num = function(v){ return typeof discNum === 'function' ? discNum(v) : String(v); };
  /* распродажа для формы f: {price, regular, start, end, day, to, occasion} из ответа сервера или null */
  function saleOf(f){ if(!T.sale || !/^sale/.test(f.source || '') || typeof discOffer !== 'function') return null;
    var d = discOffer.data, S = d && d.sale && d.sale[c.L.lang]; return S && +S.price > 0 ? S : null; }
  function saleDay(S){ var d = new Date((S.to || S.day) + 'T12:00:00Z'); try{ return d.toLocaleDateString(c.L.dateLocale, {day:'numeric', month:'long', timeZone:'UTC'}).replace(/ /g, '\u00a0'); }catch(e){ return S.day; } }
  if(typeof discOfferWatch === 'function') discOfferWatch(function(){ g.paint(); });
  g.onOffer = function(fn){ g.subs.push(fn); fn(g.on === true); };
  g.paint = function(){
    var now = Date.now(), any = false, ask = false, fl = flag(), N = nums();
    g.forms.forEach(function(f){
      // пришли по ссылке из письма подписчикам (source nl): срок — от времени теста в письме, как у сервера оплаты; более раннее прохождение на этом устройстве его не сокращает
      f.until = f.over ? 0 : payOfferUntil(O ? {ms: N.ms} : null, f.t, f.source === 'nl' || c.ownOffer ? null : c.lsGet);
      var on = f.until > now && fl === true; any = any || on; ask = ask || (f.until > now && fl === null);
      f.price = O ? (on ? N.price : N.regular) : N.regular;
      // каждая цена не переносится внутри себя; две цены (xdual) на узком экране мельче и при нехватке места встают в две строки
      var html = O ? (on ? '<s class="xold"><span class="vh">'+esc(O.regularLabel)+' </span>'+esc(pstr(O.regularText))+'</s> <span class="xnew">'+esc(pstr(O.priceText))+'</span>' : '<span class="xnew">'+esc(pstr(O.regularText))+'</span>') : null;
      // распродажа (ссылка из письма распродажи): цена распродажи и отсчёт до конца её дня; ответа сервера ещё нет — спросить
      var S = saleOf(f), sEnd = S ? Date.parse(S.end) : 0, sOn = !!S && !f.over && now < sEnd && now >= Date.parse(S.start) - 600000;
      if(T.sale && /^sale/.test(f.source || '') && typeof discOffer === 'function' && !discOffer.data && discOffer.on !== false) ask = true;
      if(sOn){ on = true; f.until = sEnd; f.price = +S.price;
        var reg = T.sale.regularTpl.replace('\u0001', num(+S.regular)), sp = T.sale.regularTpl.replace('\u0001', num(+S.price));
        html = T.sale.plain ? '<span class="xnew">'+esc(sp)+'</span>' : '<s class="xold"><span class="vh">'+esc(T.sale.regularLabel)+' </span>'+esc(reg)+'</s> <span class="xnew">'+esc(sp)+'</span>';
        var occ = (T.sale.occasions || {})[S.occasion] || (T.sale.occasions || {}).sale || '';
        if(f.dealB){ f.dealB.textContent = T.sale.cta.replace('{salePrice}', num(+S.price)).replace('{occasion}', occ); f.dealS.textContent = pstr(T.sale.note).replace('{day}', saleDay(S)); f.saleMode = true; } }
      else if(f.saleMode){ f.saleMode = false; f.dealB.textContent = pstr(O.cta); f.dealS.textContent = pstr(O.note); }   // распродажа кончилась — плашка снова о специальной цене
      /*DISC_EDITION*/ if(f.editionPrice){ html=f.editionPrice(html,on,N.regular,N.ms/60000); if(f.edition==='premium') on=false; }
      if(f.big && html !== null && f.big.innerHTML !== html){ f.big.innerHTML = html; f.big.classList.toggle('xdual', on && !(sOn && T.sale.plain)); }
      f.deal.hidden = !on; if(on){ f.clock.textContent = payClock(f.until - now); f.clock.classList.toggle('xlong', f.until - now >= 3600000); }
    });
    /*DISC_EDITION*/ if(g.updateBar) g.updateBar();
    if(ask && !g.asked){ g.asked = true; discOffer(c.endpoint + '/offer', function(){ g.paint(); }); }
    if(any !== g.on){ g.on = any; g.subs.forEach(function(fn){ fn(any); }); }
    if(any && !g.tick) g.tick = setInterval(g.paint, 1000);
    if(!any && g.tick){ clearInterval(g.tick); g.tick = 0; }
  };
  g.setBusy = function(on){ g.busy = on;
    /*DISC_EDITION*/ g.forms.forEach(function(f){ if(f.edition) { var box=f.form.querySelector('.edition-form'); if(box) box.disabled=on; } });
    g.forms.forEach(function(f){ f.btn.disabled = on; f.btn.textContent = on ? T.wait : T.button; }); };
  function clearCheckout(){
    if(!g.checkout) return;
    g.checkout.remove(); g.checkout = null;
    g.setBusy(false);
  }
  // возврат со страницы банка кнопкой «Назад»: браузер показывает сохранённую страницу с нажатой кнопкой
  window.addEventListener('pageshow', function(ev){ if(ev.persisted){ clearCheckout(); g.setBusy(false); } });
  g.add = function(o){
    var form = document.createElement('form'); form.className = 'xpay'; form.noValidate = true;
    // плашка специальной цены над полем e-mail: призыв «Успейте купить за 490 ₽», пояснение о сроке и крупный обратный отсчёт
    form.innerHTML = (O ? '<div class="xdeal" hidden><div class="xdeal-t"><b>'+esc(O.cta)+'</b><small>'+esc(O.note)+'</small></div>'+
        '<div class="xclock"><small>'+esc(O.left)+'</small><span aria-live="off"></span></div></div>' : '<div class="xdeal" hidden><span></span></div>')+
      // имя для отчёта (с 2026-11-01): только когда в результате имени нет — после экрана «Куда прислать результат?» человек оставляет один e-mail,
      // а расширенный отчёт именной (обложка и страницы); o.withName(имя) → код результата с этим именем (T.nameLabel — content.product.pay.nameLabel)
      (o.withName && T.nameLabel ? '<div class="field xname"><label for="'+o.id+'n">'+esc(T.nameLabel)+'</label><input type="text" id="'+o.id+'n" class="ym-disable-keys" autocomplete="name" maxlength="80" required>'+
        (T.nameHint ? '<span class="hint">'+esc(T.nameHint)+'</span>' : '')+'</div>' : '')+
      '<div class="field"><label for="'+o.id+'">'+esc(T.emailLabel)+'</label>'+
      '<input type="email" id="'+o.id+'" class="ym-disable-keys" autocomplete="email" inputmode="email" maxlength="'+PAY_EMAIL_MAX+'"'+(T.emailPlaceholder ? ' placeholder="'+esc(T.emailPlaceholder)+'"' : '')+' required></div>'+
      (o.price ? '<div class="xbuyact"><span class="xbig">'+esc(o.price)+'</span><button class="btn" type="submit">'+esc(T.button)+'</button></div>'
        : '<button class="btn" type="submit">'+esc(T.button)+'</button>')+
      // строка о странице оплаты Prodamus (на английском, в долларах или евро) — сразу под кнопкой, обычным шрифтом (content.product.pay.payPage, с 2026-10-26)
      (T.payPage ? '<p class="xppage">'+esc(T.payPage)+'</p>' : '')+
      (T.guarantee ? '<p class="xguar">'+esc(T.guarantee)+'</p>' : '')+
      '<p class="small sendstatus err" aria-live="polite" hidden></p><p class="xnote">'+T.noteHtml+'</p>'+
      // способы оплаты (с 2026-11-08): та же строка значков, что в подвале (payMethodsHtml в build.js)
      (T.methodsHtml || '')+
      (T.code ? payCodeHTML(T.code, o.id, esc) : '');
    var f = {form:form, input:form.querySelector('input[type=email]'), nameInput:form.querySelector('.xname input'), btn:form.querySelector('button'), st:form.querySelector('.sendstatus'), deal:form.querySelector('.xdeal'), clock:form.querySelector('.xdeal span'),
      big: o.priceEl || form.querySelector('.xbig'), t: o.t, source: o.source, until: 0, over: false, price: 0}, input = f.input, st = f.st;
    f.dealB = O ? form.querySelector('.xdeal-t b') : null; f.dealS = O ? form.querySelector('.xdeal-t small') : null;
    /* код результата для заказа: с полем имени — с введённым именем (оно же запоминается в браузере для следующих покупок и писем); null — имени нет */
    f.code = function(){
      if(!f.nameInput) return o.code;
      var n = f.nameInput.value.trim().replace(/\s+/g, ' ');
      if(n.length < 2){ f.st.textContent = T.nameRequired || T.nameLabel; f.st.hidden = false; f.nameInput.focus(); return null; }
      // Keep the account name out of the device's saved test and contact.
      if(n===g.accountName) return o.withName(n);
      var last = c.lsGet('disc.last'); if(last && last.t === o.t && !last.name){ last.name = n; c.lsSet('disc.last', last); }
      var who = c.lsGet('disc.who'); if(who && !who.name){ who.name = n; c.lsSet('disc.who', who); }
      return o.withName(n);
    };
    if(T.code) payCodeInit(c, g, f, o);
    var other = g.forms.filter(function(x){ return x.input.value; })[0];
    if(other) input.value = other.input.value;
    else if(o.email && String(o.email).length <= PAY_EMAIL_MAX) input.value = o.email;
    g.forms.push(f); g.paint();
    input.addEventListener('input', function(){ st.hidden = true; g.forms.forEach(function(x){ if(x.input !== input) x.input.value = input.value; }); });
    function fillAccountName(field){
      if(!field||field.value)return;
      let edited=false;
      field.addEventListener('input',()=>{edited=true});
      const reset=()=>{edited=true;if(g.accountName&&field.value===g.accountName)field.value=''};
      window.addEventListener('storage',e=>{if(e.key==='disc.portrait.changed')reset()});
      window.addEventListener('pagehide',reset,{once:true});
      fetch('https://api.disc-test.org/pay/portrait/report-name',{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionMode:'cookie'}),signal:window.AbortSignal?.timeout?.(6000)})
        .then(r=>r.json()).then(data=>{
          if(!edited&&field.isConnected&&!field.value&&data.ok&&data.name&&data.name.length<=field.maxLength){
            field.value=g.accountName=data.name;
          }
        }).catch(()=>{});
    }
    if(f.nameInput&&location.origin==='https://disc-test.org')fillAccountName(f.nameInput);
    if(f.nameInput){ var on = g.forms.filter(function(x){ return x.nameInput && x.nameInput.value; })[0]; if(on) f.nameInput.value = on.nameInput.value;
      f.nameInput.addEventListener('input', function(){ st.hidden = true; g.forms.forEach(function(x){ if(x.nameInput && x !== f) x.nameInput.value = f.nameInput.value; }); }); }
    form.addEventListener('input', clearCheckout);
    form.addEventListener('submit', function(ev){
      ev.preventDefault(); if(g.busy) return;
      if(f.coding){ f.redeem(); return; }   // форма в режиме кода доступа: Enter в поле — «Получить отчёт»
      var email = input.value.trim(), code = f.code();
      if(code === null) return;
      if(email.length > PAY_EMAIL_MAX || !PAY_EMAIL_RE.test(email)){ st.textContent = T.badEmail; st.hidden = false; input.focus(); return; }
      st.hidden = true; g.setBusy(true); payTrack(G.buy);
      // Content-Type не задаём: «простой» запрос без предварительного OPTIONS
      g.paint(); var price = f.price;
      var body = c.body ? c.body(code, email, o, price) : {code:code, email:email, source:o.source, lang:c.L.lang}; if(price) body.price = price;
      try{ if(window.discOrderAttribution) window.discOrderAttribution(body); }catch(e){}
      /*DISC_EDITION*/ if(f.edition) body.edition=f.edition;
      if(window.discReportProof) body.proof=window.discReportProof(true);
      payOrderResponse(c.endpoint, c.orderPath || '/order', body)
        .then(function(j){
          if(j && !j.ok && j.error === 'offer expired' && (O || saleOf(f))){ g.forms.forEach(function(x){ x.over = true; }); g.paint(); throw new Error(saleOf(f) ? 'sale over' : 'offer expired'); }
          // цену только что сменили в панели: формы спрашивают текущие цены и показывают обычную, покупатель нажимает «Купить» снова
          if(j && !j.ok && j.error === 'price'){ throw new Error('price'); }
          // специальную цену только что выключили в панели: формы переходят на обычную цену, покупатель видит её и нажимает «Купить» снова
          if(j && !j.ok && j.error === 'offer off' && O){ if(typeof discOfferSet === 'function') discOfferSet(false); g.paint(); throw new Error('offer off'); }
          if(!j || !j.ok || !j.url || !j.order) throw new Error((j && j.error) || 'bad response');
          var u = new URL(j.url, location.href);   // платёжная страница: только https (на локальной заглушке — тот же адрес, что у сайта)
          if(u.protocol !== 'https:' && u.origin !== location.origin) throw new Error('bad url');
          var link = document.createElement('a');
          link.href = u.href; link.textContent = T.checkout; link.rel = 'noreferrer';
          st.before(link); g.checkout = link;
          try{ c.lsSet(c.payKey || 'disc.pay', {order:String(j.order), key:String(j.key||''), email:email, t:Date.now(), price:price || 0, edition:f.edition}); }catch(e){}
          payTrack(G.start);
          // Если браузер запретил автоматический переход, остаётся обычная ссылка на тот же заказ.
          try{ location.assign(link.href); }catch(e){}
        })
        .catch(function(err){ g.setBusy(false); st.hidden = false;
          if(err && err.message === 'bad email'){ st.textContent = T.badEmail; input.focus(); }
          else if(err && err.message === 'offer expired'){ st.textContent = O.expired; }
          else if(err && err.message === 'sale over'){ st.textContent = pstr(T.sale.expired); }
          else if(err && err.message === 'offer off'){ st.textContent = O.regularLabel + ': ' + pstr(O.regularText); }
          else if(err && err.message === 'price' && O && typeof discOfferRefresh === 'function'){ st.hidden = true; discOfferRefresh(c.endpoint + '/offer', function(){ g.paint(); st.textContent = g.on ? pstr(O.cta) : O.regularLabel + ': ' + pstr(O.regularText); st.hidden = false; }); }
          else { st.innerHTML = T.errorHtml; payTrack(G.error); } });
    });
    return f;
  };
  return g;
}

/* Код доступа (с 2026-10-22; T.code — тексты content.product.pay.code, есть, когда в site.config.json включены accessCodes): организация купила
   отчёты пакетом и раздала людям коды. Ссылка под формой покупки переключает форму в режим кода: цена, «Купить» и условия покупки прячутся,
   появляются поле кода и «Получить отчёт»; поле e-mail общее. Запрос:
     POST <payEndpoint>/code  {voucher, code, email, lang, source} → {ok: true} или {ok: false, error: 'no code' | 'used' | 'expired' | 'bad email' | …}
   Сервер проверяет код и ставит задание на отчёт; оплаты нет. После успеха устройство помнит, что отчёт получен (disc.pay.done — как после покупки:
   продающие элементы больше не показываются). Цель Метрики ext-code-done. */
function payCodeHTML(X, id, esc){
  return '<div class="xcode"><button type="button" class="link xcodelink" aria-expanded="false">'+esc(X.link)+'</button>'+
    '<div class="xcodebox" hidden><div class="field"><label for="'+id+'Code">'+esc(X.label)+'</label>'+
    '<input type="text" id="'+id+'Code" class="xcodein" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="'+esc(X.placeholder)+'"></div>'+
    '<button class="btn" type="button">'+esc(X.button)+'</button>'+
    '<p class="small sendstatus" aria-live="polite" hidden></p><p class="xnote">'+X.noteHtml+'</p></div></div>';
}
function payCodeInit(c, g, f, o){
  var X = c.T.code, esc = c.esc, form = f.form, link = form.querySelector('.xcodelink'), box = form.querySelector('.xcodebox'),
    inp = box.querySelector('input'), btn = box.querySelector('button'), st = box.querySelector('.sendstatus'), done = false;
  function say(kind, html){ st.className = 'small sendstatus' + (kind ? ' ' + kind : ''); st.innerHTML = html; st.hidden = false; }
  link.addEventListener('click', function(){
    f.coding = !f.coding; form.classList.toggle('xcoding', f.coding); box.hidden = !f.coding; f.st.hidden = true;
    link.textContent = f.coding ? X.back : X.link; link.setAttribute('aria-expanded', String(f.coding));
    if(f.coding) (f.input.value.trim() ? inp : f.input).focus();
  });
  // партия с отчётом о команде (с 2026-11-16): сервер отвечает error 'team' — карточка с вопросом о согласии, код уходит ещё раз с share: true или false
  var teamBox = null;
  function teamCard(org){
    var TT = X.team; if(!TT) return false;
    if(!teamBox){ teamBox = document.createElement('div'); teamBox.className = 'xteam'; box.insertBefore(teamBox, st); }
    teamBox.innerHTML = '<p class="xteam-k">'+esc(TT.kicker)+'</p><p class="xteam-h">'+esc(org ? TT.title.replace('{org}', org) : TT.titleNoOrg)+'</p>'+
      '<p>'+esc(TT.text)+'</p><ul>'+TT.list.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('')+'</ul><p class="xteam-not">'+esc(TT.not)+'</p>'+
      '<button class="btn" type="button" data-share="1">'+esc(TT.share)+'</button><button class="link xteam-skip" type="button" data-share="0">'+esc(TT.skip)+'</button>'+
      '<p class="xnote">'+TT.noteHtml+'</p>';
    btn.hidden = true; inp.disabled = true; f.input.disabled = true; box.classList.add('xteaming');
    [].forEach.call(teamBox.querySelectorAll('[data-share]'), function(b){ b.addEventListener('click', function(){ f.redeem(b.getAttribute('data-share') === '1'); }); });
    try{ teamBox.scrollIntoView({block: 'nearest'}); }catch(e){}
    return true;
  }
  f.redeem = function(share){
    if(share !== true && share !== false) share = undefined;
    if(done || g.busy) return;
    var email = f.input.value.trim(), voucher = inp.value.trim();
    if(email.length > PAY_EMAIL_MAX || !PAY_EMAIL_RE.test(email)){ say('err', esc(X.badEmail)); f.input.focus(); return; }
    if(voucher.replace(/[^A-Za-z0-9]/g, '').length < 4){ say('err', esc(X.empty)); inp.focus(); return; }
    var code = f.code(); if(code === null) return;
    btn.disabled = true; btn.textContent = X.wait; st.hidden = true;
    if(teamBox) [].forEach.call(teamBox.querySelectorAll('button'), function(b){ b.disabled = true; });
    var body = {voucher:voucher, code:code, email:email, lang:c.L.lang, source:o.source}; if(share !== undefined) body.share = share;
    fetch(c.endpoint + '/code', {method:'POST', body: JSON.stringify(body)})
      .then(function(res){ return res.text(); })
      .then(function(txt){ var j = null; try{ j = JSON.parse(txt); }catch(e){}
        if(!j) throw new Error('bad response');
        if(!j.ok && j.error === 'team' && teamCard(String(j.org || ''))){ btn.disabled = false; btn.textContent = X.button; return; }
        if(!j.ok){ var e = new Error(String(j.error || 'bad response')); throw e; }
        done = true; inp.disabled = true; f.input.disabled = true; btn.hidden = true; link.hidden = true;
        if(teamBox){ teamBox.parentNode.removeChild(teamBox); teamBox = null; box.classList.remove('xteaming'); }
        say('ok', esc(X.done.replace('{to}', email)) + (X.team && j.shared === true ? '<br>' + esc(X.team.doneShared) : X.team && j.shared === false ? '<br>' + X.team.doneSkipHtml : ''));
        if(j.shared !== undefined) payTrack(j.shared ? 'team-share' : 'team-skip');
        try{ var p = c.lsGet('disc.pay') || {}; if(!p.done) c.lsSet('disc.pay', {code:true, email:email, t:Date.now(), done:true}); }catch(e){}
        /*DISC_EDITION*/ if(g.hideBar) g.hideBar();
        try{ var gg = c.lsGet && c.lsGet('disc.gift'); if(gg && String(gg.code).replace(/[^A-Za-z0-9]/g, '').toUpperCase() === voucher.replace(/[^A-Za-z0-9]/g, '').toUpperCase()){ c.lsSet('disc.gift', null); payTrack('gift-redeem'); } }catch(e){}
        payTrack('ext-code-done'); })
      .catch(function(err){ var m = err && err.message;
        if(!done){ btn.disabled = false; btn.textContent = X.button; if(teamBox) [].forEach.call(teamBox.querySelectorAll('button'), function(b){ b.disabled = false; }); }
        if(m === 'no code') say('err', esc(X.bad));
        else if(m === 'used') say('err', X.usedHtml);
        else if(m === 'expired') say('err', esc(X.expired));
        else if(m === 'bad email'){ say('err', esc(X.badEmail)); f.input.focus(); }
        else say('err', X.errorHtml); });
  };
  btn.addEventListener('click', function(){ f.redeem(); });
  // код подарочного сертификата (с 2026-11-14): получатель открыл ссылку или QR-код с сертификата (/ru/gift/#g=<код>, src/gift.js) — код запомнен в браузере;
  // форма сразу в режиме кода и с этим кодом, без фокуса (страница не прыгает к форме). После успешного ввода запись удаляется
  var gc = null; try{ gc = c.lsGet && c.lsGet('disc.gift'); }catch(e){}
  if(gc && gc.code && !f.coding){ inp.value = String(gc.code).replace(/(.{4})(?=.)/g, '$1-'); f.coding = true; form.classList.add('xcoding'); box.hidden = false;
    link.textContent = X.back; link.setAttribute('aria-expanded', 'true'); }
}

/* Страница отчёта: у кого результат сохранён на этом устройстве (disc.last), тому блок покупки (.xbuy) превращается в форму
   с полем e-mail и кнопкой «Купить». c: {T (тексты content.product.pay, noteHtml и errorHtml — готовая разметка), endpoint, L, esc, lsGet, lsSet} */
function initPayBuy(c){
  // результат — из адреса страницы (ссылка из PDF краткого отчёта или письма: #r=DISC1.…, функция resultFromUrl вставляется сборкой), иначе сохранённый на устройстве
  var T = c.T, r = (typeof resultFromUrl === 'function' && resultFromUrl()) || c.lsGet('disc.last'); if(!r || !r.t || !r.m || !r.l || !r.m.join) return;
  var d = new Date(r.t), date = isNaN(d) ? '' : d.toLocaleDateString(c.L.dateLocale, {day:'numeric', month:'long', year:'numeric'});
  var code = payCode(r), source = paySource(), g = payForms(c);
  [].forEach.call(document.querySelectorAll('.xbuy'), function(box, i){
    var old = box.querySelector('a.btn'), price = box.querySelector('.price'), guar = box.querySelector('.xguar'), pv = null;
    box.querySelector('h2').textContent = T.title.replace('{date}', date);
    box.querySelector('div p').textContent = T.text;
    // цена «Стоимость 790 ₽»: сама сумма — в своём элементе, им управляет форма (зачёркнутая обычная цена и специальная, пока та действует)
    if(price && T.offer){ var sm = price.querySelector('small'); pv = document.createElement('span'); pv.textContent = T.offer.regularText;
      price.textContent = ''; if(sm) price.appendChild(sm); price.appendChild(pv); }
    var f = g.add({id:'payEmail' + i, code:code, t:r.t, source:source, email:r.email, priceEl:pv,
      withName: String(r.name||'').trim() ? null : function(n){ return payCode(Object.assign({}, r, {name: n})); }});
    if(price) f.form.insertBefore(price, f.btn);
    if(old) old.parentNode.removeChild(old);
    if(guar) guar.parentNode.removeChild(guar);   // строка гарантии без формы (сборка) — в форме она своя
    box.appendChild(f.form);
  });
  /*DISC_EDITION*/ if(c.editions) editionForms(g,c);
}

/* Заказ для страниц «Спасибо» и «Оплата не прошла»: номер из адреса; mine — заказ создан в этом браузере (тогда известны e-mail и ключ) */
function payOrder(c){
  var rec = c.lsGet('disc.pay'), order = payOrderFromUrl() || (rec && rec.order) || '';
  return {order: order, rec: rec && rec.order && rec.order === order ? rec : null};
}

/* «Спасибо»: e-mail покупателя в первом абзаце, номер заказа, статус (оплата получена → отчёт отправлен), старая цель ext-pay-done только у Prodamus.
   c: {T (content.product.pay.thanks), endpoint, price, currency (RUB, USD или EUR — валюта языка), lsGet, lsSet, $} */
function reportOrderLabel(c, edition){
  if(!c.labels || !/^(standard|premium)$/.test(edition)) return;
  var el=c.$('#orderedReport');
  if(el) el.textContent=c.labels[edition];
  var retry=document.querySelector('.payretry a');
  if(retry) retry.href='../?edition='+edition+'#buy';
}
function initPayThanks(c){
  var T = c.T, $ = c.$, o = payOrder(c), rec = o.rec, lead = $('#payLead'), ord = $('#payOrder'), st = $('#payStatus');
  reportOrderLabel(c, (rec && rec.edition) || new URLSearchParams(location.search).get('edition'));
  if(rec && rec.email){ lead.textContent = T.leadEmail.replace('{email}', rec.email); lead.classList.add('ym-hide-content'); }
  if(o.order){ ord.textContent = T.order.replace('{order}', o.order); ord.hidden = false; }
  if(!rec) return;
  if(!rec.done){ rec.done = true; c.lsSet('disc.pay', rec); if(c.currency && c.currency !== 'RUB') payTrack('ext-pay-done', {order_price: rec.price || c.price, currency: c.currency || 'RUB'}); }
  if(!rec.key || !c.endpoint) return;
  var TEXT = {'new': T.statusWait, paid: T.statusPaid, sent: T.statusSent}, tries = 0;
  (function ask(){
    fetch(c.endpoint + '/status', {method:'POST',credentials:'omit',referrerPolicy:'no-referrer',body:JSON.stringify({order:rec.order,key:rec.key,proof:window.discReportProof && window.discReportProof()})})
      .then(function(res){ return res.json(); })
      .then(function(j){ var s = j && j.ok ? String(j.status) : '';
        if(j && j.ok && j.edition) reportOrderLabel(c, j.edition);
        if(TEXT[s]){ st.textContent = TEXT[s]; st.className = 'small sendstatus' + (s === 'new' ? '' : ' ok'); st.hidden = false; } else st.hidden = true;
        if(window.discReportAction) window.discReportAction(st,j,rec.order,rec.key,function(){location.reload();});/*__ON_PAY_STATUS__*/
        if(!j.reportReady && (s === 'new' || s === 'paid') && ++tries < 28) setTimeout(ask, 4000); })
      .catch(function(){ if(++tries < 30) setTimeout(ask, 8000); });
  })();
}

/* «Оплата не прошла»: номер заказа и цель ext-pay-fail один раз на заказ. c: {T (content.product.pay.fail), lsGet, lsSet, $} */
function initPayFail(c){
  var o = payOrder(c), rec = o.rec, ord = c.$('#payOrder');
  if(o.order){ ord.textContent = c.T.order.replace('{order}', o.order); ord.hidden = false; }
  reportOrderLabel(c, (rec && rec.edition) || new URLSearchParams(location.search).get('edition'));
  if(rec && !rec.fail){ rec.fail = true; c.lsSet('disc.pay', rec); payTrack('ext-pay-fail'); }
}

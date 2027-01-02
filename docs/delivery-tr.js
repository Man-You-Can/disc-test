// Покупка DISC должна переживать смену ведущего сервера и устаревший DNS.
(function (w) {
  'use strict';
  if (!w.fetch || !w.AbortController || w.fetch.discRoutes) return;
  var nativeFetch = w.fetch.bind(w), base = 'https://api.disc-test.org';
  var a = 'https://api1.disc-test.org', b = 'https://api2.disc-test.org';
  var preferred = a, goodUntil = 0, checking;
  function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function send(host, path, init, ms) {
    if (!ms || init.signal) return nativeFetch(host + path, init);
    var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, ms);
    function done(r) { clearTimeout(timer); return r; }
    return nativeFetch(host + path, Object.assign({}, init, { signal:ctrl.signal }))
      .then(done, function (e) { done(); throw e; });
  }
  function probe(host) {
    return send(host, '/stats', {credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'}, 3200)
      .then(function (r) { if (!r.ok) throw Error('API'); return r.json(); })
      .then(function () { return host; });
  }
  // Перед записью проверяем доступность без передачи данных покупателя.
  function ready() {
    if (Date.now() < goodUntil) return Promise.resolve(preferred);
    if (!checking) {
      var timer;
      checking = new Promise(function (resolve) {
        var failures = 0, other = preferred === a ? b : a;
        function fail() { if (++failures === 2) resolve(null); }
        probe(preferred).then(resolve, fail);
        timer = setTimeout(function () { probe(other).then(resolve, fail); }, 200);
      }).then(function (host) {
        clearTimeout(timer);
        checking = null;
        if (host) { preferred = host; goodUntil = Date.now() + 15000; }
        return host;
      });
    }
    return checking;
  }
  function route(url, init) {
    if (typeof url !== 'string' || (url !== base && url.indexOf(base + '/') !== 0))
      return nativeFetch.apply(null, arguments);
    var path = url.slice(base.length) || '/', opts = init || {};
    var method = (opts.method || 'GET').toUpperCase();
    if (opts.keepalive || opts.mode === 'no-cors') return nativeFetch((goodUntil > Date.now() ? preferred : base) + path, opts);
    var create = method === 'POST' && path === '/pay/order';
    var read = method === 'GET' || method === 'HEAD';
    var lookup = method === 'POST' && /^\/pay\/(status|order\/recover|report)$/.test(path);
    var replay = read || lookup;
    if (create && typeof opts.body === 'string') {
      try {
        var order = JSON.parse(opts.body);
        order.attempt = Array.from(w.crypto.getRandomValues(new Uint8Array(24)), function(n) { return ('0' + n.toString(16)).slice(-2); }).join('');
        opts = Object.assign({}, opts, {body:JSON.stringify(order)});
        replay = true;
      } catch (_) {}
    }
    var until = Date.now() + (create ? 55000 : lookup ? 15500 : 7500);
    function retryable() { return Date.now() < until && !(opts.signal && opts.signal.aborted); }
    function choose() {
      if (opts.signal && opts.signal.aborted) return Promise.reject(Error('aborted'));
      return ready().then(function (host) {
        if (host) return host;
        if (retryable()) return wait(1400).then(choose);
        return base;
      });
    }
    function attempt(host, second) {
      var ms = !replay ? 0 : create ? 16000 : path === '/pay/report' ? 35000 : 6000;
      function next(err, response) {
        goodUntil = 0;
        preferred = host === a ? b : a;
        if (second || !replay || !retryable()) {
          if (response) return response;
          throw err;
        }
        return choose().then(function (chosen) { return attempt(chosen, true); });
      }
      return send(host, path, opts, ms).then(function (r) {
        if (r.status >= 500) return next(null, r);
        if (r.ok && host !== base) { preferred = host; goodUntil = Date.now() + 15000; }
        if (!create || !r.ok || !replay || !r.clone) return r;
        // Конкурирующий запрос ещё ждёт ответа банка. Проверяем только существующий заказ.
        function checkPending(res) {
          return res.clone().json().then(function (data) {
            if (data.error !== 'pending' || !retryable()) return res;
            return wait(1800).then(choose).then(function (h) {
              return send(h, '/pay/order/recover', opts, 5500);
            }).then(checkPending);
          });
        }
        return checkPending(r);
      }, next);
    }
    return (read ? Promise.resolve(preferred) : choose()).then(function (h) { return attempt(h, false); });
  }
  route.discRoutes = true;
  w.fetch = route;
})(window);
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
// Сборка передаёт только переводы текущей страницы и адрес API.
(function (endpoint, strings) {
  'use strict';
  // Записываем случайный секрет при покупке. Его нет ни в URL, ни в письмах.
  window.discReportProof=function(create) {
    try {
      var name='disc.report.browser', value=localStorage.getItem(name);
      if (value && /^[a-f0-9]{48}$/.test(value)) return value;
      if (create) {
        value=Array.from(crypto.getRandomValues(new Uint8Array(24)),function(n){return ('0'+n.toString(16)).slice(-2);}).join('');
        localStorage.setItem(name,value);
        return value;
      }
    } catch (_) {}
    return '';
  };
  var warnings, notes = new WeakMap();
  function domainOf(el) {
    var parts = el.value.trim().toLowerCase().split('@');
    return parts.length === 2 && parts[0] && parts[1].indexOf('.') > 0 ? parts[1] : '';
  }
  function check(event) {
    var field = event.target;
    if (!field.matches || !field.matches('input[type=email],input[autocomplete=email],input[inputmode=email]')) return;
    var domain = domainOf(field), note = notes.get(field);
    if (note) { note.hidden = true; note.style.display='none'; }
    if (!domain || !window.crypto || !window.crypto.subtle || !window.TextEncoder) return;
    // Проверяем локально. Адрес и домен не попадают в запрос.
    if (!warnings) warnings = fetch(endpoint+'/mail-warnings',{credentials:'omit',referrerPolicy:'no-referrer'})
      .then(function(r){return r.json();}).then(function(j){return j.hashes || [];})
      .catch(function(){warnings=null;return [];});
    Promise.all([warnings,window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(domain))]).then(function(values) {
      if (!field.isConnected || domainOf(field)!==domain) return;
      var hex = Array.from(new Uint8Array(values[1]),function(n){return ('0'+n.toString(16)).slice(-2);}).join('');
      if (values[0].indexOf(hex)<0) return;
      note = notes.get(field);
      if (!note) {
        note=document.createElement('span');
        note.setAttribute('role','status');
        note.style.cssText='display:block;flex-basis:100%;grid-column:1/-1;font-size:14px;line-height:1.45;margin:6px 0;padding:9px 12px;border-radius:8px;color:#704200;background:#fff2cf;white-space:normal';
        field.insertAdjacentElement('afterend',note);
        notes.set(field,note);
      }
      note.textContent=strings.warning;
      note.hidden=false;
      note.style.display='block';
    }).catch(function(){});
  }
  ['input','change','focusin'].forEach(function(type){document.addEventListener(type,check,true);});
  window.discReportAction=function(anchor,info,order,key,recheck) {
    if (!anchor || !info || !info.ok || !key || (info.status!=='paid' && !info.reportReady)) return;
    var box=anchor._reportBox;
    if (!box) {
      box=document.createElement('div');
      box.style.margin='12px 0';
      box.innerHTML='<button type="button" class="btn" style="white-space:normal;height:auto"></button><p class="small" role="status" hidden></p>';
      anchor.insertAdjacentElement('afterend',box);
      anchor._reportBox=box;
    }
    var button=box.firstChild, error=box.lastChild;
    button.textContent=info.reportReady ? strings.download : strings.check;
    button.onclick=function(){
      error.hidden=true;
      if (!info.reportReady) {
        button.disabled=true;
        recheck();
        setTimeout(function(){button.disabled=false;},4000);
        return;
      }
      button.disabled=true;
      fetch(endpoint+'/report',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
        body:JSON.stringify({order:order,key:key,proof:window.discReportProof()})})
        .then(function(r){
          if(!r.ok || !/^application\/pdf\b/i.test(r.headers.get('Content-Type') || '')) throw Error();
          return r.blob();
        }).then(function(blob){
          var a=document.createElement('a'), url=URL.createObjectURL(blob);
          a.href=url; a.download='DISC-Report.pdf'; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function(){URL.revokeObjectURL(url);},60000);
        }).catch(function(){error.textContent=strings.unavailable;error.hidden=false;})
        .then(function(){button.disabled=false;});
    };
  };
})("https://api.disc-test.org/pay",{"warning":"Bu alan adını kullanan adreslere gönderilen e-postalar çoğu zaman ulaşmıyor. Mümkünse başka bir adres kullanın. Dilerseniz bu adresle de devam edebilirsiniz.","download":"Raporu PDF olarak indir","check":"PDF’nin hazır olup olmadığını kontrol et","unavailable":"Dosya şu anda kullanılamıyor. Lütfen daha sonra tekrar deneyin."});

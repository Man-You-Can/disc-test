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

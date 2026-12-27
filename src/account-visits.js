// One random key per cabinet visit. Across visits only the gap in calendar
// days is sent, so a period can count browsers without a persistent ID.
module.exports = function accountVisits(config, kind, lang) {
  const noop = () => {};
  if (!config || location.hostname !== config.host || navigator.webdriver || window.top !== window.self) return noop;
  const key = 'disc.accountVisit.' + kind;
  let visit, visible = false, signed = false, login = '';
  const dayOf = ms => Math.floor((ms + 10800000) / 86400000);
  const gap = (day, last) => Number.isInteger(last) && last <= day ? Math.min(367, day - last) : -1;
  function send(step) {
    try {
      if (!visit) return;
      const {id, lang, gap, localGap, entry} = visit;
      fetch(config.url, {method:'POST', credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', keepalive:true,
        body:JSON.stringify({action:'accountVisit', token:config.token, kind, id, lang, gap, localGap, entry, step})}).catch(noop);
    } catch {}
  }
  function open() {
    try {
      const now = Date.now(), day = dayOf(now);
      let stored, available = true;
      try {
        if (localStorage.getItem('disc.nostat') === '1') return;
        stored = JSON.parse(localStorage.getItem(key));
      } catch { available = false; }
      const previous = stored?.at;
      const days = stored?.days || {};
      if (previous <= now && now - previous < 1800000 && dayOf(previous) === day && stored.visit?.id) {
        visit = stored.visit;
      } else {
        visit = {id:crypto.randomUUID(), lang, gap:gap(day, dayOf(previous)), localGap:gap(day, days[lang]),
          entry:kind === 'company' && location.pathname.endsWith('/tests/') ? 'tests' : 'main'};
        days[lang] = day;
      }
      try {
        if (available) localStorage.setItem(key, JSON.stringify({at:now, visit, days}));
      } catch { available = false; }
      if (!available) visit.gap = visit.localGap = -2;
      send('open');
      if (login || signed) send(login || 'signed');
    } catch {}
  }
  function show() {
    if (visible || document.visibilityState !== 'visible') return;
    visible = true;
    document.removeEventListener('visibilitychange', show);
    try {
      if (navigator.locks) return void navigator.locks.request(key, open).catch(open);
    } catch {}
    open();
  }
  document.addEventListener('visibilitychange', show);
  show();
  return step => {
    if (step === 'signed') {
      if (signed || login) return;
      signed = true;
    } else login = step;
    send(step);
  };
};

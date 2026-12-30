// The browser alone knows its history. Each completion has a fresh delivery
// key and carries only the adjacent pair and anonymous day gaps for counting.
module.exports = function testPath(config, kinds) {
  if (!config || location.hostname !== config.host || navigator.webdriver ||
      window.self !== window.top || /\bClaude\//.test(navigator.userAgent)) return;
  const key = 'selfmio.testPath.v1';
  const day = () => Math.floor((Date.now() + 10800000) / 86400000);
  const noop = () => {};
  const allowed = () => {
    const consent = (localStorage.getItem('disc.consent') || '').replace(/"/g, '');
    return localStorage.getItem('disc.nostat') !== '1' && consent !== 'essential' &&
      (!config.optin || consent === 'analytics');
  };
  function read() {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  }
  function change(fn) {
    const run = () => { try { if (allowed()) fn(read()); } catch {} };
    try {
      if (navigator.locks) return void navigator.locks.request(key, run).catch(noop);
      run();
    } catch {}
  }
  const inFlight = new Set();
  function send(event) {
    // Rebuild an allowlisted payload even for a retry from local storage.
    const {id, test, prev, date, same, gaps} = event;
    if (!kinds.includes(test) || (prev !== '' && !kinds.includes(prev)) ||
        typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id) || inFlight.has(id) ||
        !Number.isInteger(date) || !Number.isInteger(same) || !Array.isArray(gaps) ||
        gaps.length >= kinds.length || !gaps.every(Number.isInteger)) return;
    inFlight.add(id);
    fetch(config.url, {method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
      redirect:'error', keepalive:true, body:JSON.stringify({
        action:'testPath', token:config.token, id, test, prev, date, same, gaps
      })}).then(r => r.json()).then(r => {
        if (r.ok) change(state => {
          if (!state.pending?.some(e => e.id === id)) return;
          state.pending = state.pending.filter(e => e.id !== id);
          localStorage.setItem(key, JSON.stringify(state));
        });
      }).catch(noop).finally(() => inFlight.delete(id));
  }
  const queued = (state, today) => Array.isArray(state.pending) ?
    state.pending.filter(e => e && e.date >= today-1 && e.date <= today).slice(-10) : [];
  change(state => queued(state, day()).forEach(send));
  window.testPath = test => change(state => {
    if (!kinds.includes(test)) return;
    const date = day(), last = {}, gaps = [];
    for (const k of kinds) {
      const t = state.last?.[k];
      if (!Number.isInteger(t) || t < date-365 || t > date) continue;
      last[k] = t;
      if (k !== test) gaps.push(date-t);
    }
    const prev = kinds.includes(state.prev) && Object.hasOwn(last, state.prev) ? state.prev : '';
    if (!prev) { gaps.length = 0; for (const k of kinds) delete last[k]; }
    const same = last[test] == null ? 366 : date-last[test];
    const event = {id:crypto.randomUUID(), date, test, prev, same, gaps:gaps.sort((a,b) => a-b)};
    last[test] = date;
    const pending = [...queued(state, date), event];
    localStorage.setItem(key, JSON.stringify({last, prev:test, pending}));
    pending.forEach(send);
  });
};

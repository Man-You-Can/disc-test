// Самостоятельный счётчик. Результат теста, ответы и адрес сюда не передаются.
module.exports = function testActivity(test, endpoint, token, host) {
  if (location.hostname !== host || navigator.webdriver || /\bClaude\//.test(navigator.userAgent)) return;
  const seen = {};
  window.testActivity = step => {
    if (step === 'finish') window.testPath?.(test);
    try {
      const key = 'disc.activity.' + test + '.' + step;
      const day = new Date(Date.now() + 10800000).toISOString().slice(0, 10);
      let again = seen[step] === day;
      try {
        if (localStorage.getItem('disc.nostat') === '1') return;
        again ||= localStorage.getItem(key) === day;
        localStorage.setItem(key, day);
      } catch {}
      seen[step] = day;
      fetch(endpoint, {method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        body: JSON.stringify({action: 'testActivity', token, test, step, again})}).catch(() => {});
    } catch {}
  };
};

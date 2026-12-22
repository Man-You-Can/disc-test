(() => {
  const root = document.getElementById('disc-founder-__LANG__');
  const select = root.querySelector('#df-locale');
  select.addEventListener('change', () => {
    const code = select.value;
    if (!Object.hasOwn(LANG_PATH, code) || code === L.lang) return;
    lsSet('disc.lang', code);
    location.assign(langHref(code));
  });
  window.addEventListener('pageshow', () => { select.value = L.lang; });

  // Сохраняем две строки заголовка и отступ до отметок на бумажной анкете.
  const title = root.querySelector('h1'), count = root.querySelector('.df-history b');
  const labels = Array.from(root.querySelectorAll('.df-story-visual text')).slice(1);
  function width(text) {
    const range = document.createRange();
    range.selectNodeContents(text);
    return range.getBoundingClientRect().width;
  }
  function fit(el, size) {
    const scale = (el.clientWidth - 3) / size;
    if (scale > 0 && scale < 1) el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * scale * 0.995 + 'px';
  }
  function measure() {
    title.style.fontSize = count.style.fontSize = '';
    title.style.whiteSpace = 'nowrap';
    fit(title, Math.max(width(title.firstChild), width(title.querySelector('span').firstChild)));
    title.style.whiteSpace = '';
    fit(count, width(count.firstChild));
    labels.forEach((el, i) => {
      const size = (i === 0 ? 12 : 14) + (L.dir === 'rtl' ? 1 : 0);
      el.style.fontSize = size + 'px';
      const length = el.getComputedTextLength();
      if (length > 127) el.style.fontSize = size * 126 / length + 'px';
    });
  }
  measure();
  document.fonts.ready.then(measure);
  window.addEventListener('resize', measure);
})();

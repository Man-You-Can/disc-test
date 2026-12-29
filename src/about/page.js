// Подгоняем подписи в иллюстрации и число прохождений под шрифт языка.
(() => {
  const root = document.querySelector('.founder');
  const count = root.querySelector('.df-history b');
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
    count.style.fontSize = '';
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

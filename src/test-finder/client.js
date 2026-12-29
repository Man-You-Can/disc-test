(() => {
  'use strict';
  const root = document.getElementById('finder');
  const get = selector => root.querySelector(selector);
  const rows = new Map(Array.from(root.querySelectorAll('.testline'), row => [row.dataset.key, row]));
  const columns = [...root.querySelectorAll('.compare-one')];
  const selectors = columns.map(col => col.querySelector('select'));
  const button = get('.show-samples');
  const phone = window.matchMedia('(max-width:680px)');
  const articles = [...root.querySelectorAll('[data-pair]')];
  let customSamples = false;

  function samples(show) {
    get('.pairview').classList.toggle('show',show);
    button.setAttribute('aria-expanded',String(show));
    const label = button.querySelector('span');
    label.textContent = show ? label.dataset.hide : label.dataset.show;
  }
  function split(el, full, short) {
    if (!short || short === full) {
      el.textContent = full;
      return;
    }
    const wide = document.createElement('span'), narrow = document.createElement('span');
    wide.className = 'wide';
    narrow.className = 'narrow';
    wide.textContent = full;
    narrow.textContent = short;
    el.replaceChildren(wide, narrow);
  }

  // Reuse the static list. Keep the actual selects and links so focus and tracking survive a change.
  function updateColumn(key, side) {
    const row = rows.get(key), info = row.dataset;
    const find = sel => columns[side].querySelector(sel);
    const copy = sel => row.querySelector(sel).cloneNode(true);
    find('.symbol').replaceWith(copy('.symbol'));
    split(find('.name'), info.title, info.mini);
    find('h3').textContent = row.querySelector('h3').textContent;
    find('.minutes').textContent = info.time;
    split(find('.facts'), row.querySelector('.format').textContent, info.brief);
    find('.effort .track')?.remove();
    if (row.querySelector('.duration .track')) find('.effort').append(copy('.duration .track'));
    find('.compare-out').textContent = info.out;
    find('.sm-head b').textContent = row.querySelector('.insight strong').textContent;
    find('.drawing').replaceWith(copy('.drawing'));
    find('.sm-sample p').textContent = row.querySelector('.insight p').textContent;
    const source = row.querySelector('.action');
    for (const name of ['href','data-goal','aria-label']) find('.action').setAttribute(name,source.getAttribute(name));
  }

  function compare(a, b) {
    if (!rows.has(a) || !rows.has(b) || a === b) return;
    const pair = [a,b];
    selectors.forEach((select,i) => {
      for (const option of select.options) option.disabled = option.value === pair[1-i];
      select.value = pair[i];
      updateColumn(pair[i],i);
    });
    let matched = false;
    for (const article of articles) {
      article.hidden = ![a+'-'+b,b+'-'+a].includes(article.dataset.pair);
      if (!article.hidden) matched = true;
    }
    const hint = get('.purpose');
    hint.hidden = matched;
    if (!matched) {
      hint.replaceChildren();
      for (const key of pair) {
        const d = rows.get(key).dataset;
        const name = document.createElement('strong');
        name.textContent = d.title;
        hint.append(name, ' — ' + d.purpose + '. ');
      }
    }
  }

  root.addEventListener('click', event => {
    const hit = event.target.closest('button');
    if (!hit) return;
    if (hit === button) {
      customSamples = true;
      samples(hit.getAttribute('aria-expanded') !== 'true');
      return;
    }
    const key = hit.dataset.choose || hit.dataset.relate;
    if (!rows.has(key)) return;
    compare(key,rows.get(key).dataset.alt);
    if (hit.dataset.choose) {
      for (const goal of root.querySelectorAll('.goal')) goal.setAttribute('aria-pressed',String(goal === hit));
      for (const item of root.querySelectorAll('.suggested')) item.hidden = item.dataset.suggestion !== key;
    } else {
      get('#compare').scrollIntoView({block:'start'});
      get('#comp-title').focus({preventScroll:true});
    }
  });
  for (const select of selectors) select.addEventListener('change', () => compare(...selectors.map(s => s.value)));
  for (const row of rows.values()) {
    row.addEventListener('toggle', () => {
      if (!row.open) return;
      for (const other of rows.values()) if (other !== row) other.open = false;
      requestAnimationFrame(() => {
        if (!row.open) return;
        const box = row.getBoundingClientRect();
        if (box.top < 72 || box.bottom > innerHeight) row.scrollIntoView({block:'start'});
      });
    });
  }
  function fromArticle() {
    const article = articles.find(el => location.hash === '#compare-' + el.dataset.pair);
    if (!article) return;
    compare(...article.dataset.pair.split('-'));
    get('#compare').scrollIntoView({block:'start'});
  }
  samples(!phone.matches);
  phone.addEventListener('change', () => { if (!customSamples) samples(!phone.matches); });
  root.classList.add('ready');
  fromArticle();
  window.addEventListener('hashchange', fromArticle);
})();

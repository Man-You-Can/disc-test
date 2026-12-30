'use strict';

// Enhance the existing details in place. All destinations remain regular HTML
// links, including when the optional mobile bundle is blocked or still loading.
module.exports = function mobileMenu(css, icons, strings) {
  const bar = document.querySelector('.topbar');
  if (!bar) return;
  const compact = matchMedia('(max-width:1099px)');
  const narrow = matchMedia('(max-width:789px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  function prepare(menu) {
    if (menu.dataset.level) return;
    const nav = menu.closest('.sitenav');
    const code = (bar.dataset.lang || document.documentElement.lang).toLowerCase();
    const [label, hint, backLabel] = strings[code] || strings[code.split('-')[0]] || strings.en;
    const rtl = getComputedStyle(bar).direction === 'rtl';
    const trigger = menu.querySelector('summary');
    const toggle = trigger.querySelector('.nav-narrow');
    const panel = menu.querySelector('.nav-panel');
    const cap = panel.querySelector('.nav-caption');
    const root = panel.querySelector('div.nav-compact');
    const accounts = root.querySelector('.nav-mobile-accounts');
    const choices = [...root.querySelectorAll('.nav-choice')];
    const topics = [...panel.querySelectorAll('.navmenu')];
    const marks = nav.querySelectorAll('.nav-list .nav-mark');
    const views = document.createElement('div');
    const groups = document.createElement('div');
    views.className = 'nav-views';
    panel.append(views);
    views.append(root, groups);
    groups.append(...topics);
    const title = document.createElement('strong');
    const back = document.createElement('button');
    const materials = document.createElement('button');
    back.type = materials.type = 'button';
    back.className = 'nav-return nav-touch';
    back.innerHTML = icons.back;
    title.className = 'nav-title nav-touch';
    title.setAttribute('aria-live', 'polite');
    cap.prepend(back, title);
    materials.className = 'nav-materials nav-touch';
    materials.innerHTML = '<span class="nav-mark">' + icons.book + '</span><span></span>';
    const subtitle = document.createElement('small');
    subtitle.textContent = hint;
    materials.lastChild.append(label, subtitle);
    accounts.after(materials);
    toggle.insertAdjacentHTML('beforeend', icons.close);
    toggle.lastChild.classList.add('nav-touch');
    const menuName = toggle.getAttribute('aria-label');
    const closeName = cap.querySelector('.nav-dismiss').getAttribute('aria-label');
    for (const a of accounts.querySelectorAll('a')) {
      const mark = document.createElement('span');
      mark.className = 'nav-account-mark';
      mark.append(a.querySelector('svg'));
      a.prepend(mark);
    }
    for (const a of root.querySelectorAll(':scope > a')) {
      const icon = a.matches('.nav-about') ? icons.about : a.pathname.endsWith('/help/') ? icons.help : icons.services;
      a.insertAdjacentHTML('afterbegin','<span class="nav-mark nav-touch">' + icon + '</span>');
    }
    topics.forEach((topic,i) => {
      // The first catalog row is the comparison shortcut.
      const mark = marks[i+1].cloneNode(true);
      mark.classList.add('nav-touch');
      topic.querySelector('summary').prepend(mark);
      const first = topic.querySelector('a');
      first.prepend(mark.cloneNode(true));
      first.insertAdjacentHTML('beforeend',icons.arrow);
      first.lastChild.classList.add('nav-touch');
    });

    let active = null, scroll = 0, rootScroll = 0;
    function shade() {
      panel.classList.toggle('nav-scrolled', panel.scrollTop > 1);
      panel.classList.toggle('nav-overflow', panel.scrollHeight > panel.clientHeight + 1);
      panel.classList.toggle('nav-more', panel.scrollHeight - panel.clientHeight - panel.scrollTop > 3);
    }
    function layout() {
      if (!menu.open || !compact.matches) return;
      bar.style.setProperty('--nav-height', Math.ceil(bar.getBoundingClientRect().bottom) + 'px');
      shade();
    }
    function show(level, pos, focus, returning) {
      menu.dataset.level = level;
      title.textContent = active ? active.querySelector('summary').textContent : label;
      back.setAttribute('aria-label', backLabel + ' · ' + (level === 'pages' ? label : menuName));
      panel.scrollTop = pos;
      layout();
      if (focus) focus.focus({preventScroll:true});
      if (focus && !reduced.matches && panel.animate) {
        const shift = (returning ? -1 : 1) * (rtl ? -1 : 1) * 32;
        const body = level === 'menu' || level === 'offers' ? root : groups;
        body.getAnimations().forEach(animation => animation.cancel());
        body.animate([{transform:'translateX(' + shift + '%)', opacity:.35},
          {transform:'translateX(0)',opacity:1}], {duration:215,easing:'cubic-bezier(.15,.78,.28,1)'});
      }
    }
    function reset() {
      active = null;
      for (const choice of choices) choice.open = false;
      menu.dataset.level = 'menu';
      toggle.setAttribute('aria-label', compact.matches && menu.open ? closeName : menuName);
      if (compact.matches && menu.open) {
        const open = topics.find(topic=>topic.open);
        if (open) active = open;
        show(open ? 'pages' : 'menu', 0);
      }
    }
    function previous() {
      if (active) {
        const topic = active;
        active = null;
        topic.open = false;
        const offer = topic.matches('.nav-choice');
        show(offer ? 'menu' : 'topics',offer ? rootScroll : scroll,topic.querySelector('summary'),true);
      } else if (menu.dataset.level === 'topics') {
        show('menu',rootScroll,materials,true);
      } else {
        menu.open = false;
        trigger.focus({preventScroll:true});
      }
    }
    materials.addEventListener('click', () => {
      rootScroll = panel.scrollTop;
      show('topics',0,back);
    });
    back.addEventListener('click',previous);
    panel.addEventListener('click',e => {
      const choice = e.target.closest('.nav-choice > summary');
      if (choice && narrow.matches) {
        e.preventDefault();
        rootScroll = panel.scrollTop;
        active = choice.parentElement;
        active.open = true;
        show('offers',0,back);
        return;
      }
      const summary = e.target.closest('.navmenu > summary');
      if (!summary || !compact.matches) return;
      e.preventDefault();
      scroll = panel.scrollTop;
      active = summary.closest('.navmenu');
      active.open = true;
      show('pages',0,back);
    });
    let start;
    panel.addEventListener('touchstart', e => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    },{passive:true});
    panel.addEventListener('touchcancel', () => {start = null;});
    panel.addEventListener('touchend', e => {
      if (!compact.matches || !start) return;
      const end = e.changedTouches[0];
      const dx = (end.clientX - start.clientX) * (rtl ? -1 : 1);
      const dy = Math.abs(end.clientY - start.clientY);
      start = null;
      if (dx > 64 && dx > 1.8*dy) previous();
    },{passive:true});
    panel.addEventListener('scroll',shade,{passive:true});
    menu.addEventListener('toggle',reset);
    menu.addEventListener('keydown',e => {
      if (compact.matches && menu.open && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        previous();
      }
    });
    menu.addEventListener('nav-resize',reset);
    new ResizeObserver(layout).observe(panel);
    reset();
  }
  // The company app replaces its navigation on language changes.
  bar.addEventListener('click', e => {
    const trigger = e.target.closest('.nav-library > summary');
    if (trigger && compact.matches) prepare(trigger.parentElement);
  },true);
  function refresh() {
    const menu = bar.querySelector('.nav-library');
    if (!menu) return;
    if (compact.matches && menu.open) prepare(menu);
    if (menu.dataset.level) menu.dispatchEvent(new Event('nav-resize'));
  }
  // A change of layout must not leave a hidden open menu dimming the page.
  narrow.addEventListener('change', () => {
    for (const section of bar.querySelectorAll('.nav-audience[open]')) section.open = false;
    refresh();
  });
  compact.addEventListener('change',refresh);
  refresh();
};

(function mobileMenu(css, icons, strings) {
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
})("/* The compact drill-down is a progressive enhancement of the same article list. */\n.sitenav .nav-library .nav-touch{display:none}\n.nav-account-mark{display:contents}\n@media screen and (max-width:724px){\n  /* The personal account has a fixed bottom bar at z-index 88. */\n  .account-site.wrap:has(.sitenav .nav-section[open]){z-index:90}\n  .topbar:has(.sitenav:not([hidden]) .nav-library[data-level][open]){\n    background:var(--surface)\n  }\n  .topbar:has(.sitenav:not([hidden]) .nav-library[data-level][open])::before{\n    content:\"\";position:absolute;inset:0 calc(50% - 50vw);z-index:-1;background:var(--surface)!important\n  }\n  .sitenav .nav-library[data-level][open] .nav-i-hamburger,\n  .sitenav .nav-library[data-level] .nav-dismiss{display:none}\n  .sitenav .nav-library[data-level][open] .nav-narrow .nav-i-close{display:block;width:24px;height:24px}\n  .sitenav .nav-library[data-level] .nav-panel{\n    inset-inline:calc(50% - 50vw);inset-block-start:calc(100% + 1px);width:100vw;\n    max-height:calc(100vh - var(--nav-height,61px));max-height:calc(100dvh - var(--nav-height,61px));\n    border:none;border-radius:0 0 22px 22px;box-shadow:0 13px 25px #070d1726\n  }\n  .sitenav .nav-library[data-level] .nav-overflow{border-radius:0}\n}\n/* Both the hamburger and More share the same three levels of navigation. */\n@media screen and (max-width:1099px){\n  /* A tap on the dimmed page should only dismiss the menu. */\n  html:has(.sitenav:not([hidden]) .nav-library[data-level][open]){overflow:hidden}\n  .wrap:has(.sitenav:not([hidden]) .nav-library[data-level][open])>main{opacity:1}\n  .topbar:has(.sitenav:not([hidden]) .nav-library[data-level][open])::after{\n    content:\"\";position:fixed;inset:var(--nav-height,61px) 0 0;z-index:20;background:#090d1599;touch-action:none\n  }\n  .nav-library[data-level] .nav-views{overflow:clip}\n  .nav-library[data-level] :is(button,a,summary){-webkit-tap-highlight-color:transparent;touch-action:manipulation}\n  .nav-library[data-level] :is(button,a,summary):active{background:var(--soft)}\n  .sitenav .nav-library[data-level] .nav-compact>strong,\n  .nav-library[data-level=menu] .navmenu,\n  .nav-library:is([data-level=topics],[data-level=pages]) div.nav-compact,\n  .nav-library[data-level]:not([data-level=menu]) .nav-caption>strong:not(.nav-title),\n  .nav-library[data-level=offers] .nav-compact>:not(.nav-choice[open]),\n  .sitenav .nav-library[data-level=offers] .nav-compact .nav-choice>summary,\n  .nav-library[data-level=offers] .navmenu,\n  .nav-library[data-level=pages] .navmenu:not([open]){display:none}\n  .sitenav .nav-library[data-level] .nav-panel{\n    padding:0 10px max(20px,env(safe-area-inset-bottom));text-align:start;\n    scroll-padding-block:65px 25px;overflow-x:hidden;touch-action:pan-y pinch-zoom\n  }\n  .nav-library[data-level] .nav-more::after{\n    content:\"\";display:block;position:sticky;bottom:min(-20px,0px - env(safe-area-inset-bottom));\n    height:30px;margin:-30px -10px 0;pointer-events:none;background:linear-gradient(transparent,var(--surface))\n  }\n  .nav-library[data-level] .nav-caption{\n    top:0;justify-content:flex-start;gap:4px;padding:6px 6px 3px;padding-inline-start:10px;\n    min-height:58px;font:600 19px/1.35 var(--font-body);overflow-wrap:anywhere\n  }\n  .nav-library[data-level] .nav-caption strong{font:inherit;min-width:0}\n  .nav-library[data-level] .nav-dismiss{margin-inline-start:auto;flex:none;width:44px;height:44px}\n  .nav-library[data-level] .nav-scrolled .nav-caption{box-shadow:0 1px var(--line)}\n  .nav-library[data-level=menu] .nav-caption{font-size:20px}\n  .nav-library[data-level]:not([data-level=menu]) .nav-caption{margin-inline-start:-4px;padding-inline-start:0}\n  .sitenav .nav-library[data-level]:not([data-level=menu]) .nav-title{display:block}\n  .sitenav .nav-library[data-level]:not([data-level=menu]) .nav-return{\n    display:grid;place-items:center;flex:none;width:44px;height:44px;padding:0;border:0;\n    color:var(--ink);background:none;cursor:pointer;border-radius:12px\n  }\n  .nav-return svg{width:24px;height:24px}\n  [dir=rtl] .nav-return svg{transform:scaleX(-1)}\n  .nav-library[data-level] .nav-mobile-accounts{padding-bottom:10px;margin-bottom:10px}\n  .sitenav .nav-library[data-level] :is(.nav-compact a,.nav-choice>summary,.nav-materials,.navmenu summary,.navdrop a){\n    display:flex;align-items:center;width:100%;text-align:start;gap:13px;\n    min-height:60px;border:0;padding:9px 10px;white-space:normal;overflow-wrap:anywhere;\n    font:500 16px/1.32 var(--font-body);border-radius:13px;cursor:pointer\n  }\n  .sitenav .nav-library[data-level=pages] .navmenu>summary{display:none}\n  .nav-library[data-level] .nav-choice .nav-i-down{display:none}\n  .sitenav .nav-library[data-level] .nav-products a{min-height:50px;padding:12px 10px;font-size:15px;font-weight:400}\n  .sitenav .nav-library[data-level] .nav-products :is(.company-link,a:last-child){font-weight:600}\n  .nav-library[data-level] .nav-materials{background:transparent;color:var(--ink)}\n  .nav-library[data-level] .nav-materials small{display:block;font:400 13px/1.38 var(--font-body);color:var(--muted);margin:3px 0 0}\n  .sitenav .nav-library[data-level] .nav-mark.nav-touch,.nav-library[data-level] .nav-account-mark{\n    display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:12px\n  }\n  .nav-library[data-level] :is(.nav-account-mark,.nav-materials .nav-mark,.nav-compact>a .nav-mark){\n    color:var(--tone);background:color-mix(in srgb,currentColor 13%,transparent)\n  }\n  .nav-library[data-level] .personal-link{--tone:color-mix(in srgb,var(--c) 80%,var(--ink))}\n  .nav-library[data-level] .company-link{--tone:color-mix(in srgb,#a986e9 82%,var(--ink))}\n  .nav-library[data-level] .nav-materials{--tone:var(--s)}\n  .nav-library[data-level] .nav-compact>a{--tone:var(--i)}\n  .nav-library[data-level] .nav-compact>a.nav-about{--tone:color-mix(in srgb,#139dc2 80%,var(--ink))}\n  .nav-library[data-level] .nav-compact>a:has(.nav-i-help){--tone:var(--d)}\n  .nav-library[data-level] .nav-compact :is(.nav-mark,.nav-account-mark) svg{width:21px;height:21px}\n  .nav-library[data-level] .navmenu summary::before,.nav-library[data-level] .navmenu .nav-i-down{display:none}\n  .nav-library[data-level] :is(.nav-compact a:not(.nav-products a:last-child),.nav-choice>summary,.nav-materials,.navmenu summary,.navdrop a:not(:first-child))::after{\n    content:\"\";width:8px;height:8px;margin-inline:auto 6px;flex:none;border:solid var(--muted);border-width:0 2px 2px 0;transform:rotate(-45deg)\n  }\n  [dir=rtl] .nav-library[data-level] :is(.nav-compact a:not(.nav-products a:last-child),.nav-choice>summary,.nav-materials,.navmenu summary,.navdrop a)::after{transform:rotate(135deg)}\n  .nav-library[data-level] .navdrop{padding:0;margin:0;border:none}\n  .sitenav .nav-library[data-level] .navdrop a{min-height:50px;padding:12px 10px;font-size:15px;font-weight:400}\n  .sitenav .nav-library[data-level] .navdrop a:first-child{\n    margin:4px 0 10px;padding:11px 12px;min-height:54px;font-weight:600;font-size:16px;\n    background:color-mix(in srgb,var(--c) 14%,var(--surface))\n  }\n  .sitenav .nav-library[data-level] .navdrop a:first-child .nav-mark{width:28px;height:28px;background:none}\n  .sitenav .nav-library[data-level] .navdrop .nav-i-arrow{display:block;margin-inline-start:auto;color:color-mix(in srgb,var(--c) 80%,var(--ink))}\n  .nav-library[data-level] .navdrop a:nth-child(n+3){position:relative}\n  .nav-library[data-level] .navdrop a:nth-child(n+3)::before{content:\"\";position:absolute;inset:0 10px auto;height:1px;background:var(--line)}\n}\n@media screen and (max-width:355px){\n  .sitenav .nav-library[data-level] :is(.nav-compact a,.nav-choice>summary,.nav-materials,.navmenu summary){gap:10px;font-size:15px;padding-inline:7px}\n  .nav-library[data-level] .nav-materials small{font-size:12px}\n  .nav-library[data-level] .nav-caption{font-size:18px}\n}\n",{"back":"<svg class=\"nav-icon nav-i-back\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m14.5 5-7 7 7 7\"/></svg>","book":"<svg class=\"nav-icon nav-i-book\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 6C8.5 3.8 5 4 2 4.8V20c3.5-.9 6.6-1 10 1 3.4-2 6.5-1.9 10-1V4.8C19 4 15.5 3.8 12 6Zm0 0v15\"/></svg>","services":"<svg class=\"nav-icon nav-i-services\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.8\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.8\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.8\"/><path d=\"M17.5 3v7M14 6.5h7\"/></svg>","about":"<svg class=\"nav-icon nav-i-about\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9.5\"/><path d=\"M12 11v5m0-9h.01\"/></svg>","help":"<svg class=\"nav-icon nav-i-help\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9.5\"/><path d=\"M9.3 9a2.8 2.8 0 0 1 5.5.6c0 2.1-2.8 2.4-2.8 4.2M12 17h.01\"/></svg>","close":"<svg class=\"nav-icon nav-i-close\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6 6l12 12M6 18 18 6\"/></svg>","arrow":"<svg class=\"nav-icon nav-i-arrow\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 12h16m-6-6 6 6-6 6\"/></svg>"},{"en":["Test resources","Articles, guides and PDF forms","Back"],"es":["Recursos sobre los tests","Artículos, guías y formularios en PDF","Volver"],"zh":["测评资料","文章、解读和 PDF 表格","返回"],"zh-hant":["測驗資源","文章、解讀與 PDF 表格","返回"],"ru":["Материалы о тестах","Статьи, разборы и PDF-бланки","Назад"],"ar":["مواد عن الاختبارات","مقالات وشروحات ونماذج PDF","رجوع"],"pt":["Materiais sobre os testes","Artigos, guias e formulários em PDF","Voltar"],"fr":["Ressources sur les tests","Articles, guides et formulaires PDF","Retour"],"de":["Materialien zu den Tests","Artikel, Anleitungen und PDF-Formulare","Zurück"],"ja":["テスト関連資料","記事、解説、PDF用紙","戻る"],"id":["Materi tentang tes","Artikel, panduan, dan formulir PDF","Kembali"],"tr":["Testlerle ilgili kaynaklar","Makaleler, rehberler ve PDF formları","Geri"],"pl":["Materiały o testach","Artykuły, poradniki i formularze PDF","Wstecz"]});

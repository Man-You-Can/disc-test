function careerTest(t, model, icon, report, samples, checkout, payment) {
  const {order, valid, profile, pairKey, directions} = model;
  const $ = sel => document.querySelector(sel);
  const home = $('#ct-home'), stage = $('#ct-stage'), status = $('#ct-alert');
  // A draft, its questions and its report must always belong to the same edition.
  const key = 'disc.career.interests.v';
  let storageKey, choiceKey, timeKey, legacy;
  function edition(old) {
    legacy = old;
    storageKey = key + (old ? 1 : 2);
    choiceKey = storageKey + '.choice';
    timeKey = storageKey + '.completed';
  }
  edition(false);
  const pay = checkout(payment);
  let completed = 0;
  const track = key => window.discTrack?.('career-' + key);
  const label = i => {
    const [group, index] = order[i];
    return (legacy && group === 'R' ? t.v1.items : t.groups[group].items)[index];
  };
  const button = (id, name, cls='ct-link') => `<button type="button" class="${cls}" id="ct-${id}">${esc(name)}</button>`;
  const tag = k => `<span class="ct-icon" data-dir="${k}">${icon(k)}</span>`;
  const arrow = icon('arrow');
  let saved = null, choice = null, storage, answers = [], editing = false;
  try {
    storage = window.localStorage;
    if (storage.getItem(storageKey) === null && storage.getItem(key+'1') !== null) edition(true);
    saved = storage.getItem(storageKey);
    choice = storage.getItem(choiceKey);
    const current = JSON.parse(saved);
    if (valid(current)) answers = current;
    if (answers.length === order.length) completed = Number(storage.getItem(timeKey)) || 0;
  } catch { if (saved === null) { storage = null; status.textContent = t.storageOff; } }
  const done = () => answers.length === order.length;

  function write(next, chosen = null) {
    const json = next.length ? JSON.stringify(next) : null;
    const nextChoice = chosen || (json && json === saved ? choice : null);
    const when = next.length === order.length ? (completed || Date.now()) : 0;
    if (storage) {
      try {
        if ((legacy && storage.getItem(key+'2') !== null) || storage.getItem(storageKey) !== saved || storage.getItem(choiceKey) !== choice) {
          screen('<section class="ct-card"><h1>'+esc(t.changed)+'</h1>'+button('reload',t.reload,'ct-primary')+'</section>', '');
          $('#ct-reload').onclick = () => location.reload();
          return false;
        }
        if (when) storage.setItem(timeKey, String(when));
        else storage.removeItem(timeKey);
        if (json) storage.setItem(storageKey, json);
        else storage.removeItem(storageKey);
        if (nextChoice) storage.setItem(choiceKey, nextChoice);
        else storage.removeItem(choiceKey);
      } catch {
        storage = null;
        status.textContent = t.storageOff;
      }
    }
    completed = when;
    saved = json;
    choice = nextChoice;
    answers = next;
    return true;
  }

  function focusTitle(area) {
    const title = area.querySelector('h1');
    title.tabIndex = -1;
    title.focus({preventScroll:true});
  }
  function screen(html, hash, scroll = true, counter = '') {
    home.hidden = true;
    stage.hidden = false;
    stage.innerHTML = html;
    history.replaceState(null, '', location.pathname + location.search + hash);
    focusTitle(stage);
    window.testHeader(counter);
    if (!counter && scroll) stage.scrollIntoView({block:'start',behavior:'instant'});
  }
  function clear(startAgain) {
    if (answers.length && !window.confirm(t.confirm)) return;
    if (write([])) { edition(false); startAgain ? start() : intro(true); }
  }
  function intro(reset = false) {
    window.testHeader();
    home.hidden = false;
    stage.hidden = true;
    stage.replaceChildren();
    editing = false;
    if (reset) {
      history.replaceState(null, '', location.pathname + location.search);
      focusTitle(home);
      home.scrollIntoView({block:'start',behavior:'instant'});
    }
    const first = $('#ct-start');
    first.disabled = false;
    first.innerHTML = esc(done() ? t.see : answers.length ? t.resume : t.start) + arrow;
    first.onclick = () => done() ? result(false) : start();
    $('#ct-demo').onclick = ev => { ev.preventDefault(); result(true); };
    $('#ct-actions .ct-reset')?.remove();
    $('#ct-status').textContent = answers.length ? t.saved.replace('{n}', answers.length) : t.caption;
    if (answers.length) {
      $('#ct-actions').insertAdjacentHTML('beforeend',button('reset', t.startOver, 'ct-reset ct-link'));
      $('#ct-reset').onclick = () => clear(true);
    }
  }

  function start() {
    editing = false;
    if (!answers.length) track('start');
    question(answers.length);
  }

  function question(i, scroll=true) {
    const current = answers[i];
    const total = order.length;
    const prompt = t.question.replace('{n}', i+1);
    const values = t.options.map((name,k) => `<button class="ct-choice ym-disable-keys" type="button" data-value="${k}" aria-pressed="${current===k}">
       <span class="ct-scale" aria-hidden="true">${[0,1,2,3,4].map(v=>'<i'+(v<=k?' class="ct-fill"':'')+'></i>').join('')}</span>
       <span>${esc(name)}</span><kbd aria-hidden="true">${k+1}</kbd></button>`).join('');
    screen(`<section class="ct-card ct-quiz">
      <div class="ct-row"><span class="ct-step">${esc(t.nav)}</span><button type="button" id="ct-pause" class="ct-link">${esc(editing?t.reviewTitle:t.pause)}</button></div>
      <progress max="${total}" value="${i+1}" aria-label="${esc(prompt)}"></progress>
      <p class="ct-prompt">${esc(t.prompt)}</p>
      <h1 id="ct-item">${esc(label(i))}</h1>
      <div role="group" aria-labelledby="ct-item" id="ct-choices">${values}</div>
      <div class="ct-row ct-controls"><button type="button" id="ct-back" class="ct-link">${icon('back')}${esc(t.back)}</button>
       ${current == null ? '' : button('next', editing ? t.return : t.next, 'ct-small')}</div>
      <p class="ct-hint">${esc(t.hint)}</p></section>`, '#test', scroll, prompt);
    $('#ct-back').onclick = () => editing ? review() : i ? question(i-1) : intro(true);
    $('#ct-pause').onclick = () => editing ? review() : intro(true);
    const advance = () => {
      if (editing) result(false);
      else if (i===total-1) {
        track('finish');window.testPath?.('career');
        const {rank,mode,scores}=profile(answers);
        const text=mode==='pair'?t.insights[pairKey(...rank)]:mode==='single'?t.groups[rank[0]].detail:t[mode+'Text'];
        if(!window.resultEmailStep?.('career',Array.from('RIASEC',k=>scores[k]),()=>result(false),text))result(false);
      }
      else question(i+1, false);
    };
    if (current != null) $('#ct-next').onclick = advance;
    for (const b of stage.querySelectorAll('.ct-choice')) b.onclick = ev => {
      if (ev.detail > 1 || !b.isConnected) return;
      const next = answers.slice();
      next[i] = +b.dataset.value;
      if (write(next)) advance();
    };
  }
  document.addEventListener('keydown', ev => {
    if (ev.repeat || ev.altKey || ev.metaKey || ev.ctrlKey || ev.shiftKey ||
        !stage.contains(ev.target) || !/^[1-5]$/.test(ev.key)) return;
    const b = $('#ct-choices button[data-value="'+(+ev.key-1)+'"]');
    if (b) { ev.preventDefault(); b.click(); }
  });

  function review() {
    editing = true;
    screen(`<section class="ct-card ct-review"><h1>${esc(t.reviewTitle)}</h1><p>${esc(t.review)}</p>
      ${button('return',t.return)}
      <ol>${answers.map((value,i)=>`<li><button type="button" class="ym-disable-keys">${esc(label(i))}<strong>${esc(t.options[value])}</strong></button></li>`).join('')}</ol>
      ${button('bottom',t.return,'ct-primary')}</section>`,'#review');
    $('#ct-bottom').onclick = $('#ct-return').onclick = () => result(false);
    stage.querySelectorAll('li button').forEach((b,i) => {b.onclick = () => question(i);});
  }

  function result(example) {
    editing = false;
    const sample = {R:9,I:19,A:17,S:12,E:7,C:14};
    const values = example ? order.map(k => Math.min(4, Math.max(0, sample[k[0]] - 4 * Number(k[1])))) : answers;
    const breakdown = profile(values);
    const {scores,rank,mode,tie} = breakdown;
    const [a,b] = rank, g = t.groups;
    const pair = mode === 'pair';
    const allowed = directions(breakdown);
    const chosen = choice?.length === 2 && choice[0] !== choice[1] &&
      allowed.every((list,i)=>list.includes(choice[i])) ? Array.from(choice) : null;
    const selected = pair ? [a,b] : chosen;
    const hint = mode === 'single' ? (tie && scores[b] > 10 ? t.tieHint : t.singleText) : t.anyHint;
    const title = pair ? ((legacy && !example && t.v1.pairs[pairKey(a,b)]) || t.pairs[pairKey(a,b)])[0] : mode === 'single' ? g[a].title : t[mode];
    const description = pair ? t.insights[pairKey(a,b)] : mode === 'single' ? g[a].detail : t[mode+'Text'];
    const bars = rank.map(k => `<li data-dir="${k}">${tag(k)}<span class="ct-bar-title">${esc(g[k].name)}</span>
      <span class="ct-track"><i style="width:${scores[k]*5}%"></i></span>
      <strong>${scores[k]} <small>${esc(t.scoreLabel)}</small></strong></li>`).join('');
    const demoLink = () => button('try-test', done() ? t.see : answers.length ? t.resume : t.exampleStart, 'ct-primary');
    screen(`
      ${example ? `<div class="ct-row ct-sample"><strong>${esc(t.exampleTag)}</strong>${button('close',t.closeExample)}</div>` : ''}
      <section class="ct-card ct-result">
        <div class="ct-kicker">${icon('compass')}${esc(t.summary)}</div>
        <h1>${esc(title)}</h1><p class="ct-lead">${esc(description)}</p>
        <div class="ct-row ct-jump"><a href="#ct-jobs">${esc(t.toJobs)}${icon('arrow')}</a>
          ${example ? demoLink() : `<button type="button" id="ct-print" class="ct-link" hidden>${icon('print')}${esc(t.print)}</button>`}</div>
        <h2>${esc(t.scores)}</h2><ul class="ct-bars">${bars}</ul>
        <p class="ct-sub">${esc(t.scoresNote)}</p>
      </section>
      <section class="ct-card" id="ct-jobs" aria-labelledby="ct-jobs-title"></section>
      <section class="ct-card" id="ct-offer" hidden aria-labelledby="ct-offer-title"></section>
      <section class="ct-card ct-bf">
        <div class="ct-kicker">${icon('flag')}${esc(t.bfEyebrow)}</div>
        <h2>${esc(t.bfHeading)}</h2><p>${esc(t.bfLead)}</p>
        <a class="ct-primary" id="ct-bf" href="../big-five/${example ? '' : '#from-career'}" referrerpolicy="same-origin">${esc(t.bfButton)}${arrow}</a>
        <div class="ct-sub">${esc(t.bfMeta)}</div>
      </section>
      <div class="ct-bottom">${example ? button('again',t.closeExample) :
        button('review',t.modify)+button('again',t.startOver)+button('forget',t.forget)}</div>`,example?'#example':'#result');
    if (example) {
      $('#ct-close').onclick = $('#ct-again').onclick = () => intro(true);
      $('#ct-try-test').onclick = () => done() ? result(false) : start();
    } else {
      $('#ct-print').onclick = () => window.print();
      $('#ct-review').onclick = review;
      $('#ct-again').onclick = () => clear(true);
      $('#ct-forget').onclick = () => clear(false);
    }
const jobs = $('#ct-jobs');
    function showJobs(current) {
      const pairId = pairKey(...current);
      const [, ...options] = (legacy && !example && t.v1.pairs[pairId]) || t.pairs[pairId];
      const exercise = options.pop();
      jobs.innerHTML = `<h2 id="ct-jobs-title" tabindex="-1">${esc(t.pairTitle)}</h2>
        <p>${esc(pair ? t.pairHint : t.yourChoice)}</p>
        <div class="ct-directions">${current.map(k=>`<span data-dir="${k}">${icon(k)}${esc(g[k].name)}</span>`).join('')}</div>
        <ul class="ct-roles">${options.map(([role, task]) => `<li><strong>${esc(role)}</strong><p>${esc(task)}</p></li>`).join('')}</ul>
        <div class="ct-task"><h3>${icon('clock')}${esc(t.try)}</h3><p>${esc(exercise)}</p><p>${esc(t.after)}</p></div>`;
      if (!example) $('#ct-print').hidden = false;
      // Existing results from the local prototype have no completion timestamp.
      if (!example && !completed && !write(answers,choice)) return;
      const purchase = !example && payment ? {pay,completed,code:(legacy?'CR1.':'CR2.')+answers.join('')+'.'+current.join('')+'.'+completed,
        current:()=>storage && storage.getItem(storageKey)===saved && storage.getItem(choiceKey)===choice &&
          Number(storage.getItem(timeKey))===completed} : null;
      report($('#ct-offer'), t.report, samples, icon, current.map(k=>g[k].name), example, track, purchase);
    }
    function chooseOnce() {
      const fields = allowed.map((list,i)=>`<label><span>${esc(t.select[i])}</span>
        <select id="ct-s${i}" class="ym-disable-keys" ${list.length===1?'disabled':''}>
        ${list.length===1?'':`<option value="" disabled selected>${esc(t.pick)}</option>`}
        ${list.map(k=>`<option value="${k}">${esc(g[k].name)}</option>`).join('')}</select></label>`);
      jobs.innerHTML = `<h2 id="ct-jobs-title" tabindex="-1">${esc(t.pickTitle)}</h2>
        <p>${esc(hint)} ${esc(t.once)}</p><div class="ct-selectors">${fields.join('<span aria-hidden="true">+</span>')}</div>
        ${button('confirm',t.confirmPair,'ct-primary')}`;
      const selectors = Array.from(jobs.querySelectorAll('select'));
      const confirm = $('#ct-confirm');
      function update() {
        const ids = selectors.map(s=>s.value);
        selectors.forEach((s,i)=>{
          for (const opt of s.options) opt.disabled = !opt.value || opt.value===ids[1-i];
        });
        confirm.disabled = ids[0]===ids[1] || !ids[0] || !ids[1];
        return ids;
      }
      selectors.forEach(s=>s.onchange=update);
      update();
      confirm.onclick = () => {
        const ids = update();
        if (confirm.disabled || !write(answers,ids.join(''))) return;
        showJobs(ids);
        $('#ct-jobs-title').focus({preventScroll:true});
        jobs.scrollIntoView({block:'start'});
      };
    }
    if (selected) showJobs(selected);
    else chooseOnce();
    $('.ct-jump a').onclick = event => {
      event.preventDefault();
      jobs.scrollIntoView({block:'start'});
      (jobs.querySelector('select:enabled') || $('#ct-jobs-title')).focus({preventScroll:true});
    };
    $('#ct-bf').onclick = () => { if (!example) track('bf-click'); };
  }

  function route() {
    if (pay.returned(screen, done())) return;
    if (location.hash==='#example') return result(true);
    if (location.hash==='#review' && done()) return review();
    if (location.hash==='#result' && done()) return result(false);
    if (location.hash==='#test' && !done() && answers.length) return question(answers.length);
    intro();
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('pageshow', event => { if (event.persisted && !home.hidden) intro(); });
  route();
}

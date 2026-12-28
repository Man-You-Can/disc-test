// Общая витрина тренинга. Стоимость и тексты берутся из той же локали, что и у отдельных продуктов.
const fs = require('fs');
const path = require('path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const sample = require('./cabinet/team-sample');
const css = read('workshop.css')+'\n'+read('cabinet/team-sample.css');
const js = read('workshop-client.js')+sample.workshop;
const art = read('workshop.svg');

function clientCopy(L) {
  const {workshop:w, business:b} = L.content;
  const keys = ['shortKit','kit','few','many','delivery','codesOnly','invoice','withoutKit','withoutReport',
    'paid','sent','changed','unknown','refund'];
  return {...Object.fromEntries(keys.map(k=>[k,w[k]])), team:b.form.interests[1]};
}

function landing({L, esc, arrow, root, packs, kit, months, note, methods}) {
  const {workshop:w, business:b, kit:materials, services} = L.content;
  const t = b.buy, team = b.form.interests[1], slide = materials.inside[1];
  const src = root + 'kit/' + slide.img + '.jpg';
  const times = ['00–05','05–20','20–30','30–45','45–55','55–60'];
  const plan = times.map((time,i)=>[time,w['step'+(i+1)],w.plan[i]]);
  const report = sample.data(L.lang), counts = {D:0,I:0,S:0,C:0};
  for(const {scores} of report.people)counts['DISC'[scores.indexOf(Math.max(...scores))]]++;
  const min = packs[0].from;
  const digits = services.currency === 'RUB' ? 0 : 2;
  const money = n => esc(t.money.replace('{n}', () => n.toLocaleString(L.dateLocale,
    {minimumFractionDigits:digits, maximumFractionDigits:digits})));
  const unit = n => packs.filter(p => p.from <= n).at(-1).price;
  const price = (n,extra=0) => (Math.round(unit(n)*100)*n + Math.round(extra*100))/100;
  const presets = [5, 10, 25], sizes = [w.small,w.team,w.department];
  const plurals = new Intl.PluralRules(L.dateLocale);
  const codes = n => n + (L.lang === 'ja' ? '' : ' ') + t.units[plurals.select(n)];
  const range = t.checkQty.replace('{min}',min).replace('{max}',1000);
  return `<p id="bizStatus" class="small sendstatus kitstatus" aria-live="polite" hidden></p>
  <div class="ws">
    <section class="ws-hero">
      <div>
        <div class="ws-label">${esc(w.audience)}</div>
        <h1>${esc(w.headline)} <em>${esc(w.duration)}</em></h1>
        <p>${esc(w.lead)}</p>
        <div class="ws-links">
          <a class="btn" href="#buy" data-goal="biz-cta">${esc(w.choose)} ↓</a>
          <a class="btn secondary" href="#example" id="wsExampleLink">${esc(w.example)}</a>
        </div>
        <a class="ws-textlink" href="#buy" id="wsCodes" data-goal="workshop-codes">${esc(w.from).replace('{price}',()=>money(price(min)))} ${arrow}</a>
      </div>
      <div class="ws-art" aria-hidden="true">${art}</div>
    </section>
    <section id="buy">
      <h2>${esc(w.format)}</h2>
      <p>${esc(w.info)}</p>
      <noscript><a href="#request">${esc(b.form.title)}</a></noscript>
      <form class="bizform" id="bizBuy" novalidate>
        <div class="ws-options">
          <a href="../kit/#buy" data-goal="workshop-kit" class="ws-choice"><small>${esc(w.solo)} ↗</small><b>${esc(w.onlyKit)}</b><strong>${money(kit)}</strong><small>${esc(w.noReports)}</small></a>
          ${presets.map((n,i)=>`<button type="button" class="ws-choice go-chip" data-n="${n}" aria-pressed="${n===10}"><small>${esc(sizes[i])}</small><b>${esc(w.people.replace('{n}',n))}</b><strong>${money(price(n,kit))}</strong><small>${esc(codes(n))} + ${esc(w.shortKit)}</small></button>`).join('')}
        </div>
        <div class="ws-calc">
          <div class="ws-config">
            <div class="ws-quantity">
              <label for="bizQty">${esc(t.qtyLabel)}</label>
              <div class="go-qty"><button type="button" class="go-pm" data-d="-1" aria-label="−1">−</button>
              <input type="number" id="bizQty" min="${min}" max="1000" step="1" value="10" inputmode="numeric" required>
              <button type="button" class="go-pm" data-d="1" aria-label="+1">+</button></div>
            </div>
            <p class="hint">${esc(range)} ${esc(w.validity.replace('{months}',months))}</p>
            <details class="ws-rates"><summary>${esc(w.rates)}</summary>${packs.map((p,i)=>`<div><bdi dir="ltr">${p.from}–${(packs[i+1]?.from || 1001)-1}</bdi> · ${money(p.price)}</div>`).join('')}</details>
            <label class="check ws-addon"><input id="bizKit" type="checkbox" checked><span><b>${esc(w.kit)} · ${money(kit)}</b>
              ${esc(w.contents)}</span></label>
            <p class="hint"><a href="../kit/" data-goal="workshop-kit-preview">${esc(w.preview)} ${arrow}</a></p>
            <p class="hint" id="wsSize" hidden></p>
            <label class="check ws-addon"><input id="bizTeam" type="checkbox" checked><span><b>${esc(t.teamLabel)}</b>
              ${esc(w.consent)}</span></label>
            <div class="field" id="bizOrgRow"><label for="bizOrg">${esc(t.orgLabel)}</label>
              <input type="text" id="bizOrg" class="ym-disable-keys" maxlength="80" autocomplete="organization">
              <p class="hint">${esc(t.orgHint)}</p></div>
          </div>
          <div class="ws-checkout">
            <h3>${esc(w.checkout)}</h3>
            <div class="ws-row"><span id="bizPrice">${esc(codes(10))} × ${money(unit(10))}</span><b id="wsSubtotal">${money(price(10))}</b></div>
            <div class="ws-row" id="wsKitRow"><span>${esc(w.kit)}</span><b>${money(kit)}</b></div>
            <div class="ws-row" id="wsTeamRow"><span>${esc(team)}</span><b>${money(0)}</b></div>
            <div class="biztotal"><span>${esc(t.total)}</span><span class="xbig" id="bizTotal" aria-live="polite">${money(price(10,kit))}</span></div>
            <div class="field"><label for="bizEmail">${esc(t.emailLabel)}</label>
            <input id="bizEmail" type="email" inputmode="email" autocomplete="email" class="ym-disable-keys" required maxlength="64" placeholder="name@company.com">
            <p class="hint" id="wsDelivery">${esc(w.delivery)}</p></div>
            <p id="bizErr" class="small sendstatus err" role="alert" hidden></p>
            <button type="submit" class="btn" id="bizPay">${esc(t.submit).replace('{total}',()=>money(price(10,kit)))}</button>
            <a class="btn secondary" href="#request" id="wsInvoice">${esc(w.documents)}</a>
            <p class="hint">${note}</p>${methods}
          </div>
        </div>
      </form>
    </section>
    <section id="example">
      <div class="ws-label">${esc(w.example)}</div>
      <h2>${esc(w.sample)}</h2>
      <p>${esc(w.exerciseLead)}</p>
      <div class="ws-plan">
        <ol>${plan.map(([time,title,body])=>`<li><span dir="ltr">${time}</span><div><b>${esc(title)}</b>${esc(body)}</div></li>`).join('')}</ol>
        <div class="ws-exercise">
          <a href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="${esc(slide.alt)}" width="900" height="507" loading="lazy"></a>
          <p class="hint">${esc(slide.title)} · <bdi dir="ltr">6 / 16</bdi> · <a href="../kit/">${esc(w.preview)}</a></p>
          <h3>${esc(w.exercise)}</h3>
          <p>${esc(w.mark)}</p>
          <p>${esc(w.ask)}</p>
          <p>${esc(w.finish)}</p>
        </div>
      </div>
    </section>
    <section id="map-example" class="ws-map">
      <div>
        <div class="ws-label">${esc(w.mapLabel)}</div>
        <h2>${esc(materials.inside[3].title)}</h2>
        <p>${esc(w.mapIntro)}</p>
        ${Object.entries(counts).map(([k,n])=>`<div class="ws-bar"><strong style="--tone:var(--${k.toLowerCase()})">${k}</strong><span>${esc(L.keys[k])}</span><i style="--tone:var(--${k.toLowerCase()});--share:${n/Math.max(...Object.values(counts))*100}%"></i><b>${n}</b></div>`).join('')}
      </div>
      <div>
        <h3>${esc(w.decisions)}</h3>
        <p>${esc(w.dispute)}</p>
        <ol><li><b>${esc(w.one)}</b> ${esc(w.first)}</li>
        <li><b>${esc(w.two)}</b> ${esc(w.second)}</li></ol>
      </div>
      <div id="team-sample">
        <h2>${esc(report.title)}</h2>
        ${sample.render(report,[...'DISC'].map(k=>L.keys[k]),esc)}
      </div>
    </section>
    <div class="ws-links"><a class="btn" href="#buy" data-goal="workshop-after-example">${esc(w.choose)} ↑</a><a href="#request">${esc(w.question)}</a></div>
    <section class="ws-cost" id="workshop-prices">
      <h2 id="wsCostTitle">${esc(w.costTitle)}</h2>
      <table aria-labelledby="wsCostTitle">
        <thead><tr>${[w.headCount,w.justCodes,w.bundle].map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>
        <tbody>${[...presets,50].map(n=>`<tr><th scope="row">${n}</th><td>${money(price(n))}</td><td>${money(price(n,kit))}</td></tr>`).join('')}</tbody>
      </table>
      <p class="hint">${esc(w.many)}</p>
      <p><a href="#buy">${esc(w.choose)} ↑</a></p>
    </section>
    <section class="ws-guide">
      <h2>${esc(b.forTitle)}</h2>
      <ul>${b.for.slice(0,2).map(text=>`<li>${esc(text)}</li>`).join('')}</ul>
      <h3>${esc(w.participantHead)}</h3><p>${esc(w.participantText)}</p>
      <h3>${esc(w.hostHead)}</h3><p>${esc(w.hostText)}</p>
      <p><a href="../group/">${esc(w.qrLink)} ${arrow}</a></p>
      <h3>${esc(materials.faq[2].q)}</h3><p>${esc(materials.faq[2].a)}</p>
      <h3>${esc(w.repeatQ)}</h3><p>${esc(w.repeatA)}</p>
      <p><a href="../kit/" data-goal="workshop-kit-preview">${esc(w.preview)} ${arrow}</a></p>
    </section>
  </div>`;
}

function links(L, esc, arrow) {
  const w = L.content.workshop;
  const teaser = `<p class="seealso"><b>${esc(w.teaser)}</b> <a href="../business/#example" data-goal="workshop-link">${esc(w.openPlan)} ${arrow}</a></p>`;
  const afterDownload = `<div class="card ws-next" role="region" aria-label="${esc(w.usage)}" hidden>
    <b>${esc(w.usage)}</b>
    <div><button class="btn secondary small" type="button" data-goal="paper-personal">${esc(w.personal)}</button>
    <a class="btn small" href="../business/#example" data-goal="paper-workshop">${esc(w.group)} ${arrow}</a></div>
    <p class="small">${esc(w.next)}</p>
    <p class="small" hidden><a href="../#paper">${esc(L.content.pdf.entry)} ${arrow}</a></p>
  </div>`;
  const kitLink = `<p class="seealso">${esc(w.wantCodes)} <a href="../business/#buy" data-goal="kit-workshop">${esc(w.withKit)} ${arrow}</a></p>`;
  const kitHow = `${esc(w.how)} <a href="../business/#buy">${esc(w.withKit)} ${arrow}</a>`;
  const mapLink = `<p class="seealso"><a href="../business/#map-example">${esc(w.mapLink)} ${arrow}</a></p>`;
  const priceLink = `<a href="../business/#workshop-prices">${esc(w.costTitle)} ${arrow}</a>`;
  const paperGuide = `<section id="paper-group"><h2>${esc(w.paperTitle)}</h2><p>${esc(w.paperTip)}</p>` +
    (L.content.group ? `<p><a href="../group/">${esc(w.qrLink)} ${arrow}</a></p>` : '') + '</section>';
  return {teaser, afterDownload, kitLink, kitHow, mapLink, priceLink, paperGuide};
}

const afterJs = `document.querySelectorAll('.ws-next').forEach(function(box){
  if (!box || !box.classList.contains('ws-next')) return;
  document.addEventListener('paper-downloaded',function(){
    box.hidden=false;
    if(box.getBoundingClientRect().bottom > window.innerHeight) box.scrollIntoView({block:'nearest'});
  });
  box.querySelector('button').addEventListener('click',function(){
    try{ if(window.discTrack) window.discTrack('paper-personal'); }catch(e){}
    box.querySelector('p').hidden=true; box.querySelector('p:last-child').hidden=false;
    box.querySelector('button').setAttribute('aria-pressed','true');
  });
});`;
const afterCss = '.ws-next{margin:12px 0;padding:16px;background:var(--soft);border:1px solid var(--line);border-radius:14px}.ws-next div{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}.ws-next p{margin:10px 0 0}';
module.exports = {css, js, landing, links, clientCopy, afterJs, afterCss};

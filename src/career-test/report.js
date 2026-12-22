// The example and the standalone mock-up never receive an order payload.
function careerReport(area, t, pages, icon, interests, example, track, purchase) {
  const price = n=>new Intl.NumberFormat(t.lang,{style:'currency',currency:t.currency,minimumFractionDigits:0,maximumFractionDigits:2}).format(n);
  const notice = key=>{if (!example) track(key);};
  const find = id=>area.querySelector('#ct-'+id);
  const control = (id,name,svg)=>`<button type="button" class="ct-tool" id="ct-${id}" aria-label="${esc(name)}">${icon(svg)}</button>`;
  const close = `<button type="button" class="ct-tool ct-dismiss" aria-label="${esc(t.close)}">${icon('close')}</button>`;
  const buyText = t.buy.replace('{price}',price(t.price));
  area.innerHTML = `
    <div class="ct-offer-copy">
      <div class="ct-kicker">${icon('file')}${esc(t.eyebrow)}</div>
      <h2 id="ct-offer-title">${esc(t.heading)}</h2>
      <p>${esc(t.lead)}</p>
      <ul>${t.benefits.map(s=>`<li>${icon('check')}${esc(s)}</li>`).join('')}</ul>
    </div>
    <button type="button" class="ct-book" id="ct-preview" aria-haspopup="dialog">
      <span class="ct-sheets"><img src="${esc(pages[0])}" width="1124" height="1590" alt="" loading="lazy"></span>
      <span class="ct-book-label">${icon('zoom')}${esc(t.preview)}</span>
    </button>
    <div class="ct-purchase">
      <button type="button" class="ct-primary" id="ct-buy" aria-haspopup="dialog">${esc(buyText)}${icon('arrow')}</button>
      <div class="ct-price-hint">${esc(t.regularLabel)} <s>${price(t.regular)}</s></div>
      <div class="ct-once">${esc(t.note)}</div>
    </div>
    <dialog id="ct-gallery" aria-labelledby="ct-gallery-title">
      <div class="ct-head"><h3 id="ct-gallery-title">${esc(t.previewTitle)}</h3>${close}</div>
      <div class="ct-page-view"><button type="button" id="ct-zoom" aria-label="${esc(t.zoom)}"><img alt="" id="ct-page"></button></div>
      <div class="ct-flip">
        ${control('prev',t.prev,'back')}
        <div aria-live="polite"><strong id="ct-caption"></strong><p id="ct-counter"></p></div>
        ${control('next-page',t.next,'arrow')}
      </div>
    </dialog>
    <dialog id="ct-order" aria-labelledby="ct-order-title">
      <div class="ct-head"><h3 id="ct-order-title">${esc(t.orderTitle)}</h3>${close}</div>
      <div class="ct-order-content">
        <div class="ct-item-line"><img width="74" height="105" alt="" src="${esc(pages[0])}">
          <div><strong>${esc(t.name)}</strong><p>${esc(t.eyebrow)}</p>
          <button type="button" class="ct-link" id="ct-see">${esc(t.preview)}</button></div>
        </div>
        <p>${esc(example?t.demo:t.selection)}</p><strong>${interests.map(name=>esc(name)).join(' · ')}</strong>
        <div class="ct-total">${esc(t.orderTotal)} <strong>${price(t.price)}</strong></div>
        ${purchase ? purchase.pay.form : `<div class="ct-no-payment"><strong>${esc(t.orderPreview)}</strong><p>${esc(t.orderNote)}</p></div>
        <button type="button" class="ct-primary ct-dismiss">${esc(t.return)}</button>`}
      </div>
    </dialog>`;
  area.hidden=false;
  const gallery=find('gallery'), order=find('order'), image=find('page'), zoom=find('zoom');
  let at=0;
  function setZoom(on) {
    zoom.classList.toggle('ct-zoomed',on);
    zoom.setAttribute('aria-label',on?t.fit:t.zoom);
    zoom.parentElement.scrollTo(0,0);
  }
  function show(index) {
    at=(index+pages.length)%pages.length;
    setZoom(false);
    image.src=pages[at];
    image.alt=t.samples[at];
    find('caption').textContent=t.samples[at];
    find('counter').textContent=t.counter.replace('{i}',at+1).replace('{total}',pages.length)+' · '+t.exampleNote;
  }
  function preview() {
    show(0);
    gallery.showModal();
    notice('report-preview');
  }
  find('preview').onclick=find('see').onclick=preview;
  find('prev').onclick=()=>show(at-1);
  find('next-page').onclick=()=>show(at+1);
  zoom.onclick=()=>setZoom(!zoom.classList.contains('ct-zoomed'));
  gallery.onkeydown=ev=>{
    if (zoom.classList.contains('ct-zoomed') || ev.altKey || ev.metaKey) return;
    if (ev.key==='ArrowRight') show(at+1);
    if (ev.key==='ArrowLeft') show(at-1);
  };
  if (purchase) purchase.pay.bind(area, purchase, t, price, track);
  find('buy').onclick=()=>{
    order.showModal();
    notice('report-click');
  };
  area.querySelectorAll('.ct-dismiss').forEach(b=>b.onclick=()=>b.closest('dialog').close());
}

'use strict';
const fs = require('node:fs'), path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const cost = p => new Intl.NumberFormat('ru-RU').format(p) + '\u00a0₽';

function card(t, price, prefix, esc) {
  return `<section class="service no-print" style="margin-top:24px"><div><h2>${esc(t.h1)}</h2><p>${esc(t.tagline)}</p>
    <p><a class="more" href="${prefix}career-kit/">${esc(t.more)} →</a></p></div><p class="price">${cost(price)}</p></section>`;
}

function render(L, price, endpoint, email, url, esc) {
  const t = L.content.bigfive.careerKit, fill = s => s.replace('{cost}', cost(price));
  const cta = esc(fill(t.cta));
  const content = `<div class="career">
    <section id="ckReturn" hidden tabindex="-1" aria-live="polite">
      <strong id="ckOrder"></strong><p id="ckState"></p>
      <button type="button" class="btn" id="ckGet" hidden>${esc(t.download)}</button>
      <button type="button" class="btn secondary" id="ckRetry" hidden>${esc(t.again)}</button>
      <p class="ck-help">${esc(t.contact).replace('{email}', `<a href="mailto:${esc(email)}">${esc(email)}</a>`)}</p>
    </section>
    <div class="ck-hero">
      <div>
        <div class="eyebrow">${esc(t.eyebrow)}</div>
        <h1>${esc(t.h1)}</h1>
        <p>${esc(t.lead)}</p>
        <a class="btn ck-cta" href="#buy">${cta}</a>
        <p class="ck-help">${esc(t.license)}</p>
      </div>
      <a class="ck-preview" href="guide.jpg" target="_blank" rel="noopener">
        <img src="guide.jpg" width="1026" height="1450" alt="${esc(t.sampleAlt)}">
        <span>${esc(t.sample)} ↗</span>
      </a>
    </div>
    <h2>${esc(t.scenarios)}</h2>
    <div class="ck-cases">${t.cases.map(([h,p,q], i) => `<section>
      <span aria-hidden="true">0${i+1}</span><h3>${esc(h)}</h3><p>${esc(p)}</p><blockquote>«${esc(q)}»</blockquote></section>`).join('')}</div>
    <h2>${esc(t.inside)}</h2>
    <dl>${t.items.map(([h,p]) => `<div><dt>${esc(h)}</dt><dd>${esc(p)}</dd></div>`).join('')}</dl>
    <h2>${esc(t.before)}</h2>
    <p>${esc(t.prep)}</p>
    <p>${esc(t.test)} <a href="../" target="_blank" rel="noopener">${esc(t.testLink)} ↗</a></p>
    <section id="buy">
      <h2>${esc(t.checkout)}</h2>
      <p>${esc(t.delivery)}</p>
      <p>${esc(t.usage)}</p>
      <form class="ym-disable-keys" id="ckForm" method="post">
        <label for="ckEmail">${esc(t.email)}</label>
        <div class="ck-row">
          <input type="email" inputmode="email" autocomplete="email" id="ckEmail" maxlength="64" required placeholder="name@example.com">
          <button type="submit" class="btn" disabled>${cta}</button>
        </div>
        <noscript>${esc(t.noscript)}</noscript>
        <div role="status" id="ckError"></div>
        <p class="ck-help">${esc(t.accept).replace('{offer}', `<a href="../../offer/">${esc(L.content.offer.linkText)}</a>`)} ${esc(t.data)}</p>
        <p class="ck-help"><a href="../../privacy/">${esc(t.privacy)}</a> · <a href="../../refund/">${esc(t.returns)}</a></p>
      </form>
    </section>
    <p class="ck-help">${esc(t.contact).replace('{email}', `<a href="mailto:${esc(email)}">${esc(email)}</a>`)}</p>
  </div>`;
  const settings = JSON.stringify({ endpoint, price, status:t.status }).replace(/</g,'\\u003c');
  return {
    content, title:fill(t.title), description:t.description, css:read('bf-career.css'),
    pageJs:read('bf-career-client.js')+`\ninitCareerKit(${settings});`,
    files:['src/bf-career.js','src/bf-career-client.js','src/bf-career.css','src/assets/bf-career/guide.jpg'],
    ldExtra:[{'@context':'https://schema.org','@type':'Product',name:t.h1,description:t.description,image:url+'guide.jpg',
      offers:{'@type':'Offer',price,priceCurrency:'RUB',availability:'https://schema.org/InStock',url}}]
  };
}
module.exports = {card, render};

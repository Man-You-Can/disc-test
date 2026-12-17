// Общая для DISC и Big Five проверка цен и порядка строк на экране результата.
const assert = require('node:assert/strict');
const clean = str => str.replace(/[\u2061-\u2063\s]/g,'');
module.exports = async function checkPrice(page,L,pair,checkout){
  const box = page.locator('.report-price');
  const T = L.content.situations;
  const format = n => new Intl.NumberFormat(L.dateLocale,n%1?{minimumFractionDigits:2}:{}).format(n);
  const saving = (Math.round(pair.regular*100)-Math.round(pair.offer*100))/100;
  const note = await box.locator('.report-discount strong').textContent();
  assert(clean(note).includes(format(saving)) && !/\{\w+\}/.test(note), note);
  assert(clean(await box.locator('.report-regular s').textContent()).includes(format(pair.regular)));
  assert(clean(await box.locator('button').textContent()).includes(format(pair.offer)));
  assert.deepEqual(await box.locator(':scope > *').evaluateAll(nodes=>nodes.map(n=>n.tagName==='BUTTON'?'button':n.className)),
    ['report-discount','button','report-payment','report-delivery']);
  assert.equal(await box.locator('.report-payment').textContent(),T.payment);
  assert.equal(await box.locator('.report-delivery').textContent(),T.delivery);
  for(const [label,price] of [['button','.xnew'],['.report-regular s','.xold']]){
    const amount = await page.locator(checkout+' .xbig '+price).evaluate(el=>el.lastChild.textContent.trim());
    const caption = await box.locator(label).textContent();
    assert(amount && caption.includes(amount.replace(/ /g,'\u00a0')),L.lang+' currency stays with amount in '+label);
  }
  const terms = await page.locator(checkout+' .xdeal-t small').textContent();
  assert(!clean(terms).includes(format(pair.regular)),terms);
};

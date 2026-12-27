'use strict';
// Verify the shared static catalog, including tables supplied by the other product builders.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const cfg = require('../site.config.json');
const disc = require('../src/report-editions.json'), bf = require('../src/bf-editions.json');
const escape = s => s.replaceAll('&','&amp;').replaceAll("'",'&#39;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for (const lang of cfg.languages) {
  const c = require('../src/locales/' + lang + '.json').content;
  const dir = path.join(__dirname, '../docs', lang === cfg.defaultLang ? '' : lang, 'services');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const copy=require('../src/locales/services/catalog.json')[lang];
  const t=require('../src/locales/cabinet/'+lang+'.json');
  const content=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  const catalog=content.split('<div class="items">')[1].split('<div class="empty"')[0].replace(/<[^>]*>/g,' ');
  const foreign={RUB:/\$|USD|€|EUR/,USD:/₽|RUB|€|EUR/,EUR:/₽|RUB|\$|USD/};
  assert.doesNotMatch(catalog,foreign[c.services.currency],lang+' catalog must use '+c.services.currency);
  assert.ok(content.includes('<h1>'+escape(copy.title)+'</h1>'),lang);
  assert.doesNotMatch(content,/\{[a-zA-Z_]\w*\}|undefined|\[object Object\]|__\w+__|<!--svc-/);
  assert.equal((content.match(/data-buy="/g)||[]).length,7);
  assert(!content.includes(escape(t.fx))&&!content.includes('data-fx'),lang+' currency footnote');
  for(const key of ['received','signupCode']){
    const template=require('../src/locales/services/checkout.json')[lang][key];
    assert.equal(template.split('{email}').length,2,lang+' '+key);
  }
  for(const key of ['workKit','careerKit','leadKit','fullKit','DISC','calc']){
    assert(content.includes('data-buy="'+key+'" aria-haspopup="dialog">'+escape(c.product.pay.button)),lang+' '+key);
  }
  assert(content.includes('id="checkout"')&&content.includes('pattern="[0-9]{4}" maxlength="4"')&&html.includes('webvisor:false'),lang);
  const ids=[...content.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,lang+' duplicate IDs');
  assert.equal((content.match(/data-sheet="/g)||[]).length,5);
  for(const [test,base] of Object.entries({disc:'',bigfive:'big-five/',attachment:'attachment/',temperament:'temperament/',career:'career-test/'})){
    const href='../'+base+'pdf/';
    const sheet=content.split('href="'+href+'#paper-request" data-sheet="'+test+'"')[1]?.split('</a>')[0];
    assert.ok(sheet?.includes(escape(t.free))&&sheet.includes(escape(c.paper.mail.button)),lang+' '+test);
    const form=fs.readFileSync(path.resolve(dir,href,'index.html'),'utf8');
    assert(form.includes('id="paper-request"')&&form.includes('id="pmForm"')&&form.includes('id="pmNl"')&&form.includes('"product":"'+test+'"'));
  }
  assert.ok(content.includes(escape(copy.pdf))&&html.includes('rel="canonical" href="'+cfg.siteUrl+'/'+(lang==='en'?'':lang+'/')+'services/"'));
  for(const k of ['team','codes','training','career','org','extras','person','pairs','pdf','calc','gift','thinking','portrait','eq','report-attachment','single','workKit','leadKit','fullKit','careerKit'])assert(ids.includes(k),lang+' '+k);
  assert.ok(content.includes('href="../business/account/"')&&content.includes('href="../business/account/#consult"'));
  for(const k of ['portrait','thinking','eq','report-attachment']) {
    const body=content.split('id="'+k+'"')[1].split('</section>')[0];
    if(k==='portrait'&&c.services.currency!=='RUB'){
      const profile=require('../src/locales/portrait/'+lang+'.json');
      assert(body.includes('<bdi class="price">'+escape(profile.calc)+'</bdi>')&&body.includes(escape(profile.pages)),lang);
      assert.doesNotMatch(body,/₽|RUB/);
    }else assert.match(body,/<bdi class="price">[^<]*\p{N}/u);
    assert.ok(body.includes('href="../'),lang+' '+k);
  }
  const reports = [
    ['disc-standard', disc[lang].standardName, '../extended-report/?edition=standard#buy', 8],
    ['disc-premium', disc[lang].premiumName, '../extended-report/?edition=premium#buy', 13],
    ['big-five-standard', bf[lang].standardName, '../big-five/?edition=standard#last', 8],
    ['big-five-premium', bf[lang].premiumName, '../big-five/?edition=premium#last', 13],
    ['career', c.careerTest.report.name, '../career-test/report/', 0],
    ['disc-pair', c.pair.services.name, '../pair/', 0],
    ['big-five-duo', c.bigfive.duo.h1, '../big-five/duo/', 0]
  ];
  for (const [id,name,link,count] of reports) {
    const card=content.split('id="report-'+id+'"')[1].split('</section>')[0];
    assert.ok(card.includes(escape(name))&&card.includes('href="'+link+'"'),lang+' '+id);
    assert.equal((card.match(/<li>/g)||[]).length,count,lang+' '+id);
    assert.match(card,/<bdi class="price">[^<]*\p{N}/u);
  }
  const extras = html.split('id="extras"')[1];
  for (const sub of ['gift','business','kit','big-five/report-pack','big-five/facilitator-kit','big-five/career-kit'])
    assert.ok(extras.includes('href="../' + sub + '/"'), lang + ' ' + sub);
  assert.ok(content.includes('href="../career-test/"') && content.includes('href="../offer/"') && content.includes('href="../refund/"'), lang);
  for (const [, href] of content.matchAll(/href="(\.\.\/[^"?#]+)/g))
    assert.ok(fs.existsSync(path.resolve(dir, href, href.endsWith('/') ? 'index.html' : '')), lang + ' ' + href);
}
const {quote,kits,tariffs}=require('../src/services/pricing');
const app=fs.readFileSync(path.join(__dirname,'../src/cabinet/app.js'),'utf8');
const serverFile=process.env.CABINET_CATALOG||path.join(__dirname,'../private/server/src/cabinet/catalog.js');
let reference;
if(fs.existsSync(serverFile)){
  // The price module only needs the argument validator. No database or credentials.
  const db=require.resolve(path.join(path.dirname(serverFile),'../db.js'));
  require.cache[db]={exports:{},loaded:true};
  reference=require(serverFile);
  assert.deepEqual(require(path.join(path.dirname(serverFile),'tariffs.json')),tariffs,'Regenerate the API tariff snapshot');

  for(const [lang,cur,prices] of [['ru','RUB',[99000,79000,59800]],['de','EUR',[1499,990,698]],['en','USD',[1499,990,698]]]){
    for(const [i,n] of [3,10,50].entries()){
      const actual=reference.price([{sku:'F360',qty:n}],lang);
      assert.equal(actual.currency,cur);
      assert.equal(actual.unit,prices[i]);
    }
  }
}
// Independent purchase paths must agree even for languages sharing one currency.
for(const lang of cfg.languages){
  const rates=tariffs[lang],cur=require('../src/locales/'+lang+'.json').content.services.currency;
  const suffix={RUB:'Rub',USD:'Usd',EUR:'Eur'}[cur];
  assert.equal(rates.currency,cur);
  const packs=cfg.businessPacks.map(p=>Math.round((p.lang[lang]??p['price'+suffix])*100));
  const ten=Math.round((cfg.bfPackLangPrices[lang]??cfg['bfPackPrice'+suffix])*100);
  assert.equal(quote(['BF'],10,rates).amount,ten);
  for(const qty of [3,9,10,49,50,99,100,1000]){
    const standard=packs[qty>=100?2:qty>=50?1:0];
    for(const sku of ['DISC','BF','CAREER','ATTACHMENT','DISC_PLUS','BF_PLUS','THINKING']){
      const q=quote([sku],qty,rates);
      if(!sku.endsWith('_PLUS')&&sku!=='THINKING')
        assert.equal(q.unit,sku==='BF'&&qty>=10?Math.min(standard,ten/10):standard,lang+' '+sku);
      if(reference){
        const bill=reference.price([{sku,qty}],lang);
        assert.equal(bill.amount,q.amount);
        assert.equal(bill.currency,cur);
      }
    }
  }
}
let verified=0;
for(const [id,skus] of Object.entries(kits)){
  assert.ok(app.includes(id+":["+skus.map(x=>"'"+x+"'").join(',')+"]"),id+' must match the company account');
  for(const lang of cfg.languages){
    const cur=require('../src/locales/'+lang+'.json').content.services.currency;
    for(let n=0;n<=501;n++){
      const q=quote(skus,n,tariffs[lang]);
      if(n*skus.length<3||n*skus.length>1000){assert.equal(q,null);continue}
      assert.equal(q.amount,n*q.unit);
      if(reference){
        const check=reference.price(skus.map(sku=>({sku,qty:n})),lang);
        assert.equal(cur,check.currency);
        assert.equal(q.amount,check.amount);
        assert.deepEqual(q.lines.map(x=>x.unit),check.cart.map(x=>x.unit));
        verified++;
      }
    }
  }
}
assert.equal(quote(kits.workKit,10,tariffs.ru).amount,1080000);
assert.equal(quote(kits.workKit,10,tariffs.pt).amount,6480);
assert.equal(quote(kits.fullKit,25,tariffs.ru).amount,4400000);
console.log('Services:',cfg.languages.length,'languages, 11 personal/pair reports and 5 paper forms per language.',verified,'server quote comparisons.');

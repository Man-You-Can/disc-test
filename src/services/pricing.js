'use strict';
// Same bundles as cabinet/app.js. Amounts in minor units, as in cabinet/catalog.js.
// Run tests/services.cjs with CABINET_CATALOG to check the published tariff snapshot.
const kits = {
  workKit:['DISC','BF'], careerKit:['BF','CAREER'],
  leadKit:['DISC_PLUS','BF_PLUS','THINKING'], fullKit:['DISC','BF','CAREER','THINKING']
};
// The code shop and account share the DISC tiers and ten-report Big Five price.
// Export this fixed price list for the API with node src/services/pricing.js.
const cfg=require('../../site.config.json');
const extras=[
  [['ru'],[99000,89000,79000],[79000,69000,59000]],
  [['en','ar','ja','zh-hant','de','fr'],[1399,1149,949],[949,799,649]],
  [['es','pl'],[1099,899,749],[749,599,499]],
  [['pt','tr','zh'],[649,549,449],[449,399,349]],
  [['id'],[549,449,349],[349,299,249]]
];
const tariffs=Object.fromEntries(cfg.languages.map(lang=>{
  const currency=require('../locales/'+lang+'.json').content.services.currency;
  const suffix={RUB:'Rub',USD:'Usd',EUR:'Eur'}[currency];
  const [,plus,iq]=extras.find(([langs])=>langs.includes(lang))||[];
  const standard=cfg.businessPacks.map(p=>Math.round(100*(p.lang?.[lang]??p['price'+suffix])));
  const bfTen=Math.round(100*(cfg.bfPackLangPrices[lang]??cfg['bfPackPrice'+suffix]))/10;
  if(!suffix||!plus||!iq||cfg.businessPacks.map(p=>p.from).join()!=='3,50,100'||
    ![...standard,...plus,...iq,bfTen].every(p=>Number.isSafeInteger(p)&&p>0))throw Error('Missing company prices for '+lang);
  return [lang,{currency,standard,plus,iq,bfTen}];
}));
if(require.main===module)console.log(JSON.stringify(tariffs,null,2));
function quote(skus,n,rates) {
  const count=skus.length*n;
  if(!Number.isInteger(n)||count<3||count>1000)return null;
  const tier=count>=100?2:count>=50?1:0;
  const lines=skus.map(sku=>{
    const standard=rates.standard[tier];
    const unit=sku.endsWith('_PLUS')?rates.plus[tier]:sku==='THINKING'?rates.iq[tier]:
      sku==='BF'&&n>=10?Math.min(standard,rates.bfTen):standard;
    return {sku,unit,amount:n*unit};
  });
  const unit=lines.reduce((s,x)=>s+x.unit,0);
  return {lines,unit,count,amount:unit*n};
}
function money(loc,currency,value){
  const digits=currency==='RUB'?0:2;
  return new Intl.NumberFormat(loc,{style:'currency',currency,currencyDisplay:currency==='RUB'?'narrowSymbol':'code',
    minimumFractionDigits:digits,maximumFractionDigits:digits}).format(value/100);
}
module.exports={kits,tariffs,quote,money};

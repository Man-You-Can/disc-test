'use strict';
// Same bundles as cabinet/app.js. Amounts in minor units, as in cabinet/catalog.js.
// Run tests/services.cjs with CABINET_CATALOG to check the published tariff snapshot.
const kits = {
  workKit:['DISC','BF'], careerKit:['BF','CAREER'],
  leadKit:['DISC_PLUS','BF_PLUS','THINKING'], fullKit:['DISC','BF','CAREER','THINKING']
};
const international={standard:[349,299,249],plus:[649,549,449],iq:[449,399,349],bfTen:299};
const tariffs = {
  RUB:{standard:[59000,49000,39000],plus:[99000,89000,79000],iq:[79000,69000,59000],bfTen:49000},
  USD:international,EUR:international
};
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

'use strict';
// Public preview only. The authenticated price and order still come from the API.
module.exports=function estimate(tariffs,kind,people,lang,stock={}){
  const products=[['DISC'],['BF'],['BF','CAREER']][kind];
  if(!products||!Number.isInteger(people)||people<1||people*products.length>1000)return null;
  const rates=tariffs[lang];
  const items=products.map(sku=>({sku,qty:Math.max(0,people-(stock[sku]?.available||0))})).filter(x=>x.qty);
  const missing=items.reduce((sum,x)=>sum+x.qty,0);
  const extra=missing?Math.max(0,3-missing):0;
  if(extra)items[0].qty+=extra;
  const qty=missing+extra;
  const base=rates.standard[qty>=100?2:qty>=50?1:0];
  const cart=items.map(x=>({...x,unit:x.sku==='BF'&&x.qty>=10?Math.min(base,rates.bfTen):base}));
  return {cart,qty,extra,amount:cart.reduce((sum,x)=>sum+x.unit*x.qty,0),currency:rates.currency,products,used:people*products.length-missing};
};

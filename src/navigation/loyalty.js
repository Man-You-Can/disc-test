'use strict';
const labels=require('../locales/navigation/header.json');

module.exports=function loyaltyMenu(lang){
  const t=require('../locales/loyalty/'+lang+'.json'),copy=labels[lang];
  return ['customer','employee'].map(kind=>{
    const id=kind+'s',page='business/loyalty/'+id+'/';
    const items=[
      [id,page,copy[kind+'Survey']],
      [id+'-demo','loyalty/respond/#demo='+kind,copy.sampleSurvey],
      [id+'-method',page+'#calculation',t.how],
      [id+'-report','/loyalty-ui/'+lang+'-'+kind+'.pdf',copy.sampleReport]
    ];
    if(require('../loyalty/sale').selling())items.push([id+'-prices',page+'#prices',t.sales.priceTitle]);
    return [id,t[kind].title,items,' '+id+'-menu'];
  });
};

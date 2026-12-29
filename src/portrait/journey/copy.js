'use strict';
// Reuse localized test and product names from the same sources as the site navigation.
const peaks=require('../../locales/portrait/peaks-ru.json');
function copy(L){
 const l=L.lang,t=require('../../locales/portrait/'+l+'.json');
 const labels=require('../../locales/portrait/journey/'+l+'.json');
 const account=require('../../locales/navigation/header.json')[l].account;
 const eq=require('../../eq/data/'+l+'.json'),soc=require('../../socionics/copy').get(l);
 const nav=key=>require('../../'+key).nav(L,'')[1];
 const titles={disc:l==='de'?'DISG':'DISC',bf:L.ui['nav.bigfive'],tp:L.content.temperament.nav,
  career:L.content.careerTest.nav,at:require('../../attachment/lang/'+l+'.json').names[0],
  iq:'IQ',eq:'EQ',types:nav('types'),socionics:soc.short,enneagram:nav('enneagram'),anxiety:nav('anxiety')};
 const minutes=n=>t.minutes.replace('{n}',n);
 const iq=l==='ru'?null:require('../../iq-pilot/international').pack(l).L;
 const j={...labels,account,settings:require('../../locales/portrait/settings.json')[l].title,portrait:t.title,pdf:l==='ru'?'Краткий PDF':L.ui['pages.pdf.download'],myRoute:l==='ru'?'Мой маршрут':labels.route,lang:l,close:L.ui['share.close'],derived:t.derived,nextTest:t.next,overlap:t.overlap,transferNote:t.transferNote,
   testsTitle:t.myTests,storage:t.storage,credit:t.creditRule,full:t.full,report:t.report,quick:minutes(9),
   paidPair:L.ui['nav.pair'],team:L.ui['nav.teams'],duo:L.content.bigfive.duo.h1,
   eqName:eq.meta[2],eqCount:eq.ui.count,mixed:soc.flat,
   iqLabels:iq?[iq.m,iq.s,iq.n,iq.v]:['Матрицы','Пространственное мышление','Числовые ряды','Словесные задачи'],
   iqPoints:L.content.tests.iqGuide.seo.points,iqRight:iq?.correct||'Верно решено',iqSkip:iq?.skipped||'Пропущено заданий',iqInfo:iq?.norm||'Эта шкала не измеряет IQ.',
   sep:l==='ru'?' из ':l==='ar'?' من ':' / '};
 for(const [k,v] of Object.entries(j)){
  if((Array.isArray(v)?v:[v]).some(x=>typeof x!=='string'||!x.trim()||/[<>"]/.test(x)))throw Error('Missing or unsafe journey text '+l+'/'+k);
 }
 const tests=peaks.map(([source,kind,name,dur,why,last],i)=>{
  if(l!=='ru'){
   name=titles[kind];
   dur=i===5?L.content.tests.iq.facts[0].split('·')[0].trim():i===9?require('../../enneagram').card(L).facts[0]:
     i===10?require('../../anxiety').card(L).facts[0]:minutes([10,15,6,5,5,0,7,4,6][i]);
  }
  return {source,kind,name,dur,why,last};
 });
 return {j,tests};
}
module.exports=copy;

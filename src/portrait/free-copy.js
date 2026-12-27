'use strict';
const {catalog}=require('../result-email/build');
const pick=(obj,fn)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,fn(v)]));
module.exports=function freeCopy(L){
 const {ui,profiles,styles,lang}=L;
 const {bigfive:bf,career,temperament:tp,attachment:at}=catalog(L).tests;
 const a=require('../attachment/lang/'+lang+'.json');
 return {
   profiles:pick(profiles,({name,summary})=>({name,summary})),
   styles:pick(styles,({strengths,growth,traits})=>({strengths,growth,traits})),
   flat:ui['report.flat'],strengths:ui['report.strengths'],growth:ui['report.growth'],
   bf,career,tp,at,today:a.ui.today,
   temperament:pick(L.content.temperament.profiles,p=>p[2]),
   attachment:pick(a.profiles,({example,practice})=>({example,practice}))
 };
};

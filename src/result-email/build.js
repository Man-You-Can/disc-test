'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').trim();
const privacy=Object.fromEntries(read('privacy.txt').split(/\r?\n/).map(line=>line.split('|')));
const scope=Object.fromEntries(read('repeat.txt').split(/\r?\n/).map(line=>line.split('|')));
const copies=Object.fromEntries(read('copy.txt').split(/\r?\n/).map(line=>{
 const [key,...v]=line.split('|');
 if(v.length!==13 || v.some(s=>!s))throw Error('Missing result text '+key);
 return [key,v];
}));
const VERSION='2027-01-01.1';
const safe=x=>JSON.stringify(x).replaceAll('<','\\u003c');
function catalog(L){
 const C=L.content,ui=L.ui,lang=L.lang;
 const [email,offer,stored,more,pd,sub,send,skip,open,terms,transmit,correct,scale]=copies[lang];
 const b=C.bigfive,t=C.temperament,g=C.careerTest,a=require('../attachment/lang/'+lang+'.json');
 const eq=require('../eq/data/'+lang+'.json'),iq=C.tests.iqGuide;
 const traits=Array.from('OCEAN').map(k=>b.traits[k]),groups=Array.from('RIASEC').map(k=>g.groups[k]);
 const profiles=Object.fromEntries(Object.entries(t.profiles).map(([k,p])=>[k,p.slice(0,2)]));
 const tests={
   disc:{name:L.brand},
   bigfive:{kind:'traits',name:ui['nav.bigfive'],labels:traits.map(x=>x.name),min:1,max:99,percentile:true,note:b.result.lead,
     readings:traits.map(x=>({L:x.low,M:x.mid,H:x.high}))},
   temperament:{kind:'pair',name:t.name,labels:[t.texts.result11,t.texts.result12],min:1,max:99,percentile:true,note:t.note,profiles},
   career:{kind:'interest',name:g.name,labels:groups.map(x=>x.name),max:20,note:g.scoresNote,readings:groups.map(x=>x.detail)},
   attachment:{kind:'pair',attachment:true,name:a.names[1],labels:[a.ui.anx,a.ui.avo],max:100,note:a.ui.limit,
     profiles:Object.fromEntries(Object.entries(a.profiles).map(([k,p])=>[k,[p.title,p.summary]]))},
   socionics:require('../socionics').descriptor(lang),
   enneagram:require('../enneagram').descriptor(lang),
   types:require('../types').descriptor(lang),
   eq:{kind:'emotion',name:eq.meta[2],labels:eq.topics,max:4,note:eq.ui.count,readings:eq.practices},
   iq:{kind:'tasks',name:C.tests.iq.name,labels:Array.from('msnv').map(k=>(iq.form||require('../iq-pilot/international').pack(lang).L)[k]),max:6,note:scale,points:iq.seo.points,correct}
 };
 const form={lang,dir:L.dir||"ltr",brand:L.brand,title:ui['estep.title'],done:ui['estep.step'],email,offer,stored,more,pd,sub,send,skip,open,transmit,
   bad:ui['intro.emailRequired'],required:ui['pd.required'],wait:ui['share.pdfWait'],retry:ui['share.retry'],failed:ui['share.sendFailed'].split(/(?<=[.。])(?: |(?<=[。]))/u)[0],sent:ui['share.sent'],version:VERSION};
 const style='*{box-sizing:border-box}body{max-width:680px;margin:6vh auto;padding:24px;color:#1b2735;background:white;font:16px/1.5 Arial,sans-serif;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse}td{padding:10px 4px;border-bottom:1px solid #dfe4ea;font-size:15px}.brand{font-weight:bold;letter-spacing:1px;color:#36546c}h1,h2{line-height:1.28}a{color:#215388}@page{size:A4;margin:16mm}@media print{body{margin:0;padding:0;font-size:11pt}a{display:none}}';
 return {form,terms,tests,style};
}
// Runs on my-result, including links in messages sent before the full view existed.
function mountViewer(tests,socionicsPath){
 function show(){
   const m=/^#v1\.([a-z]+)\.([0-9.]{1,60})$/.exec(location.hash);
   const scores=m&&m[2].split('.').map(x=>/^\d+$/.test(x)?Number(x):NaN);
   const r=m&&Object.hasOwn(tests,m[1])&&resultSummary(tests[m[1]],scores);
   if(r&&m[1]==='socionics'){
     // Keep the scores in a private fragment, never in the request or query string.
     location.replace('../'+socionicsPath+'#r=v1.socionics.'+scores.join('.'));
     return;
   }
   document.querySelector('main').innerHTML=r?r.html:'';
 }
 show();
 addEventListener('hashchange',show);
}
function publish({OUT,locales,pathsFor,pathOf,endpoint,token,enabled,newsletter,pdConsentText,escFull}){
 const all={},script=read('contact.js')+'\n'+read('client.js'),summary=require('../socionics/model').classifySocionics.toString()+'\n'+read('summary.js').split("if(typeof module")[0],css=read('style.css');
 for(const L of locales){
   const {lang}=L,dir=path.join(OUT,pathOf(lang)),d=catalog(L),f=d.form;
   // The GAD-7 guide has separate terms and never registers as a scored result.
   const guide=d.guide=require('../anxiety/mail').guide(lang,escFull);
   if(!privacy[lang]||!scope[lang]||guide.version!==VERSION)throw Error('Missing consent terms: '+lang);
   const title=L.ui['share.emailTitle'];
   const notice='<p>'+escFull(privacy[lang])+'</p>';
   // Both links start at the common scope. The guide never accepts scores.
   const legal='<section id="result-email"><div id="anxiety-email"><h2>'+escFull(title)+'</h2>'+
     '<p>'+escFull(scope[lang])+'</p><p>'+escFull(d.terms)+'</p><h3>'+escFull(guide.title)+'</h3>'+
     '<p>'+escFull(guide.terms)+'</p><p>'+VERSION+'</p></div></section>';
   if(enabled)for(const slug of ['privacy','consent']){
     const file=path.join(dir,slug,'index.html'),old=fs.readFileSync(file,'utf8');
     if(!old.includes('</h1>'))throw Error(file);
     fs.writeFileSync(file,old.replace('</h1>',()=>'</h1>'+legal+(slug==='privacy'?notice:'')));
   }
   d.consent=guide.consent=[f.pd,title,scope[lang],d.terms,guide.title,guide.terms,VERSION,pdConsentText(L)].join('\n\n');
   d.unsubscribe=L.ui['email.unsubscribe'];
   all[lang]=d;
   const browser={...f,logo:require('../selfmio'),correct:d.tests.iq.correct,home:'/'+pathOf(lang),endpoint,token,newsletter,guide:guide.copy,tests:{...Object.fromEntries(Object.entries(d.tests).map(([k,t])=>[k,t.name])),anxiety:guide.name}};
   function writeForm(config){
     const shared='(function(){\n'+script+'\nmountResultEmail('+safe(config)+','+safe(css)+');\n})();';
     const hash=require('node:crypto').createHash('sha256').update(shared).digest('hex').slice(0,14);
     const js='result-email-'+lang+'-'+hash+'.js';
     fs.writeFileSync(path.join(OUT,js),shared);
     return {shared,js};
   }
   const {shared,js}=writeForm(browser);
   const discCopy=require('../disc-overrides.json')[lang]?.email;
   const discJS=discCopy ? writeForm({...browser,...discCopy}).js : js;
   const bigFiveCopy=require('../bigfive-email.json')[lang];
   const bigFiveJS=bigFiveCopy ? writeForm({...browser,...bigFiveCopy}).js : js;
   const tempCopy=require('../temperament/copy').wording(L).email;
   const tempJS=tempCopy ? writeForm({...browser,...tempCopy}).js : js;
   const paths=pathsFor(L);
   for(const [key,sub] of Object.entries(paths)){
     const file=path.join(dir,sub,'index.html'),old=fs.readFileSync(file,'utf8');
     const descriptor=key==='anxiety'?guide:d.tests[key];
     if(!descriptor?.name || (key!=='disc' && key!=='anxiety' && (!descriptor.labels?.length || !descriptor.max)) ||
         !old.includes("window.resultEmailStep?.('"+key+"'") || !old.includes('</head>'))throw Error('Missing email completion hook '+key+' / '+lang);
     // IQ deliberately forbids external scripts. Keep its CSP intact.
     const tag=key==='iq'?'<script>'+shared+'</script>':'<script defer src="/'+(key==='disc'?discJS:key==='bigfive'?bigFiveJS:key==='temperament'?tempJS:js)+'"></script>';
     if(enabled)fs.writeFileSync(file,old.replace('</head>',()=>tag+'</head>'));
   }
   const target=path.join(dir,'my-result');
   fs.mkdirSync(target,{recursive:true});
   const view='<!doctype html><html lang="'+lang+'" dir="'+f.dir+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'"><title>'+escFull(f.title)+'</title><style>'+d.style+'</style></head><body><main></main><p><a href="../tests/">'+escFull(L.ui['nav.tests'])+'</a></p><script>'+summary+'\n'+
    '('+mountViewer.toString()+')('+safe(d.tests)+','+safe(paths.socionics)+');</script></body></html>';
   fs.writeFileSync(path.join(target,'index.html'),view);
 }
 if(process.env.RESULT_EMAIL_CATALOG)fs.writeFileSync(process.env.RESULT_EMAIL_CATALOG,JSON.stringify(all));
}
module.exports={publish,catalog,VERSION};

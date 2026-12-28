'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
// Hooks run only after an owned result has been rendered. No observers of
// questionnaire answers, no redirects and no interference with the email step.
const hooks={
 disc:["view.querySelectorAll('.legend input')","if(opts.own&&!opts.fromAdmin)window.smResult?.(view,1);"],
 bigfive:["view.bind(app);","window.smResult?.(app,2);"],
 temperament:["get('heading').focus({preventScroll:true});","window.smResult?.(get('result'),3);"],
 career:["const jobs = $('#ct-jobs');","if(!example)window.smResult?.(stage,4);"],
 attachment:["const stamp=completed;","window.smResult?.(screen,5,false,[result.anxiety,result.avoidance].map(v=>Math.round(v.mean*100)),completed);"],
 iq:['else question(focus);','if(m==="result"&&answered()>0)window.smResult?.(stage,6,false,banks.map((_,b)=>main.filter(t=>t.b===b&&success(t)).length).concat(24-answered()),0,state.id);',true],
 eq:["const b=root.querySelector('header button');","if(!demo&&mode==='summary')window.smResult?.(page,7,false,topics.map((_,k)=>profile(a,k).count));"],
 types:['countries(r.scores);','window.smResult?.(stage,8,false,r.scores,time);'],
 socionics:["$('print').onclick=","window.smResult?.(stage,9,false,scores);"],
 enneagram:["el('restart').onclick=","window.smResult?.(stage,10,false,scores);"],
 anxiety:["info.hidden=false;el('ax-preview').hidden=limited;focus(run);","window.smResult?.(run,11,limited,[total],Date.now());"]
};
function insert(source,token,value,after=false){
 if(source.split(token).length!==2)throw Error('Missing or ambiguous journey hook: '+token);
 return source.replace(token,()=>after?token+value:value+token);
}
module.exports=function buildJourney(base,paths,endpoint){
 const tests=[null,...require('../../locales/portrait/peaks-ru.json').map(([key,kind,name,dur,why,last])=>{
  if(!Object.hasOwn(paths,key))throw Error('Unknown test '+key);
  return {name,dur,kind,why,last,source:key,href:'/ru/'+paths[key]};
 })];
 const script=['(()=>{','"use strict";',...['progress','artwork','walk','cabinet','mount'].map(f=>read(f+'.js')),
  'installJourney('+JSON.stringify(tests)+','+JSON.stringify(read('mountains.css'))+','+JSON.stringify(endpoint)+');','})();'].join('\n');
 new vm.Script(script);
 if(/<\/script/i.test(script))throw Error('Unexpected markup');
 const hash=crypto.createHash('sha256').update(script).digest('hex').slice(0,14);
 const file='journey.js';
 fs.writeFileSync(path.join(base,'portrait',file),script);
 const tag='<script defer src="/ru/portrait/'+file+'?v='+hash+'"></script>';
 const css='<style>'+read('layout.css')+'</style>';
 const account=path.join(base,'portrait','index.html');
 const html=fs.readFileSync(account,'utf8');
 fs.writeFileSync(account,insert(insert(html,'<script defer src="portrait.js?',tag),'</head>',css));
 for(const [key,[marker,call,after]] of Object.entries(hooks)){
  const target=path.join(base,paths[key],'index.html');
  let s=fs.readFileSync(target,'utf8');
  // A fresh start must get a new timestamp even when the totals match a prior attempt.
  for(const [kind,marker] of Object.entries({socionics:"window.testActivity?.('finish');",enneagram:"window.testActivity?.('finish');",eq:"window.testActivity?.('finish');"})){
   if(key===kind)s=insert(s,marker,"try{sessionStorage.removeItem('selfmio.pending."+kind+"')}catch{};",true);
  }
  // Own DISC results can be reopened without putting their code in a URL.
  if(key==='disc')s=insert(s,"if(h==='#admin')",read('last.js'));
  s=insert(s,marker,call+'\n',after);
  // IQ allows inline scripts only. Other pages share a versioned resource.
  const src=key==='iq'?'<script>'+script+'</script>':
   '<script>window.smResult=(...args)=>{window.smPending=args};</script>'+tag;
  fs.writeFileSync(target,insert(s,'</head>',css+src));
 }
};

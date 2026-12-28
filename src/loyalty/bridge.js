'use strict';
// Install only in opted-in builds. Fail the build on a changed cabinet contract.
const fs=require('node:fs'),path=require('node:path');
module.exports=function bridge({dir,data}){
 const at=p=>path.join(dir,p);
 const src=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
 for(const lang of Object.keys(data)){
   const t=require('../locales/loyalty/'+lang+'.json');
   data[lang].t.loyalty=t.section;
   for(const k of ['customer','employee'])for(const n of [100,500,2000])
     data[lang].t['LOY_'+(k==='customer'?'C':'E')+n]=t[k].title+' · '+n;
   data[lang].loyalty=t;
   fs.writeFileSync(at('locale-'+lang+'.js'),'CABINET.data['+JSON.stringify(lang)+']='+JSON.stringify(data[lang])+';');
 }
 let js=fs.readFileSync(at('app.js'),'utf8');
 function hook(code,next){
   if(js.split(code).length!==2)throw Error('Cabinet integration: '+code);
   js=js.replace(code,()=>next);
 }
 const visible=process.env.LOYALTY_VISIBLE==='1';
 if(visible)hook("'tasks','results','payments',","'tasks','results','loyalty','payments',");
 hook('const screens={home,',"const screens={loyalty:()=>'<div id=\"loyalty\"></div>',home,");
 hook("title('mine',btn('refresh'))+feedback","title('mine',btn('refresh'))+'<div id=\"lo-mine\"></div>'+feedback");
 hook("?.includes('application/pdf')","?.match(/application\\/pdf|text\\/csv/)");
 hook('let initial=location.hash.slice(1);',`let initial=location.hash.slice(1);
 const requestedSurvey=initial==='consult'?new URLSearchParams(location.search).get('survey'):null;
 let surveyTopic=['customer','employee'].includes(requestedSurvey)?requestedSurvey:null;
 const loyaltyEntry='disc.loyalty.entry';
 if(/^loyalty(-customer|-employee)?$/.test(initial))try{
   sessionStorage.setItem(loyaltyEntry,JSON.stringify({kind:initial.split('-')[1],until:Date.now()+1800000}));
 }catch{}`);
 hook("const start=hr()?'home'",`if(hr()&&!token&&!['mine','consult','payments'].includes(want)){
   let entry;
   try{entry=JSON.parse(sessionStorage.getItem(loyaltyEntry));sessionStorage.removeItem(loyaltyEntry);}catch{}
   if(entry?.until>Date.now())return navigate('loyalty',{kind:entry.kind});
 }
 const start=hr()?'home'`);
 hook("if(k==='consult'){main.removeAttribute('aria-busy');return consultation();}",`if(k==='consult'){
   main.removeAttribute('aria-busy');consultation();
   if(surveyTopic){main.querySelector('[name=question]').value=dict.loyalty[surveyTopic].title;surveyTopic=null;}
   return;
 }`);
 hook('  const mode=screen;',`  const mode=screen;
  const inquiry=mode==='consult'&&requestedSurvey&&main.querySelector('form[data-op="consult"]');
  const contactDraft=inquiry&&Object.fromEntries(new FormData(inquiry));`);
 hook('  if(draft){\n    const f=',`  if(contactDraft){
    const inquiry=main.querySelector('form[data-op="consult"]');
    if(inquiry){
      for(const field of ['name','company','email','channel','phone','volume','frequency','time','question']){
        if(Object.hasOwn(contactDraft,field))inquiry.elements[field].value=contactDraft[field];
      }
      inquiry.elements.channel.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  if(draft){
    const f=`);
 const done="main.removeAttribute('aria-busy');main.focus({preventScroll:true});window.scrollTo(0,0);";
 hook(done,done+`
 if(${visible}&&hr()&&['home','payments','results'].includes(k))
   main.querySelector('.sm-ledger + .sm-work,footer')?.insertAdjacentHTML('beforebegin',go('loyalty'));
 if(org?.status==='active'&&(k==='mine'||k==='loyalty'&&hr())){
   const target=main.querySelector(k==='mine'?'#lo-mine':'#loyalty');
   try{
    if(!window.DiscLoyalty)await new Promise((ok,no)=>{
     const script=document.createElement('script');script.onload=ok;script.onerror=no;
     script.src='/loyalty-ui/company.js?v='+CABINET.version;document.head.append(script);
    });
    if(turn===epoch)await window.DiscLoyalty({target,api,lang,t:dict.loyalty,org,user:session.user,languages,money,error,filters,signal:controller.signal,mine:k==='mine'});
   }catch(e){if(k!=='mine'||e.api==='session')throw e;}
 }`);
 fs.writeFileSync(at('app.js'),js);
 fs.appendFileSync(at('style.css'),'\n'+src('style.css')+'\n'+src('report.css'));
 // The optional client and styles participate in cache invalidation.
 fs.appendFileSync(at('app.js'),'\n// loyalty '+require('node:crypto').createHash('sha256').update(src('company.js')+src('report.js')+src('form.js')+src('../qr.js')).digest('hex')+'\n');
};

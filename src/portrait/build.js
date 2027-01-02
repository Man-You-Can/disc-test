'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const socialLinks = require('../navigation/social-links');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const model=require('./model');
const discPreview=require('../disc-preview');
const policy='Войти в личный кабинет можно по ссылке или четырёхзначному коду из письма. Адрес нужен для входа, поиска личных заказов и зачёта покупок. Ссылка и код действуют 10 минут. После входа оба становятся недействительными. Для сохранения входа используется защищённый файл cookie. Сеанс действует до 400 дней с последнего обращения к кабинету и продлевается при использовании. На общем устройстве после работы нажмите «Выйти».';
const history='По отдельному выбору пользователя в кабинет передаются дата, вид теста и показатели по шкалам. По датам первых сохранённых результатов восстанавливаются маршрут и достижения. Для результата тревожности отдельно сохраняются дата и балл, зашифрованный в браузере паролем пользователя. Пароль не передаётся оператору. В полный портрет входят только пять основных разделов. Ответы на отдельные вопросы в кабинет не отправляются. Результаты доступны 365 дней после сохранения. Отдельную запись или весь профиль можно удалить в кабинете. Удаление не затрагивает заказы и данные браузера. Для удаления данных заказов обратитесь к оператору.';
const order='Полный портрет личности — персональный PDF на русском языке из 10 разделов. Для него мы берём последние сохранённые результаты четырёх тестов — DISC, «Большой пятёрки», на профориентацию и на тип привязанности. Темперамент определяем по двум шкалам «Большой пятёрки». В отчёте вы найдёте разбор взаимосвязей между результатами, примеры фраз и план практики. Отчёты по отдельным тестам в стоимость портрета не входят.';
const terms='Полный портрет стоит 2 990 ₽. Из этой суммы мы вычитаем стоимость личных отчётов по отдельным тестам, если вы оплатили их в рублях и указали тот же подтверждённый адрес электронной почты. Не учитываются отчёты по тревожности, заказы с возвратом, сертификаты, парные и корпоративные заказы, а также наборы. Сумма зачёта не может превышать стоимость портрета. Если она покрывает всю стоимость, доплачивать не нужно. Покупка разовая. На один адрес можно заказать один портрет. Изменения в истории результатов не влияют на уже оформленный отчёт.';
const delivery='Для выполнения заказа используются адрес, имя с обложки и показатели на момент оформления. PDF направляется на почту в течение 24 часов с оплаты или оформления без доплаты. Скачать готовый файл можно в течение 30 дней. Данные для изготовления портрета в заказе удаляются через 30 дней после отправки, по неоплаченному заказу через 7 дней. Сведения о расчётах хранятся на общих условиях.';
const russianDocs={
  offer:[order,terms,delivery],
  services:[order,terms,delivery],
  privacy:[policy,history,delivery],
  consent:['Я разрешаю оператору собирать, записывать, хранить, использовать, извлекать, удалять и уничтожать данные в объёме выбранного мной действия. Согласие на вход, сохранение результатов и оформление заказа даётся раздельно. Отзыв возможен через обращение к оператору.',policy,history,delivery],
  refund:['Для полного портрета личности применяются общие правила возврата персональных отчётов. При расчёте возврата учитывается фактически внесённая доплата.']
};
const literal=x=>JSON.stringify(x).replace(/</g,'\\u003c');
module.exports=function buildPortrait(out,endpoint,blocks,{L,pathOf,hl,escFull,arrow,accountHeader,accountCounter,fonts,reportPrice,typography}){
 const {lang,ui,content:c}=L,base=path.join(out,pathOf(lang)),folder=path.join(base,'portrait');
 const copy=require('../locales/portrait/'+lang+'.json');
 const a=require('../attachment/lang/'+lang+'.json'),bf=c.bigfive,career=c.careerTest;
 const required=Object.keys(require('../locales/portrait/en.json'));
 for(const key of required){
   if(lang==='ru'&&key.endsWith('Policy'))continue;
   if(!copy[key]||/[<>]/.test(copy[key]))throw Error(lang+' portrait: '+key);
 }
 if(!/^[^\[\]]*\[[^\[\]]+\][^\[\]]*$/.test(copy.consentLogin))throw Error(lang+' portrait: missing [consent link]');
 const docs=lang==='ru'?russianDocs:{
   privacy:[copy.authPolicy,copy.historyPolicy,copy.deliveryPolicy],
   consent:[copy.consentPolicy,copy.authPolicy,copy.historyPolicy,copy.deliveryPolicy],
   offer:[copy.pages,copy.pitchPdf,copy.snapshot,copy.orderPolicy,'2 990 ₽. '+copy.creditRule,copy.delivery,copy.deliveryPolicy],
   services:[copy.pages,copy.pitchPdf,copy.snapshot,copy.orderPolicy,copy.delivery,copy.deliveryPolicy],
   refund:[copy.refundPolicy]
 };
 if(!docs.services)docs.services=docs.offer;
 const root=pathOf(lang)?'../../':'../';
 const namesOf=(obj,keys)=>keys.map(k=>obj[k].name);
 const names={disc:[...'DISC'].map(k=>L.keys[k]),
   bf:[...namesOf(bf.traits,[...'OCEAN']),...namesOf(bf.aspects,['IT','OP','IN','OR','EN','AS','CO','PO','VO','WI'])],
   tp:[bf.traits.E.name,copy.stable],career:namesOf(career.groups,[...'RIASEC']),at:[a.ui.anx,a.ui.avo]};
 const titles={disc:lang==='de'?'DISG':'DISC',bf:ui['nav.bigfive'],tp:c.temperament.nav,career:career.nav,at:a.names[0]};
 const ax=require('../anxiety').read(lang);
 const help=require('../locales/help/'+lang+'.json');
 const T={...copy,helpLogin:help.answers.code[0],helpOrder:help.topics.payment[0],reportPrice,allTests:ui['nav.tests'],anxietyTitle:ax.book[0],anxietyOpen:ax.ui[14],lang,locale:L.dateLocale,arrow:arrow(L),names,titles,flat:career.flat,weak:career.weak,
   reasons:{disc:copy.whyDisc,bf:copy.whyBigFive,tp:copy.whyTemperament,career:copy.whyCareer,at:copy.whyAttachment},
   sampleUrl:lang==='ru'?'example.pdf':root+'ru/portrait/example.pdf',
   take:bf.nav[0].label,continueTest:c.temperament.cta,email:ui['mail.email'],delete:ui['admin.delete'],offer:ui['nav.offer']};
 for(const value of [...Object.values(names).flat(),...Object.values(titles),T.take,T.continueTest,T.email,T.delete,T.offer]){
   if(typeof value!=='string'||!value||/[<>]/.test(value))throw Error('Missing scale or label '+lang+' '+value);
 }
 fs.mkdirSync(folder,{recursive:true});
 if(model(T).price!==299000)throw Error('Refresh portrait terms');
 const resource=(ext,data,name='portrait')=>{
   const file=name+'.'+ext;
   fs.writeFileSync(path.join(folder,file),data);
   return file+'?v='+crypto.createHash('sha256').update(data).digest('hex').slice(0,12);
 };
 // Load only public copy and the renderer on demand. No result goes in the URL.
 const freeModule=[read('free.js').split('if(typeof module')[0],read('free-pdf.js'),
   'const copy='+literal(require('./free-copy')(L))+';',
   'export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}'].join('\n');
 T.freeModule=resource('js',freeModule,'free-report');
 T.freeDownload=ui['pages.pdf.download'];
 T.freeWait=ui['share.pdfWait'];
 let client=read('client.js').replace(' /*__READ_LOCAL__*/\n',()=>read('local.js'));
 {
   const {j,tests}=require('./journey/copy')(L);
   const s=require('../socionics/copy').get(lang),ty=require('../types/lang/'+lang+'.json');
   T.j=j;
   const settings=require('../locales/portrait/settings.json');
   const strings=settings[lang];
   if(!strings||Object.keys(settings.en).some(k=>!strings[k]||/[<>]/.test(strings[k])))throw Error('Missing settings translation '+lang);
   const labels=Object.keys(settings.en.avatarNames).map(key=>strings.avatarNames[key]);
   if(new Set(labels).size!==8||labels.some(v=>typeof v!=='string'||!v.trim()||/[<>]/.test(v)))throw Error('Invalid avatar labels '+lang);
   T.settings={...strings,tests:Object.fromEntries(tests.map(t=>[t.kind,t.name]))};
   T.eraseInfo=strings.erase;
   for(const name of ['privacy','consent'])docs[name]=[...docs[name],strings.policy];
   client=client.replace(' function render(){',()=>read('avatars.js')+'\n'+read('settings.js')+'\n function render(){');
   const {standard,premium}=require('../report-editions.json')[lang];
   T.reader={standard,premium,close:ui['share.close'],prev:ui['test.prev'],next:ui['test.next']};
   const chartLabels=['graphTitle','graphAria','legendNet','legendMost','legendLeast','statsTitle','traits','howto'];
   const {intro,display:{how,net}}=c.situations;
   T.disc={intro,display:{how,net},keys:L.keys,again:copy.discAgain||ui['share.restart'],buy:career.report.buy,
     ui:Object.fromEntries(chartLabels.map(k=>['report.'+k,ui['report.'+k]]))};
   const ranges=[[5,6],[5,4],[4,5],[4,32],[9,20],[1,21]];
   T.records={tests:Object.fromEntries(tests.slice(5).map(({kind,name},i)=>[kind,[name,...ranges[i]]])),
     labels:ty.labels,names:ty.names,types:require('../enneagram/lang/'+lang+'.json').types.map(t=>t[0]),
     socio:s.profiles.map(p=>p.label+' · '+p.name),axes:s.axes.map(a=>[a.left,a.right]),
     topics:require('../eq/data/'+lang+'.json').topics,levels:ax.levels,note:ax.notes};
   client=[require('../socionics/model').classifySocionics,require('../types/model').profile,require('../enneagram/model').classify,
     read('journey/records.js'),read('../disc-profile.js'),read('disc.js'),client].join('\n');
   let layout=read('journey/account.js');
   {
     const promo=require('../full-portrait/build');
     layout=layout.replace('  /*__FULL_CARD__*/',()=>promo.account(lang));
     if(!layout.includes('pfAccount'))throw Error('Missing portrait offer');
     const save="     if(records&&!order&&location.hash==='#save'){";
     client=client.replace(save,()=>[
       "     if(!order&&location.hash==='#checkout'){",
       "       history.replaceState(null,'',account?.owned?'#reports':'#full');",
       "       if(!account)login();",
       "       else if(!account.owned&&root.querySelector('#full [data-do=purchase]'))purchase();",
       "     }",save].join('\n'));
   }
   const point='   // Only animate new progress.';
   if(!client.includes(point))throw Error('Missing account journey hook');
   client=read('free.js').split('if(typeof module')[0]+'\nconst journeyCopy='+literal(require('./free-copy')(L))+';\n'+
    client.replace(' initAccountHeader();',()=>discPreview.client(L,out,root)+'\n initAccountHeader();')
     .replace(point,()=>layout+'\n'+point);
 }
 const js=['(()=>{',read('model.js'),read('../bigfive.js').split('function initBigFive(')[0],read('../career-test/model.js').split('module.exports')[0],accountHeader.script,accountCounter,read('trail.js'),read('route.js').split('if(typeof module')[0],client,
   'mountPortrait('+JSON.stringify(endpoint)+','+blocks+','+literal(T)+');})();'].join('\n');
 new (require('node:vm').Script)(js);
 // The anonymous preflight and the credentialed request can use different connection pools.
 const vars={LANG:hl(lang),DIR:L.dir,TITLE:copy.title,BRAND:L.brand,APIORIGIN:new URL(endpoint,'https://api.disc-test.org').origin,
   LOADING:copy.loading,NOSCRIPT:copy.noscript,PRIVACY:ui['nav.privacy'],
   OFFER:T.offer,HELP:help.nav,CONTACT:ui['nav.contact'],CLOSE:ui['share.close'],JS:resource('js',js),CSS:resource('css',':root{--font-head:'+typography.head+';--font-body:'+typography.body+'}\n'+read('page.css')+read('../disc-profile.css')+read('disc.css')+discPreview.css+accountHeader.css+'\n'+read('settings.css')+require('../full-portrait/build').css)};
 const page=read('page.html').replace(/__([A-Z]+)__/g,(_,key)=>{
   if(key==='FONTS')return fonts;
   if(key==='SOCIALS')return socialLinks(lang).html;
   if(key==='HEADER')return accountHeader.render(L,code=>root+pathOf(code)+'portrait/','personal');
   if(!vars[key])throw Error(lang+' portrait: '+key);
   return escFull(vars[key]);
 });
 fs.writeFileSync(path.join(folder,'index.html'),page);
 if(lang==='ru')fs.copyFileSync(path.join(__dirname,'example.pdf'),path.join(folder,'example.pdf'));
 const links={'':'#view .share.no-print h2','big-five':'#bfRelated','temperament':'#tp-result','career-test':'#ct-offer:not([hidden])'};
 for(const key of [...Object.keys(links),'tests','attachment','extended-report/thanks',...Object.keys(docs)]){
   const file=path.join(base,key,'index.html');
   let html=fs.readFileSync(file,'utf8');
   const url=key.includes('/')?'../../portrait/':key?'../portrait/':'portrait/';
   const put=(find,insert)=>{
     const next=html.replace(find,()=>insert);
     if(next===html)throw Error('Missing portrait anchor '+key+' '+find);
     html=next;
   };
   const title=escFull(copy.title),link='<a href="'+url+'">'+escFull(copy.go)+' '+T.arrow+'</a>';
   const panel='<h2>'+title+'</h2><p>'+escFull(copy.intro)+'</p>'+link;
   if(docs[key]){
     const text='<section id="portrait"><h2>'+title+'</h2>'+docs[key].map(s=>'<p>'+escFull(s)+'</p>').join('')+'<p>'+link+'</p></section>';
     put('</main>',text+'</main>');
   }
   if(key==='tests'||key==='extended-report/thanks')put('</main>','<section class="card no-print">'+panel+'</section></main>');
   if(Object.hasOwn(links,key)){
     const selector=links[key];
     const script=`(function(){
      function show(){
        const el=document.querySelector('${selector}');
        if(!el||document.getElementById('portrait-next'))return;
        if(el.id==='ct-offer'&&document.querySelector('.ct-sample'))return;
        const dest=el.closest('.share,.nextsteps')||el;
        const box=document.createElement('section');
        box.id='portrait-next';box.className='card no-print';box.style.marginBlock='20px';
        box.innerHTML=${literal(panel)};
        if(el.id==='tp-result')el.append(box);else dest.after(box);
      }
      show();new MutationObserver(show).observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
     })();`;
     put('</body>','<script>'+script+'</script></body>');
   }
   if(key==='temperament'){
     put("if(continuing)s.completed=Date.now();else s.done=true;","if(continuing)s.completed=Date.now();else {s.done=true;s.portraitAt=Date.now();}");
   }
   if(key==='attachment'){
     put("const stamp=completed;",`const stamp=completed;
       const portrait=document.createElement('button');
       portrait.type='button';portrait.className='at-primary';portrait.textContent=${literal(copy.transfer)};
       const note=document.createElement('p');note.className='at-hint';
       note.textContent=${literal(copy.transferNote)};
       area.after(portrait,note);
       portrait.onclick=()=>{
         if(!completed||completed!==stamp)return;
         try{
           sessionStorage.setItem('disc.portrait.at',JSON.stringify({kind:'at',at:stamp,v:[result.anxiety,result.avoidance].map(v=>Math.round(v.mean*100))}));
           location.assign('../portrait/');
         }catch{note.textContent=${literal(copy.storage)}}
       };`);
   }
   fs.writeFileSync(file,html);
 }
};

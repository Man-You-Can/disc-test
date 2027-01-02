(()=>{
"use strict";
const J={"p1":"Force de caractère","p2":"Nouveaux horizons","p3":"Feu intérieur","p4":"Harmonie","route":"Parcours","tests":"Mes tests","reports":"Rapports","ideas":"Découvertes","awards":"Réussites","optional":"Facultatif","result":"Résultat","open":"Ouvrir","first":"Premier pas","joined":"Nouveau lien","three":"Trois sommets","how":"Comment réussir","won":"Réussite débloquée","nextPrize":"Prochaine réussite","bought":"Rapport acheté","one":"Passez un test sur l’un des trois sommets principaux.","pair":"Passez les deux tests d’une des paires ci-dessous.","all":"Complétez toutes les sections de ce sommet.","summit":"Complétez les dix sections principales. Le sommet Harmonie est facultatif.","complete":"Vous avez atteint les trois sommets principaux.","c1":"Quand votre style de communication vous aide-t-il à prendre la parole en groupe ?","c2":"Face à un collègue inquiet, donnez-vous des conseils ou écoutez-vous d’abord ?","c3":"Comment conciliez-vous logique et émotions dans une discussion difficile ?","c4":"Qu’est-ce qui vous pousse à choisir une tâche plutôt qu’une autre ?","start":"Choisissez votre premier test sur la carte","prev":"Sommet précédent","next":"Sommet suivant","jump":"Passer","reached":"Sommet atteint","two":"1 test, 2 sections","firstStop":"Première étape","nextStop":"Étape suivante","save":"Enregistrer dans mon compte","here":"Continuez sur un autre appareil.","savePrivate":"Transférez le score dans cet onglet et créez un mot de passe pour l’enregistrer.","resume":"Vous pouvez enregistrer les 11 résultats. Connectez-vous avec la même adresse e-mail pour retrouver votre parcours et vos réussites.","choose":"Choisir un test","plan":"Plan de développement","scales":"Scores par échelle","pickReport":"Choisir un rapport","from":"à partir de","socMid":"Point médian","or":"ou","noType":"Aucun type dominant","max20":"20 points maximum par échelle.","openScore":"Voir le résultat","selectAll":"Tout sélectionner","selectOther":"Tout sélectionner sauf l’anxiété","clear":"Désélectionner","privateConsent":"J’accepte que la date, la confirmation que j’ai terminé le test et mon score chiffré au GAD-7 soient enregistrés.","password":"Créez un mot de passe pour ce résultat","length":"Au moins 10 caractères. Conservez-le pour vos autres appareils. Impossible de le réinitialiser par e-mail.","repeat":"Répétez le mot de passe","decrypt":"Mot de passe de ce résultat","unsupported":"Votre navigateur doit prendre en charge Web Crypto.","mismatch":"Vérifiez que le mot de passe est assez long et que les deux saisies sont identiques.","wrong":"Impossible d’ouvrir le résultat. Vérifiez le mot de passe.","history":"Le premier résultat enregistré pour chaque test détermine votre parcours. Si vous repassez un test, vos scores sont mis à jour. Vos résultats sont conservés pendant 365 jours.","privacy":"Les réponses et les notes restent dans le navigateur. Les statistiques enregistrent uniquement le début et la fin du test. Vous pouvez choisir d’enregistrer la date et le score chiffré du GAD-7 dans votre compte. Vous seul connaissez le mot de passe.","noNew":"Aucun nouveau résultat dans cet onglet. Revenez au test pour enregistrer le résultat.","need":"Enregistrez les cinq sections du profil pour commander.","saveOk":"Résultats et parcours enregistrés.","account":"Mon compte","settings":"Paramètres","portrait":"Mon compte","pdf":"Télécharger le PDF","myRoute":"Parcours","lang":"fr","close":"Fermer","derived":"Issu du Big Five","nextTest":"Prochain test","overlap":"Le Big Five inclut les 40 questions sur le tempérament. Terminez-le pour obtenir les deux résultats.","transferNote":"Les deux scores et la date seront transférés dans cet onglet. L’enregistrement en ligne reste facultatif.","testsTitle":"Mes tests","storage":"Autorisez le stockage des données du site.","credit":"Nous déduisons le montant des rapports personnels éligibles réglés en roubles avec cette adresse e-mail et non remboursés. Vous ne pouvez commander qu’un seul profil par adresse e-mail.","full":"Profil de personnalité complet","report":"Rapport","quick":"9 min","paidPair":"DISC à deux","team":"DISC en équipe","duo":"Big Five à deux","eqName":"Intelligence émotionnelle","eqCount":"Pour chaque thème, la barre indique le nombre de réponses « Souvent » ou « Toujours » sur quatre affirmations.","iqLabels":["Suites de figures","Raisonnement spatial","Raisonnement numérique","Raisonnement verbal"],"iqPoints":"Points d’entraînement","iqRight":"Bonnes réponses","iqSkip":"Sans réponse","iqInfo":"Le score de 40 à 160 dépend du nombre de bonnes réponses. Ce test n’a pas de normes par tranche d’âge et ne mesure pas le QI.","sep":" / ","home":"/fr/portrait/"};
'use strict';
// The account owns the five portrait scales. This module has no scores, PII,
// order payloads or network methods. It derives a route from actual completions.
function progressForJourney(tests,current,profile,paidKinds,read,write,orderData,historyRows,labels,preferred){
 const {lang='ru',p1,p2,p3,p4,quick}=labels||require('../../locales/portrait/journey/ru.json');
 const groups=[
  {peak:p1,ids:[1,2,3,4,5],icon:'mountain',color:'light-dark(#2755bc,#8abbff)'},
  {peak:p2,ids:[6,7],icon:'mountain',color:'light-dark(#087760,#69d4bc)'},
  {peak:p3,ids:[8,9,10],icon:'mountain',color:'light-dark(#7747b4,#c1a8ff)'},
  {peak:p4,ids:[11],icon:'heart',color:'light-dark(#14744e,#77dfb0)'}
 ];
 const rank=k=>groups.findIndex(g=>g.ids.includes(k));
 const known=new Map();
 const now=Date.now();
 function mark(k,stamp){
  if(k>0&&Number.isSafeInteger(stamp)&&stamp>1609459200000&&stamp<now+600000)
   known.set(k,Math.min(known.get(k)??Infinity,stamp));
 }
 const synced=Array.isArray(historyRows);
 if(synced){
  for(const x of historyRows)mark(tests.findIndex(t=>t?.kind===x.kind),x.at);
 }
 if(profile&& !synced){
  for(const [kind,x] of Object.entries(profile))mark(tests.findIndex(t=>t?.kind===kind),x.at);
 }else if(!profile){
  const d=read('disc.last'),b=read('disc.bfLast');
  if(Array.isArray(d?.m)&&d.m.length===24&&Array.isArray(d.l)&&d.l.length===24)mark(1,Date.parse(d.t));
  if(b&&(/^[1-5]{100}$/.test(b.a)||b.s&&typeof b.s==='object'))mark(2,Number(b.d));
  const tp=read('disc.temperament.v1')||read('disc.temperament.v1',true);
  if(tp?.done&&/^[0-5]{100}$/.test(tp.a))mark(3,tp.portraitAt||tp.completed||now);
  const key=read('disc.career.interests.v2')?'disc.career.interests.v2':'disc.career.interests.v1';
  const c=read(key);
  if(Array.isArray(c)&&c.length===30&&c.every(n=>Number.isInteger(n)&&n>=0&&n<=4))
   mark(4,read(key+'.completed'));
  const at=read('disc.portrait.at',true);
  if(at?.kind==='at')mark(5,at.at);
 }
 // Signed-in cabinet counts only explicitly imported attempts.
 if(!profile||!synced){
 for(const [id,t] of tests.entries()){
  if(id<6)continue;
  const x=read('selfmio.pending.'+t.kind,true);
  if(x?.kind===t.kind)mark(id,x.at);
 }
 const iq=read('disc.iq.iq-'+lang+'-pilot-0.1',true);
 const types=read('disc.types.v1.'+lang,true);
 const soc=read('disc.socionics.v1'+(lang==='ru'?'':'.'+lang),true);
 const en=read('selfmio.enn.1.'+lang,true);
 if(iq?.mode==='result')mark(6,now);
 if(types?.answers?.length===20)mark(8,types.time);
 if(soc?.step===8&&!soc.clarifying&&soc.answers?.length===32)mark(9,now);
 if(en?.done&&en.a?.length===45)mark(10,now);
 }
 // Session order is a fallback for older unsaved attempts only.
 const previous=Array.isArray(orderData)?orderData.filter((n,i,a)=>Number.isInteger(n)&&n>=1&&n<=10&&n!==5&&a.indexOf(n)===i):[];
 if(!synced&&previous.includes(7))mark(7,now);
 const priorAttempt=known.has(current);
 if(current)mark(current,now);
 const ids=[...known.keys()].sort((a,b)=>known.get(a)-known.get(b)||a-b);
 const path=synced?[]:previous.filter(k=>known.has(k));
 function add(k){
  if(!path.includes(k))path.push(k);
  if(k===2&&!path.includes(3))path.push(3);
 }
 // Keep a reopened earlier result in its original position, including on a new tab.
 const already=synced?historyRows.some(x=>x.kind===tests[current]?.kind):
  priorAttempt&&ids.some(k=>known.get(k)>known.get(current));
 for(const k of ids)if(k!==current||already)add(k);
 const before=path.at(-1)||0,oldCount=path.length;
 if(current)add(current);
 const arrivals=path.slice(oldCount);
 // Do not copy account progress or sensitive activity into guest storage.
 if(!synced&&current&&current!==11&&current!==5)write(path.filter(k=>k!==5&&k!==11));
 const state={done:path,arrivals,pos:path.at(-1)||0};
 const focus=current||state.pos||1;
 const done=k=>path.includes(k);
 const count=g=>groups[g].ids.filter(done).length;
 const achieved=g=>count(g)===groups[g].ids.length;
 const asDone=k=>k===3&&done(2)&&path.indexOf(2)<path.indexOf(3);
 const paid=k=>done(k)&&paidKinds.includes(tests[k]?.source);
 const time=k=>k===2&&done(3)&&!done(2)?quick:tests[k].dur;
 const preferredId=preferred?tests.findIndex(t=>t?.kind===preferred):-1;
 const orderedTests=g=>path.filter(k=>rank(k)===g).concat(groups[g].ids.filter(k=>!done(k))
   .sort((a,b)=>Number(b===preferredId)-Number(a===preferredId)));
 const routeTests=()=>groups.flatMap((_,i)=>orderedTests(i));
 const stepInGroup=k=>orderedTests(rank(k)).indexOf(k)+1;
 const slot=k=>groups[rank(k)].ids[stepInGroup(k)-1];
 const upcoming=()=>preferredId>0&&!done(preferredId)?preferredId:[...orderedTests(rank(focus)),...routeTests()].find(k=>k!==11&&!done(k))||0;
 return {tests,groups,rank,state,focus,done,paid,count,achieved,asDone,time,orderedTests,slot,routeTests,stepInGroup,upcoming,
  walk:arrivals.length?{from:before,goals:arrivals}:null};
}
if(typeof module!=='undefined')module.exports=progressForJourney;

// Static illustration. All IDs, routes and gradients are scoped to one map.
function journeyArt(rank,groups){
const routeIcon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const icons={
  checklist:'<path d="m3 6 1.6 1.6L8 4m3 2h10M3 12l1.6 1.6L8 10m3 2h10M3 18l1.6 1.6L8 16m3 2h10"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  job:'<rect x="2.5" y="7" width="19" height="13.5" rx="2.4"/><path d="M8 7V5a1.8 1.8 0 0 1 2-1.8h4A1.8 1.8 0 0 1 16 5v2M3 12.5c5 2 13 2 18 0M12 13v3"/>',
  heart:'<path d="M12 20 4.2 12.4C-1 6.7 6.4.8 11 5.4l1 1.1 1-1.1c4.6-4.6 12 1.3 6.8 7Z"/>',
  disc:'<path d="M5 19v-8m5 8V4m5 15v-5m5 5V7" stroke-width="2.6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="2.4"/>',
  history:'<path d="M3 11a9 9 0 1 1 2.4 7M3 4v7h6M12 7v5l3 2"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h6"/>',
  folder:'<path d="M2 7V5a1 1 0 0 1 1-1h6l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zm0 3h20"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  settings:'<circle cx="12" cy="12" r="3.2"/><path d="M9.6 4.5 10 2h4l.4 2.5 2.9 1.7 2.4-.9 2 3.4-2 1.7v3.2l2 1.7-2 3.4-2.4-.9-2.9 1.7L14 22h-4l-.4-2.5-2.9-1.7-2.4.9-2-3.4 2-1.7v-3.2l-2-1.7 2-3.4 2.4.9Z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>',
  lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>',
  flag:'<path d="M5 22V4c6-5 9 4 16 0v11c-8 3-10-5-16 0"/>'
};
const flight=(x,y,s=1,c='#133f41')=>`<path transform="translate(${x} ${y}) rotate(-8) scale(${s})" fill="none" stroke="${c}" stroke-linecap="round" stroke-width="1.8" d="M-11 -4Q-4 -5 0 1Q3 -6 11 -7"/>`;
function forest(x,n,step,y,slope,size,color){
 return '<g fill="'+color+'">'+Array.from({length:n},(_,i)=>{
   const h=size*(.35+.65*Math.pow(Math.sin(i*17.213+4.4),2)),py=y+slope*i;
   return `<path transform="translate(${x+i*step} ${py}) scale(${h/40})" d="M0-40 -5-22 -2-23 -7-14 -4-15 -9-4 -1-6 -1 3 1 3 1-6 9-4 4-15 7-14 2-23 5-22Z"/>`
 }).join('')+'</g>';
}
function hiker(){
 return `<g class="walker" pointer-events="none">
 <ellipse cx="0" cy="0" rx="14" ry="4" fill="#132c58" opacity=".35"/>
 <g class="stride" stroke-linecap="round" stroke-linejoin="round">
 <g class="back-leg"><path d="M1-19 -5-10 -9-4" stroke="#162a4e" stroke-width="6" fill="none"/><path d="M-9-5 -12-1 -5-1" stroke="#101d32" stroke-width="4" fill="none"/></g>
 <g class="front-leg"><path d="M1-18 7-13 7-3" stroke="#1e375c" stroke-width="6.3" fill="none"/><path d="M6-4 7-1 13-1" stroke="#111e36" stroke-width="4" fill="none"/></g>
 <g class="torso">
 <path d="M0-36 -5-21 7-17 10-31Z" stroke="#632d29" stroke-width="2"/>
 <path d="M-5-33 Q3-40 9-33L9-17Q3-14-6-18Z" fill="#ff6732" stroke="#923326" stroke-width="1.3"/>
 <path d="M-4-31 Q-2-34 4-33L2-18 -6-19Z" fill="#dc3f22"/>
 <rect x="-14" y="-35" width="13" height="19" rx="4" transform="rotate(10 -8 -25)" fill="#ffb331" stroke="#273459" stroke-width="1.6"/>
 <rect x="-14" y="-37" width="15" height="6" rx="2.5" transform="rotate(10 -8 -25)" fill="#384669" stroke="#16264c" stroke-width="1.2"/>
 <path d="M-12-24 -5-23 -6-19 -13-20Z" fill="#ee742f"/><path d="M-7-31 -8-27" stroke="#694128" stroke-width="2"/>
 <path d="M-1-42Q0-48 8-46Q13-45 12-40L14-38 12-37Q12-33 9-33L3-34Z" fill="#ffcf97" stroke="#542f2a" stroke-width="1.1"/>
 <path d="M-2-42Q-3-35 5-35L6-41Z" fill="#362640"/><circle cx="10.1" cy="-40" r=".95" fill="#2b2442"/>
 <path d="M-2-42Q-1-51 8-49 14-48 13-42Z" fill="#fb5c32" stroke="#9e312b" stroke-width="1.2"/>
 <path d="M-2-42 14-42" stroke="#ac3526" stroke-width="3.3"/><circle cx="5" cy="-50" r="2.8" fill="#ff792f"/>
 <path d="M-2-34 9-33" stroke="#f9bd40" stroke-width="3"/>
 <g class="pole"><path d="M18-32 14-1" stroke="#152641" stroke-width="1.9"/><path d="M17-32 17-27" stroke="#192745" stroke-width="3.5"/>
 <path d="M4-30 9-23 16-27" fill="none" stroke="#9a392a" stroke-width="7"/><path d="M4-30 9-23 16-27" fill="none" stroke="#ff7336" stroke-width="5"/><circle cx="17" cy="-28" r="3" fill="#192c50"/></g>
 </g></g></g>`
}
Object.assign(icons,{
 duo:'<g stroke-width="1.7"><path d="M9 10H6l-3.5 2.7V5.3A2.3 2.3 0 0 1 4.8 3H14a2 2 0 0 1 2 2v1"/><path d="M12 8h7.5a2 2 0 0 1 2 2v9l-3.8-3H12a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z" fill="currentColor" fill-opacity=".12"/><path d="M14 12h.2m3 0h.2" stroke-width="2.2"/></g>',
 team:'<circle cx="12" cy="8" r="3.1"/><path d="M6.5 20v-1.6a5.5 4.2 0 0 1 11 0V20M4.6 6a2.8 2.8 0 0 0 0 5.5m14.8-5.5a2.8 2.8 0 0 1 0 5.5M4 14.5Q1.5 15 1.5 18v1m18.5-4.5q2.5.5 2.5 3.5v1"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="5" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m7.7 10.6 7.6-4.2m-7.6 7 7.6 4.2"/>',
 mail:'<rect x="2" y="4.5" width="20" height="15" rx="2.5"/><path d="m3 6 9 7 9-7"/>',
 arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>',
 mountain:'<path d="m2 19 7-15 5 10 3-6 5 11H2Zm4-8 3 2 3-2"/>',prize:'<path d="M7 3h10v7a5 5 0 0 1-10 0Zm0 2H3v2q0 5 4 5m10-7h4v2q0 5-4 5m-5 3v5m-5 1h10"/>',
 moon:'<path d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 eye:'<path d="M2 12Q12-3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',plus:'<path d="M12 5V19M5 12H19"/>',
 stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',star:'<path d="m12 2 3.2 6.5 7.2 1-5.2 5 1.2 7.2-6.4-3.4-6.4 3.4 1.2-7.2-5.2-5 7.2-1Z" fill="currentColor" stroke-width="1"/>'
});
const emblems=[
 icons.flag,
 '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
 '<path d="m1 19 8-14 5 9 3-5 6 10ZM6 10l3 2 3-2"/>',
 '<path fill="currentColor" d="M14 2 4 14h7l-1 8 10-13h-7Z"/>',
 '<circle cx="12" cy="12" r="9.5"/><path d="m17 7-3 7-7 3 3-7Z" fill="currentColor"/>',
 icons.prize
];
function medalArt(i,won){
 const colors=['#c15512','#166792','#2957b6','#087860','#7149a7','#a45a0a'];
 const edge=won?'#ad6216':'light-dark(#96a5b8,#687891)',disc=won?colors[i]:'light-dark(#e2e8f1,#364255)';
 const border=won?'#ffd36a':'light-dark(#c6d1df,#56677d)',rim=won?'#fff4b1':'light-dark(#f6f9fd,#7d899d)';
 const ink=won?'#fff7d4':'light-dark(#617189,#acbdd0)',tail=won?['#c64c2e','#168a99','#2c57b9','#168877','#8e5bbe','#c54c29'][i]:'light-dark(#abbacb,#51627a)';
 return '<svg class="insignia '+(won?'won':'')+'" viewBox="0 0 48 53" aria-hidden="true">'+
 '<path fill="'+tail+'" d="M14 29 6 51l9-4 5 5 4-18 4 18 5-5 9 4-8-22Z"/>'+
 '<path fill="'+rim+'" opacity=".65" d="M15 34 10 47l2-1 5-12Zm18 0 5 13-2-1-5-12Z"/>'+
 '<circle cx="24" cy="23" r="19.6" fill="'+edge+'"/><circle cx="24" cy="21.4" r="19.25" fill="'+border+'" stroke="'+edge+'" stroke-width=".8"/>'+
 '<path d="M6 22a18 18 0 0 1 36 0" fill="none" stroke="'+rim+'" stroke-width="2.1"/>'+
 '<circle cx="24" cy="21.4" r="15.3" fill="'+disc+'" stroke="'+rim+'" stroke-width="1.25"/>'+
 '<path d="M10 20Q15 4 31 9L14 29Q11 26 10 20" fill="'+rim+'" opacity=".14"/>'+
 '<g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="color:'+ink+'" transform="translate(13.2 10.4) scale(.9)">'+emblems[i]+'</g>'+
 (won?'<path d="m38 0 1.6 5.3L45 7l-5.4 1.4L38 14l-1.6-5.6L31 7l5.4-1.7Z" fill="#ffdb65" stroke="#ba7918" stroke-width=".5"/>':
 '<circle cx="38" cy="36" r="8.2" fill="var(--paper)" stroke="'+border+'" stroke-width="1.1"/><path d="M35.5 35v-1.8a2.5 2.5 0 0 1 5 0V35" stroke="var(--sub)" stroke-width="1.6" fill="none"/><rect x="34" y="34.5" width="8" height="6.1" rx="1.4" fill="var(--sub)"/>')+'</svg>';
}
const stops=[[42,257],[107,227],[194,199],[144,151],[241,132],[308,72],[472,178],[561,92],[718,209],[801,151],[869,65],[1096,126]];
const curves=[
 'C61 239 87 221 107 227','C145 241 219 231 194 199','C179 181 98 180 144 151',
 'C182 128 226 165 241 132','C251 109 268 83 308 72',
 'C347 80 350 140 388 178 Q420 202 450 177 Q462 171 472 178',
 'C531 210 555 175 509 151 C473 133 520 112 561 92',
 'C611 96 601 159 643 184 Q669 195 695 183 C753 166 738 198 718 209',
 'C685 231 798 247 809 206 C814 185 748 179 801 151',
 'C823 139 875 162 849 120 C834 98 852 72 869 65',
 'C922 67 913 178 987 198 Q1009 214 1039 202 C1108 187 1016 138 1096 126'
];
const camps=[stops[0],[388,178],[643,184],[987,198]];
const bridges=['','C347 80 350 140 388 178','C611 96 601 159 643 184','C922 67 913 178 987 198'];
const whole='M'+stops[0]+' '+curves.join(' ');
function routePart(i){
 const g=rank(i+1),first=groups[g].ids[0]===i+1;
 return first?'M'+camps[g]+' '+curves[i].slice(bridges[g].length):'M'+stops[i]+' '+curves[i];
}
function range(y,size,tint,step,seed){
 let pts='M-10 300';
 for(let i=0;i<1300/step;i++){
  const h=y+Math.sin(i*3.1+seed)*size*.3+Math.sin(i*1.65+seed)*size*.5+Math.cos(i*.38+seed)*size*.42;
  pts+=' L'+(i*step-10)+' '+h.toFixed(1);
 }
 return '<path fill="'+tint+'" d="'+pts+' V300Z"/>';
}
function boom(x,y,w,bow){
 let a='<g transform="translate('+x+' '+y+')" stroke-linecap="round">';
 const d='M0 0 Q'+w/2+' '+bow+' '+w+' 0';
 a+='<path d="'+d+'" stroke="#332d35" stroke-width="9" fill="none"/><path d="'+d+'" stroke="#d89147" stroke-width="6" stroke-dasharray="4.3 1" fill="none"/>';
 for(let i=0;i<=6;i++){
  const px=i*w/6,h=bow*2*i/6*(1-i/6);
  a+='<path d="M'+px+' '+(h+2)+' v-19" stroke="#543e2e" stroke-width="'+(i%6===0?3:1.6)+'"/>';
 }
 return a+'<path transform="translate(0 -14)" d="'+d+'" fill="none" stroke="#492d26" stroke-width="2.2"/></g>'
}
function flag(x,y,c){
 return '<g transform="translate('+x+' '+y+')"><path d="M0 0V-39" stroke="#233d5f" stroke-width="2.6"/><path d="M0-38C12-46 27-25 43-34L34-21L43-16C24-10 14-29 0-19Z" fill="'+c+'"/><path d="M0-38C12-46 27-25 43-34 Q28-23 13-34Z" fill="#fff" opacity=".34"/><circle cy="-40" r="2.5" fill="#f3b348" stroke="#47526c" stroke-width="1"/></g>';
}
function hut(x,y,size){
 return '<g transform="translate('+x+' '+y+') scale('+size+')"><path d="M0 14 14 2 28 14V27H0Z" fill="#ffe1a0"/><path d="M28 14H47V27H28Z" fill="#b16539"/><path d="M5 8V0H10V9" fill="#7e4c40"/><path fill="#f15d33" d="M-4 15 13-1H36L50 15H27L14 3 2 15Z"/><path d="M14 1 36 1" stroke="#ff9764" stroke-width="2"/><path d="M8 16h8v11H8ZM20 16h5v5h-5Z" fill="#17345b"/><path d="M33 16h4v6h-4Zm7 0h4v6h-4Z" fill="#ffdf88"/></g>'
}
function mass(x,y,w,h,coat,rock,light,snow,odd){
 const top=odd?'M-170 220 -148 180 -129 148 -122 129 -96 104 -76 86 -61 63 -39 56 -17 23 -6 15 1 2 19 1 55 42 73 49 90 84 128 127 138 149 181 220Z':
 'M-181 220 -153 169 -112 134 -93 99 -66 83 -44 51 -33 32 -9 14 2 0 19 0 52 34 71 44 82 66 101 78 146 165 181 220Z';
 const cap=odd?'M-76 86 -61 63 -39 56 -17 23 -6 15 1 2 19 1 55 42 73 49 90 84 65 64 48 69 37 43 23 37 6 48 14 24 -6 37 -23 67 -24 46 -49 76 -46 66Z':
 'M-66 83 -44 51 -33 32 -9 14 2 0 19 0 52 34 71 44 82 66 101 78 72 64 55 46 52 57 34 34 41 56 13 29 -6 52 -7 33 -21 38 -36 66 -32 51Z';
 return '<g transform="translate('+x+' '+y+') scale('+w/360+' '+h/220+')">'+
 '<path d="'+top+'" fill="url(#'+coat+')"/><path fill="'+rock+'" opacity=".65" d="M19 1 38 31 26 39 76 129 57 120 86 166 71 163 123 220H177L111 114 87 78 74 59 64 48 55 42Z"/>'+
 '<path d="M1 3 -32 69 -70 109 -62 108 -110 165 -135 169 -67 86 -44 58Z M15 33 -4 96 -29 122 -18 98Z M-18 134 -75 184 -59 151Z" fill="'+light+'" opacity=".65"/>'+
 '<path fill="'+rock+'" opacity=".47" d="M2 42 10 54 -4 83 -32 118 -16 114 -66 150 -40 122Z M-88 132 -73 102 -70 116Z M25 85 61 131 53 130 63 158 39 131Z"/>'+
 (snow?'<path fill="#f8fcff" d="'+cap+'"/><path fill="#c4dcf6" d="M18 1 38 33 12 20 24 30 7 28 5 38 -5 30Z M-8 15 -30 47 -26 31Z"/>':'')+'</g>';
}
function landscape(){
 const output=['<defs>'];
 const gradients={sky:['#96cbf4','#c7e6fb','#fff4cf','#f8c992'],alps:['#7aa3e0','#386ab4','#1d447f'],jade:['#65b6c1','#2c8798','#124563'],lilac:['#a697df','#6165ad','#363977'],hill:['#8bcfbb','#378c85','#145274'],lake:['#66b8c2','#4986ae','#1c497d'],day:['#ffd376','#fff1ad']};
 for(const [k,v] of Object.entries(gradients))output.push('<linearGradient id="sp'+k+'" x1="0" x2="0" y1="0" y2="1">'+v.map((c,i)=>'<stop offset="'+i/(v.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>');
 output.push('<linearGradient id="spglow"><stop stop-color="#ffccb3" stop-opacity="0"/><stop offset="1" stop-color="#ffe2b7" stop-opacity=".68"/></linearGradient></defs>',
 '<path d="M0 -110H1200V300H0Z" fill="url(#spsky)"/><path d="M0 -110H1200V300H0Z" fill="url(#spglow)"/>',
 '<circle cx="960" cy="82" r="68" fill="#fff4cc" opacity=".35"/><circle cx="960" cy="82" r="57" fill="#ffe2a1" opacity=".7"/><circle cx="960" cy="82" r="45" fill="url(#spday)"/>');
 for(const [x,y,z] of [[-18,55,1],[153,39,.63],[356,70,.83],[517,32,.98],[658,61,.64],[760,21,.47],[992,72,.72],[1114,34,1.15]]){
  output.push('<g transform="translate('+x+' '+y+') scale('+z+')" opacity=".85"><path fill="#fff" d="M0 14 Q1 9 15 9 C15 -1 30-7 38-1 C43-20 78-14 77 5 Q87 0 95 8 Q112 7 119 14Z"/><path d="M20 21H69M80 21H91" stroke="white" stroke-width="2" stroke-linecap="round"/></g>')
 }
 output.push(flight(219,70,.73,'#476692'),flight(239,58,.55,'#476692'),flight(256,67,.4,'#476692'),flight(714,80,.72,'#71689a'),flight(738,68,.5,'#71689a'),flight(1037,46,.63,'#7c7188'),flight(1061,34,.5,'#7c7188'));
 output.push(range(131,44,'#a9bfdc',29,.32),range(145,47,'#8ba8d5',32,1.11),
 '<path fill="#d2e7fa" d="M2 144 59 93 66 87 128 140 83 114 89 129 64 98 55 118 52 108Z M371 125 441 69 516 137 472 110 469 117 452 94 444 110 437 92 416 110 407 105Z M613 147 675 92 707 123 686 112 678 119 673 106 657 122Z"/>',
 range(169,40,'#6a8cc0',38,.8),'<path d="M0 163H1200V290H0Z" fill="url(#splake)"/>');
 for(let i=0;i<80;i++){const x=i*139%1200,y=173+(i*29%82);output.push('<path d="M'+x+' '+y+'h'+(6+i*19%86)+'" stroke="#d4ffff" opacity=".45" stroke-width="1.6" stroke-linecap="round"/>')}
 output.push(mass(291,70,409,221,'spalps','#21498d','#93b9f1',true,false),
 mass(546,90,359,209,'spjade','#1b566c','#91dfd0',true,true),
 mass(854,64,363,230,'splilac','#443975','#cab8ed',true,false),
 mass(1081,124,337,178,'sphill','#1d5957','#b8e4ae',false,true));
 output.push('<path fill="#4a78b6" d="M0 176 77 155 139 161 187 215 264 245 335 273 382 278V300H0Z"/>',
 '<path fill="#3c70ae" d="M62 237 134 165 162 145 199 153 261 194 316 230 381 180 403 300H36Z"/>',
 '<path fill="#2b7394" d="M185 222 259 200 302 220 361 169 388 178 399 229 414 300H202Z"/>',
 '<path fill="#216179" d="M424 271 442 183 468 170 527 205 589 179 616 151 649 186 628 282 626 300H419Z"/>',
 '<path fill="#5963a6" d="M680 289 691 176 717 165 751 200 793 220 844 168 906 190 931 161 994 200 969 300H671Z"/>',
 '<path fill="#24736d" d="M1034 195 Q1097 148 1138 154 L1205 121V300H1041Z"/>');
 for(const [x,y,z,c] of [[0,157,6,'#355d9d'],[251,215,7,'#234377'],[450,175,5,'#1c5d6b'],[553,188,7,'#194966'],[691,174,5,'#384a88'],[924,170,6,'#343c72'],[1054,178,6,'#215763'],[1156,150,6,'#25695b']]){
  output.push(forest(x,z,7,y,.9,31,c));
 }
 output.push('<path fill="#1e5089" d="M0 207 38 230 98 225 145 234 183 252 239 224 335 266 395 286 424 300H0Z"/>');
 for(let i=0;i<8;i++)output.push('<path d="M87 '+(199+i*7)+' Q138 '+(174+i*7)+' 203 '+(195+i*7)+' T365 '+(183+i*9)+' M467 '+(206+i*8)+'Q522 '+(231+i*9)+' 612 '+(181+i*10)+' M713 '+(205+i*8)+'Q781 '+(194+i*11)+' 876 '+(171+i*7)+'" stroke="#d1efff" opacity=".16" fill="none" stroke-width="1.2"/>');
 output.push(boom(388,178,62,24),boom(643,184,52,10),boom(987,199,52,13),
 '<path d="M0 238 Q58 215 129 262 T274 262 Q334 214 421 266 T548 263 Q603 229 662 256 T776 269 L878 223 943 248 1004 260 1113 223 1200 172V300H0Z" fill="#1e4475"/>');
 for(const [x,y,n,sl] of [[-9,216,6,6],[213,278,15,-2.8],[332,248,14,2.7],[462,274,19,-1.7],[569,265,14,-.3],[820,255,12,-2.6],[886,237,17,1.2],[1060,242,22,-2.6]]){
  output.push(forest(x,n,7,y,sl,38,'#1b4271'))
 }
 output.push('<path d="M0 275 Q60 242 173 280T381 275Q429 295 509 265T692 282L786 279 845 245 918 268 975 266 1043 289 1129 252 1200 220V302H0Z" fill="#142e57"/>');
 for(const [x,y,n,sl] of [[0,272,4,-1],[94,282,16,1.5],[347,281,10,-1],[509,277,19,.3],[825,272,15,.8],[1092,282,23,-2.5]])output.push(forest(x,n,6,y,sl,32,'#142e57'));
 output.push(hut(10,228,.95),hut(582,233,.73),hut(1148,209,.85),
 flag(318,71,'#fb5832'),flag(572,92,'#ffb22b'),flag(881,65,'#ef5d97'),flag(1107,126,'#23bb93'),
 '<path d="'+whole+'" stroke="#173859" stroke-linecap="round" stroke-width="8" opacity=".45" fill="none"/>',
 '<path d="'+whole+'" stroke="#fff9ee" stroke-linecap="round" stroke-dasharray="3.6 7" stroke-width="3.7" fill="none"/>');
 output.push(curves.map((d,i)=>'<path d="'+routePart(i)+'" fill="none" stroke="#ffcf54" stroke-width="5" stroke-linecap="round" class="track" opacity="0"/>').join(''),
 '<path class="hand-off" stroke="#fff4cc" stroke-width="3.3" stroke-linecap="round" stroke-dasharray="3 7" opacity="0" fill="none"/>',
 camps.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" fill="#ffd561" stroke="white" stroke-width="2" r="4.3"/>').join(''),hiker(),'<g class="stars"></g>');
 return output.join('');
}

return {ico:routeIcon,medalArt,landscape,stops,camps,bridges};
}

// Position is a place on a peak. Test IDs stay stable, even if the user
// starts with a different test or visits another peak before finishing one.
function journeyWalk(root,model,art,btn,awardShelf){
const {tests,state,focus,groups,rank,done,paid,slot,routeTests,upcoming,asDone,time,achieved,stepInGroup,count}=model;
const {stops,camps,bridges,landscape,ico}=art;
const $=q=>root.querySelector(q);
let cam=null,request=0,animation=null;
let watch=null,resize=null,artCache='',staticX=0;
function pinFor(k){
 const s=slot(k),[x,y]=stops[s],next=!done(k)&&upcoming()===k;
 const label=tests[k].name;
 const marker=paid(k)?ico('star',14):done(k)?ico('check',15):next?ico('flag',13):'';
 const style=done(k)?'':'pending'+(next?' short-name':'');
 const tag=asDone(k)?tests[2].name+' + '+tests[3].name:label;
 const content='<span class="'+style+'">'+marker+'</span><b class="tag-name'+(y>218?' edge-low':'')+'">'+tag+'</b>';
 const status=paid(k)?J.bought:asDone(k)?J.derived:done(k)?J.openScore:next?J.nextTest:time(k);
 return btn('test:'+k,content,'pin'+(next?' next-pin':'')+(done(k)?' done':'')+(paid(k)?' paid':'')+(focus===k?' active':''),
  'data-slot="'+s+'" style="left:'+x/12+'%;top:'+y/2.92+'%" aria-label="'+label+', '+status+'" title="'+label+' · '+status+'"');
}
function peakNames(){
 return groups.map((g,i)=>btn('peaktests:'+i,g.peak+ico('right',13),'peak-name','style="top:'+((stops[g.ids.at(-1)][1]-63)/2.92)+'%" aria-label="'+J.testsTitle+' · '+g.peak+'"')).join('');
}
function mapMarkup(){
 if(!artCache)artCache=landscape();
 return '<div class="scene">'+awardShelf()+'<section aria-label="'+J.route+'"><div class="panorama"><div class="view"><svg aria-hidden="true" class="terrain" viewBox="0 0 1200 292" preserveAspectRatio="none">'+artCache+'</svg>'+
 peakNames()+routeTests().map(pinFor).join('')+
 '</div></div><div class="routetag"><span class="route-caption" id="sp-caption" aria-live="polite"></span><div class="caption-tools"></div></div>'+
 '</section></div>';
}
function halt(){
 cancelAnimationFrame(request);animation=null;
 drag=null;shown=-1;
 watch?.disconnect();resize?.disconnect();watch=null;resize=null;
}
const lim=(x,a,b)=>Math.max(a,Math.min(x,b));
function camera(x){
 const box=$('.view');if(!box)return;
 staticX=x;
 const w=box.clientWidth,h=box.clientHeight;
 if(!w||!h)return;
 const span=root.clientWidth>650?1200:Math.min(1200,w*292/h),left=lim(x-span/2,0,1200-span);
 if(cam&&cam.span===span&&cam.left===left&&cam.box===box&&cam.w===w)return;
 const labels=cam?.box===box&&cam.w===w?cam.labels:[...box.querySelectorAll('.peak-name')].map((el,i)=>({el,x:stops[groups[i].ids.at(-1)][0],width:el.getBoundingClientRect().width}));
 const sky=(box.parentElement.clientHeight-h)*292/h;
 cam={box,span,left,w,labels};
 $('.terrain').setAttribute('viewBox',left+' '+(-sky)+' '+span+' '+(292+sky));
 labels.forEach(({el,x,width},g)=>{
  const point=w*(x-left)/span;
  if(point<10||point>w-10||(span<1200&&shown!==-1&&shown!==g)){el.style.visibility='hidden';return}
  const start=lim(point-width/2,5,w-5-width);
  el.style.visibility='visible';
  el.style.left=start+'px';
  el.style.setProperty('--point',lim(point-start,9,width-9)+'px');
 });
 box.querySelectorAll('.pin').forEach((el,i)=>{
  const raw=(stops[i+1][0]-left)/span;
  el.style.left=100*raw+'%';el.hidden=raw<0.015||raw>.985;
 });
 positionTag();
}
function positionTag(){
 const pin=$('.pin.standing:not([hidden])');
 if(!pin)return;
 const tag=pin.lastElementChild;
 tag.style.translate='-50% 0';
 tag.style.visibility='';
 const box=tag.getBoundingClientRect(),view=$('.view').getBoundingClientRect();
 if(!box.width)return;
 const others=Array.from(root.querySelectorAll('.pin:not([hidden]):not(.standing) span'),el=>el.getBoundingClientRect());
 const candidates=[0,24,-24,42,-42,60,-60];
 for(const dy of [0,20,36]){
  if(box.bottom+dy>view.bottom-2)continue;
  for(const dx of candidates){
   const x=lim(box.left+dx,view.left+4,view.right-box.width-4);
   if(others.some(r=>r.right+4>x&&r.left-4<x+box.width&&r.bottom+3>box.top+dy&&r.top-3<box.bottom+dy))continue;
   tag.style.translate=(x-box.left-box.width/2)+'px '+dy+'px';
   return;
  }
 }
 tag.style.visibility='hidden';
}
function pose(x,y,facing,motion){
 const actor=$('.walker'),scale=y<90?1.02:1.13;
 if(!actor)return;
 actor.setAttribute('transform','translate('+x+' '+(y-3)+') scale('+(scale*facing)+' '+scale+')');
 actor.querySelector('.torso').setAttribute('transform','translate(0 '+(-Math.abs(motion)*1.6)+')');
 actor.querySelector('.front-leg').setAttribute('transform','rotate('+(motion*25)+' 1 -18)');
 actor.querySelector('.back-leg').setAttribute('transform','rotate('+(-motion*25)+' 1 -18)');
 actor.querySelector('.pole').setAttribute('transform','rotate('+(-motion*12)+' 4 -30)');
}
function standing(k){
 const s=k?slot(k):0;
 $('.view').querySelectorAll('.pin').forEach((el,i)=>el.classList.toggle('standing',i===s-1));
 if(k)positionTag();
}
function caption(mark,text){
 const el=$('#sp-caption');if(el)el.innerHTML=ico(mark,15)+text;
}
function drawTracks(){
 const nodes=[...root.querySelectorAll('.track')];
 const order=routeTests();
 $('.hand-off').setAttribute('opacity',0);
 nodes.forEach((p,i)=>{
  p.removeAttribute('stroke-dasharray');p.removeAttribute('stroke-dashoffset');
  p.setAttribute('opacity',done(order[i])?1:0);
 });
 return nodes;
}
function arrivalText(){
 const k=state.pos;
 if(!k)return J.start;
 const g=rank(k),label=tests[k].name;
 const summit=groups[g].peak;
 if(state.arrivals.length===2)return tests[2].name+' + '+tests[3].name+' · '+(achieved(g)?J.reached+' · '+summit:J.two);
 if(k===11)return label+' · '+summit+' · '+J.won;
 const progress=achieved(g)?J.reached+' · '+summit:summit+' · '+stepInGroup(k)+J.sep+groups[g].ids.length;
 return label+' · '+progress+(paid(k)?' · '+J.bought:'');
}
let shown=-1,drag=null,ignoreUntil=0;
const centers=[187,517,799,1070];
function panTo(g,animate=true){
 if(!groups[g]||!$('.view')||animation)return;
 const old=shown,from=staticX;
 shown=g;
 const current=rank(focus)===g;
 const viewing=!!state.pos&&focus!==state.pos&&focus!==state.arrivals[0];
 const preview=tests[focus].name+' · '+(done(focus)?J.result:time(focus));
 const label=groups[g].peak+' · '+(g===3&&!achieved(g)?J.optional:count(g)+J.sep+groups[g].ids.length);
 const mark=!state.pos?'flag':!current?groups[g].icon:viewing?'info':paid(state.pos)?'star':'check';
 caption(mark,current?(viewing?preview:arrivalText()):label);
 $('.routetag').classList.add('browse');
 const arrow=(i,name)=>btn('pan:'+i,ico('right',19),'pan-arrow','aria-label="'+name+(groups[i]?' · '+groups[i].peak:'')+'"'+(groups[i]?'':' disabled'));
 $('.caption-tools').innerHTML=arrow(g-1,J.prev)+arrow(g+1,J.next);
 cancelAnimationFrame(request);
 const start=performance.now(),to=centers[g];
 const ms=animate&&old>=0&&!matchMedia('(prefers-reduced-motion: reduce)').matches?300:0;
 cam=null;
 function frame(t){
  const u=ms?lim((t-start)/ms,0,1):1;
  camera(from+(to-from)*(1-(1-u)**3));
  if(u<1)request=requestAnimationFrame(frame);
 }
 frame(start);
}
root.addEventListener('pointerdown',e=>{
 if(root.clientWidth>650||!e.isPrimary||e.button!==0||shown<0||!e.target.closest('.panorama')||animation)return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY};
});
root.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId||drag.locked)return;
 const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y);
 if(dy>12&&dx<dy){drag=null;return}
 if(dx>12&&dx>dy){drag.locked=true;root.setPointerCapture?.(e.pointerId)}
});
root.addEventListener('pointercancel',()=>{drag=null});
root.addEventListener('pointerup',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 drag=null;
 if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)*1.25){
  ignoreUntil=performance.now()+280;
  panTo(lim(shown+(dx<0?1:-1),0,3));
 }
});
function idleMap(follow=true){
 if(!$('.view'))return;
 const k=state.pos;
 drawTracks();standing(k);pose(...stops[k?slot(k):0],1,0);
 panTo(rank((follow?focus:k)||1),false);
}
function celebrate(k){
 if(!$('.stars')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const [x,y]=stops[slot(k)],star=$('.stars');
 star.innerHTML=Array.from({length:11},(_,i)=>{
  const a=i/11*2*Math.PI,r=35+(i%3)*10;
  return '<path d="M0-6 1-1 6 0 1 1 0 6 -1 1 -6 0 -1-1Z" transform="translate('+x+' '+(y-20)+')"><animateTransform attributeName="transform" type="translate" from="'+x+' '+(y-20)+'" to="'+(x+Math.cos(a)*r)+' '+(y-20+Math.sin(a)*r)+'" begin="indefinite" dur="0.88s" fill="freeze"/><animate attributeName="opacity" values="0;1;1;0" begin="indefinite" dur="0.88s" fill="freeze"/></path>';
 }).join('');
 star.querySelectorAll('animate,animateTransform').forEach(a=>a.beginElement?.());
}
function approach(test){
 const s=slot(test),g=rank(test);
 return stepInGroup(test)===1?camps[g]:stops[s-1];
}
function startOfWalk(from,goals){
 return from?stops[slot(from)]:approach(goals[0]);
}
function transferPath(from,to){
 const g=rank(to),previous=stops[slot(from)],entry=approach(to);
 if(previous===entry)return '';
 if(g===rank(from)+1&&stepInGroup(to)===1&&slot(from)===groups[g-1].ids.at(-1)){
  return 'M'+previous+' '+bridges[g];
 }
 // A temporary path through the valley never marks a section complete.
 const [x,y]=previous,[u,v]=entry,span=u-x,sign=Math.sign(span)||1;
 const top=Math.max(y,v),low=Math.max(254,top+7),middle=(x+u)/2;
 const dx=Math.min(65,Math.abs(span)*.18);
 return 'M'+previous+' C'+(x+sign*dx)+' '+(y+12)+' '+(x+span*.14)+' '+low+' '+middle+' '+low+
  ' S'+(u-sign*dx)+' '+(v+6)+' '+entry;
}
function startWalk(from,goals){
 if(!$('.view'))return;
 watch?.disconnect();cancelAnimationFrame(request);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced){idleMap(false);return}
 const last=goals.at(-1),paths=drawTracks(),legs=[],link=$('.hand-off');
 const speed=.9;
 let total=0,previous=from;
 const addLeg=(b,p,connector='')=>{
  if(connector)p.setAttribute('d',connector);
  const len=p.getTotalLength();
  const ms=(connector?lim(len*3.1,460,1690):lim(len*10.2,1320,2240))/speed;
  const wait=(connector?0:b===last?550:280)/speed;
  legs.push({b,p,connector,len,ms,wait,begin:total});
  total+=ms+wait;
 };
 for(const b of goals){
  const connector=previous?transferPath(previous,b):'';
  if(connector)addLeg(b,link,connector);
  const track=paths[slot(b)-1];
  track.setAttribute('opacity',0);
  addLeg(b,track);
  previous=b;
 }
 const ratio=Math.min(1,5100/total);
 const actor={start:performance.now()+140,lastSegment:null};
 animation=actor;
 const origin=startOfWalk(from,goals);
 pose(...origin,1,0);standing(from);camera(origin[0]);
 $('.caption-tools').innerHTML=btn('skip',J.jump);
 const finish=()=>{
  animation=null;
  idleMap(false);
 };
 const tick=now=>{
  if(animation!==actor||!$('.view'))return;
  const t=Math.max(0,(now-actor.start)/ratio);
  const leg=legs.find(l=>t<l.begin+l.ms+l.wait);
  if(!leg){finish();return}
  const {b,p,connector,len,ms,begin}=leg;
  if(actor.lastSegment!==leg){
   if(actor.lastSegment&&!actor.lastSegment.connector)actor.lastSegment.p.removeAttribute('stroke-dasharray');
   actor.lastSegment=leg;standing(0);
   link.setAttribute('opacity',connector?'.74':'0');
   if(connector)link.setAttribute('d',connector);
   else p.setAttribute('opacity',1);
   const name=groups[rank(b)].peak;
   caption('flag',(connector?J.next+' · '+name:name+' → '+tests[b].name));
  }
  const u=lim((t-begin)/ms,0,1);
  const smooth=u*u*(3-2*u),frac=reduced?(u<.55?0:1):smooth;
  const dist=frac*len,point=p.getPointAtLength(dist);
  const dx=p.getPointAtLength(Math.min(len,dist+1.5)).x-p.getPointAtLength(Math.max(0,dist-1.5)).x;
  const face=Math.sign(dx)||1;
  const swing=u>=1||reduced?0:Math.sin(dist*Math.min(.24,ms*.033/len))*Math.min(1,Math.min(u,1-u)*7);
  if(!connector)p.setAttribute('stroke-dasharray',dist+' '+(len+2));
  pose(point.x,point.y,u===1?1:face,swing);camera(point.x);
  if(u===1&&!leg.landed&&!connector){
   leg.landed=true;standing(b);
   celebrate(b);
  }
  request=requestAnimationFrame(tick);
 };
 request=requestAnimationFrame(tick);
}
function connectScene(path=null){
 cam=null;
 if(window.ResizeObserver){
  resize=new ResizeObserver(()=>camera(staticX));resize.observe($('.view'));
 }
 if(!path){idleMap();return}
 const begin=()=>{
  if(!$('.view')||animation)return;
  startWalk(path.from,path.goals);
 };
 if(!window.IntersectionObserver||matchMedia('(prefers-reduced-motion: reduce)').matches){begin();return}
 drawTracks();path.goals.forEach(k=>root.querySelectorAll('.track')[slot(k)-1].setAttribute('opacity',0));
 const origin=startOfWalk(path.from,path.goals);
 pose(...origin,1,0);standing(path.from);camera(origin[0]);
 caption('flag',(path.from?J.nextStop+' · ':J.firstStop+' · ')+tests[path.goals[0]].name);$('.caption-tools').innerHTML=btn('skip',J.jump);
 watch=new IntersectionObserver(list=>{if(list.some(v=>v.isIntersecting)){watch?.disconnect();begin()}},{threshold:.1});
 watch.observe($('.view'));
}

return {mapMarkup,connectScene,panTo,halt,
 skip(){halt();idleMap()},
 ignoreTap(e){return e.detail&&performance.now()<ignoreUntil}
};
}

'use strict';
// This is a shared view of the existing tests. The test owns its result,
// checkout and email form. The account owns authentication and downloads.
function showJourney(host,config,tests,css){
 const {current=0,profile,paidKinds=[],sidebar,openSaved,historyRows,transfer}=config;
 const tabKey='selfmio.route.v2';
 function read(key,tab=false){
  try{return JSON.parse((tab?sessionStorage:localStorage).getItem(key))}catch{return null}
 }
 const write=ids=>{
  if(config.fromMail)return;
  try{sessionStorage.setItem(tabKey,JSON.stringify(ids))}catch{}
 };
 const m=progressForJourney(tests,current,profile,paidKinds,read,write,read(tabKey,true)||read('selfmio.route.ru.v1',true),historyRows,J,config.preferred);
 const {state,focus,groups,rank,done,paid,achieved,asDone,time,count,orderedTests,upcoming}=m;
 const art=journeyArt(rank,groups),{ico,medalArt}=art;
 function attach(node){
  const tree=node.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=css;
  const root=document.createElement('div');root.id='selfmio-peaks';root.dir=J.lang==='ar'?'rtl':'ltr';
  tree.append(style,root);
  return root;
 }
 const root=attach(host),$=s=>root.querySelector(s);
 const btn=(act,text,cls='link',extra='')=>'<button type="button" class="'+cls+'" data-a="'+act+'" '+extra+'>'+text+'</button>';
 const paired=done(1)&&(done(2)||done(7))||done(6)&&done(7)||done(8)&&done(10);
 const pairs=[[1,2],[1,7],[6,7],[8,10]];
 const pairName=([a,b])=>tests[a].name+' + '+tests[b].name;
 const awards=[
  [J.first,state.done.some(k=>k!==11),J.one],
  [J.joined,paired,J.pair+' '+pairs.map(pairName).join(' · ')],
  ...groups.slice(0,3).map((g,i)=>[g.peak,achieved(i),J.all]),
  [J.three,[0,1,2].every(achieved),J.summit]
 ];
 const won=awards.filter(row=>row[1]),next=upcoming();
 const links=pairs.map(([a,b],i)=>[a,b,pairName([a,b]),J['c'+(i+1)]]);
 const unlocked=links.filter(([a,b])=>done(a)&&done(b));
 const goal=links.find(([a,b])=>[a,b].includes(next)&&[a,b].some(done));
 function awardInfo(i){
  if(i==null){
   if(!next)return btn('ideas','<strong>'+J.complete+'</strong>'+ico('right',16),'award-cta');
   const title=goal&&!paired?J.nextPrize+' · '+J.joined:J.nextTest+' · '+tests[next].name;
   const why=goal?goal[3]:tests[next].why;
   return btn('test:'+next,ico('flag',17)+'<span><strong>'+title+'</strong><small>'+(goal&&!paired?tests[next].name+' · ':'')+time(next)+'. '+why+'</small></span>'+ico('right',16),'award-cta upcoming');
  }
  const [name,has,hint]=awards[i];
  return btn(has?'ideas':'tests','<span><strong>'+name+(has?' · '+J.won:'')+'</strong><small>'+hint+'</small></span>'+ico('right',16),'award-cta');
 }
 function awardShelf(){
  const heading=btn('ideas','<span class="award-title">'+J.awards+' <b>'+won.length+J.sep+'6</b>'+ico('right',14)+'</span>'+
   (won.length?'<span class="award-latest">'+ico('check',15)+won.at(-1)[0]+'</span>':''),'award-all');
  const medals=awards.map(([name,has],i)=>btn('medal:'+i,medalArt(i,has),'medal',
   'aria-controls="award-info" aria-pressed="false" aria-label="'+name+(has?' · '+J.won:' · '+J.how)+'"')).join('');
  return '<section class="awards">'+heading+'<div class="medals">'+medals+'</div><div class="award-info" id="award-info" aria-live="polite">'+awardInfo()+'</div></section>';
 }
 function steps(g,highlight=false){
  const group=groups[g];
  const progress=g===3&&!achieved(g)?J.optional:count(g)+J.sep+group.ids.length;
  const rows=orderedTests(g).map(k=>{
   const style=paid(k)?'paid':done(k)?'done':k===next?'suggested':'';
   const symbol=paid(k)?'star':done(k)?'check':k===next?'flag':'plus';
   const meta=k===current?J.result:paid(k)?J.report:asDone(k)?J.derived:done(k)?J.open:time(k);
   return btn('test:'+k,'<span class="number '+style+'">'+ico(symbol,14)+'</span><span class="step-label">'+tests[k].name+'</span><span class="meta">'+meta+'</span>'+ico('right',13),
    'step'+(k===focus&&done(k)?' sel':''),k===current?'aria-current="page"':'');
  }).join('');
  return '<section class="steps'+(highlight?' selected-peak':'')+'" style="--peak-color:'+group.color+'"><div class="steps-heading">'+ico(group.icon,18)+'<h3>'+group.peak+'</h3><small class="'+(achieved(g)?'finished':'')+'">'+progress+'</small></div>'+rows+'</section>';
 }
 const list=g=>'<div class="test-list side">'+groups.map((_,i)=>steps(i,g===i)).join('')+'</div>';
 function nav(){
  const tabs=[['route',J.route,ico('mountain',21)],['tests',J.tests,ico('checklist',21)],
   ['reports',J.reports,ico('folder',21)],['settings',J.settings,config.settingsAvatar||ico('settings',21)]];
  return '<nav part="journey-nav" aria-label="'+J.account+'">'+tabs.map(([key,title,icon])=>
   btn(key,icon+title,'tab','aria-current="'+(key==='route'?'page':'false')+'"')).join('')+'</nav>';
 }
 const walk=journeyWalk(root,m,art,btn,awardShelf);
 const disc=current===1;
 // A small illustration of the same route. Its SVG is independent of the animated map.
 function thumbnail(){
  const slot=m.slot(focus),[x,y]=art.stops[slot];
  const left=Math.max(0,Math.min(855,x-146));
  let i=0;
  const order=m.routeTests();
  const mini=art.landscape().replace('class="walker"','transform="translate('+x+' '+(y-3)+') scale(1.13)"')
   .replaceAll('id="sp','id="minisp').replaceAll('url(#sp','url(#minisp')
   .replace(/class="track" opacity="0"/g,()=>'opacity="'+(done(order[i++])?1:0)+'"');
  return '<svg class="route-mini" aria-hidden="true" viewBox="'+left+' 0 345 292" preserveAspectRatio="xMidYMid slice">'+mini+'</svg>';
 }
 const mini=disc?thumbnail()+'<span><strong>'+J.myRoute+'</strong>'+(next?'<small>'+J.nextTest+' · '+tests[next].name+'</small>':'')+'</span>'+ico('right',16):'';
 const bar=current&&!disc?'<div class="line"><a href="'+J.home+'">'+J.account+'</a><span>'+tests[current].name+' · '+J.result+'</span></div>':'';
 const route=current?'<details class="route-fold'+(disc?' disc-fold':'')+'"><summary>'+(disc?mini:J.route+(next?' · '+J.nextTest+' · '+tests[next].name:''))+'</summary>'+walk.mapMarkup()+'</details>':walk.mapMarkup();
 root.innerHTML=bar+nav()+route+'<dialog aria-labelledby="sheet-title"><header><h2 id="sheet-title"></h2>'+btn('close','×','close','aria-label="'+J.close+'"')+'</header><div class="sheet"></div></dialog>';
 if(current){
  const action=document.createElement('div');action.className='save-route';
  action.innerHTML=btn('save',J.save+' '+ico('right',15))+
   '<small>'+(current===11?J.savePrivate:
    current===5?J.transferNote:
    J.here)+'</small>';
  if(disc){
   action.classList.add('result-tools');
   if(config.pdf){
    const save=config.saved?'<a href="'+J.home+'">'+ico('check',16)+J.portrait+'</a>':btn('save',ico('folder',16)+J.save);
    action.innerHTML=save+btn('pdf',ico('file',16)+J.pdf);
   }
   $('.route-fold').before(action);
  }else $('.route-fold').after(action);
 }
 const dialog=$('dialog'),tabs=$('nav');
 let reportsActive=false;
 function setReports(active){
  reportsActive=active;
  $('.scene').hidden=active;
  activate(active?'reports':'route');
 }
 function activate(which){
  root.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-current',el.dataset.a===which?'page':'false'));
 }
 function sheet(title,html,which,g){
  $('#sheet-title').textContent=title;
  $('.sheet').innerHTML=html;
  activate(which);
  if(!dialog.open){
   if(matchMedia('(max-width:760px)').matches)dialog.append(tabs);
   dialog.showModal();
  }
  dialog.scrollTop=0;$('.sheet').scrollTop=0;
  if(g!=null)requestAnimationFrame(()=>{
   const sel=$('.selected-peak');if(sel&&sel.getBoundingClientRect().bottom>$('.sheet').getBoundingClientRect().bottom){
    $('.sheet').scrollTop=sel.offsetTop-6;
   }
  });
 }
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  ($('.route-fold')||$('.scene')).before(tabs);
  activate(reportsActive?'reports':'route');
 });
 function ideas(){
  const text=unlocked.length?unlocked.map(([, ,name,hint])=>'<section><h3>'+name+'</h3><p>'+hint+'</p></section>').join(''):
    '<section><h3>'+J.joined+'</h3><p>'+awards[1][2]+'</p>'+btn('tests',J.choose)+'</section>';
  return text+'<section><h3>'+J.awards+'</h3>'+awards.map(([name,has,hint],i)=>'<div class="badge">'+medalArt(i,has)+'<div><b>'+name+'</b><p>'+(has?J.won:hint)+'</p></div></div>').join('')+'</section>';
 }
 function scroll(el){
  if(el)window.scrollTo({top:Math.max(0,window.scrollY+el.getBoundingClientRect().top-86),behavior:'instant'});
 }
 function openTest(k,fromList){
  if(!tests[k])return;
  if(k===current){dialog.close();scroll(host.parentElement.querySelector('h1,h2')||host.parentElement);return}
  dialog.close();
  if(done(k)&&openSaved?.(k,tests[k].kind,fromList))return;
  if(current&&done(k)&&(k>=5||historyRows?.some(x=>x.kind===tests[k].kind)||asDone(k))){
   location.assign(J.home+'#result-'+tests[k].kind);return;
  }
  const hash=done(k)?(asDone(k)?'#saved':tests[k].last||''):k===2&&done(3)?'#temperament':'';
  location.assign(tests[k].href+hash);
 }
 function onClick(e){
  const el=e.target.closest('button[data-a]');if(!el)return;
  if(el.matches('.pin,.peak-name')&&walk.ignoreTap(e))return;
  const [act,value]=el.dataset.a.split(':'),k=Number(value);
  switch(act){
   case 'pdf':config.pdf?.(el);break;
   case 'save':{
    if(transfer?.()===false){$('.save-route small').textContent=J.storage;break}
    location.assign(J.home+'#save');break;
   }
   case 'close':dialog.close();break;
   case 'skip':walk.skip();break;
   case 'pan':walk.panTo(k);break;
   case 'medal':{
    const active=el.getAttribute('aria-pressed')!=='true';
    root.querySelectorAll('.medal').forEach(b=>b.setAttribute('aria-pressed',String(active&&b===el)));
    $('#award-info').innerHTML=awardInfo(active?k:null);
    break;
   }
   case 'test':openTest(k,!!el.closest('.test-list'));break;
   case 'settings':
    if(dialog.open)dialog.close();
    if(config.onSettings)config.onSettings();
    else location.assign(J.home+'#settings');
    break;
   case 'ideas':sheet(J.ideas,ideas(),'ideas');break;
   case 'tests':case 'peaktests':{
    const g=act==='peaktests'?k:null;
    sheet(J.testsTitle,list(g),'tests',g);
    break;
   }
   case 'reports':
    if(current){location.assign(J.home+'#reports');break}
    if(dialog.open)dialog.close();
    if(location.hash==='#reports')window.scrollTo({top:0,behavior:'instant'});
    else location.hash='reports';
    break;
   case 'route':
    if(dialog.open)dialog.close();
    if(reportsActive){location.hash='home';break}
    if(current)$('.route-fold').open=true;
    activate('route');scroll(host);walk.panTo(rank(focus));break;
  }
 }
 root.addEventListener('click',onClick);
 if(sidebar){
  const aside=attach(sidebar);
  aside.innerHTML=(disc?btn('route',mini,'route-tile','aria-expanded="false"'):'')+list();
  aside.addEventListener('click',onClick);
  if(disc){
   const fold=$('.route-fold'),tile=aside.querySelector('.route-tile');
   fold.addEventListener('toggle',()=>tile.setAttribute('aria-expanded',String(fold.open)));
   tile.onclick=e=>{
    if(!fold.open)return;
    e.stopPropagation();fold.open=false;
   };
  }
 }
 walk.connectScene(m.walk);
 return {dispose:walk.halt,setReports};
}

function installJourney(tests,css,endpoint){
 window.smTestPaths=Object.fromEntries(tests.slice(1).map(t=>[t.kind,t.href]));
 async function savedRoute(){
  try{
   if(localStorage.getItem('selfmio.resume')!=='1')return;
   // The session cookie belongs to the canonical API host, not a payment replica.
   const reply=await fetch(new URL(endpoint+'/portrait/me',location.href),{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionMode:'cookie',lang:J.lang,journey:1,progressOnly:true}),signal:AbortSignal.timeout(2400)});
   const r=await reply.json();
   if(r.ok&&Array.isArray(r.steps))return r.steps;
  }catch{}
 }
 function pending(k,v,at,attempt){
  const kind=tests[k].kind,key=k===5?'disc.portrait.at':'selfmio.pending.'+kind;
  return ()=>{
   if(!v)return true;
   try{
    let old;
    try{old=JSON.parse(sessionStorage.getItem(key))}catch{}
    const same=old?.kind===kind&&old.at&&old.attempt===attempt&&JSON.stringify(old.v)===JSON.stringify(v);
    sessionStorage.setItem(key,JSON.stringify({kind,v,at:at||(same?old.at:Date.now()),attempt}));
    return true;
   }catch{return false}
  };
 }
 let dispose=null,priceWatch=null;
 function mount(host,options){
  if(dispose){dispose();dispose=null}
  priceWatch?.disconnect();priceWatch=null;
  try{
   const journey=showJourney(host,options,tests,css);
   dispose=journey.dispose;
   host.dataset.ready='true';
   return journey.setReports;
  }catch(error){
   host.remove();
   options.sidebar?.remove();
   console.error('Selfmio map',error);
  }
 }
 window.smAccount=mount;
 window.smResult=(element,current,afterResult=false,v,at,attempt)=>{
  const options=typeof afterResult==='object'?afterResult:null;
  const disc=current===1?options:null;
  const fromMail=!!options?.fromMail;
  if(options)afterResult=false;
  if(!element?.isConnected||element.querySelector('.sm-trail'))return;
  const host=document.createElement('div');
  host.className='sm-trail ym-hide-content no-print';
  host.setAttribute('data-nosnippet','');
  // Keep the result and first practical step together, including on restored attempts.
  const before={1:'#extOffer',2:'#bfBuy',3:'#tp-callout',4:'#ct-offer',5:'#at-offer',7:'.fine'};
  const anchor=!afterResult&&before[current]&&element.querySelector(before[current]);
  if(anchor)anchor.before(host);else element.append(host);
  let sidebar;
  if(current===1){
   const crumb=document.createElement('div'),back=document.createElement('a');
   crumb.className='sm-crumb no-print ym-hide-content';
   back.href=J.home;back.textContent=J.portrait;
   const name=document.createElement('strong');
   name.textContent=tests[current].name;
   crumb.append(back,name,document.createTextNode(disc?.stamp?' · '+disc.stamp:''));
   element.prepend(crumb);
   sidebar=document.createElement('aside');
   sidebar.className='sm-aside ym-hide-content no-print';
   sidebar.setAttribute('aria-label',J.testsTitle);
   element.append(sidebar);
  }
  const transfer=pending(current,v,at,attempt);
  // Viewing a link must not replace another pending attempt. Save is still explicit.
  if(!fromMail&&current!==5&&current!==11)transfer();
  const connect=historyRows=>{
   const saved=disc&&historyRows?.some(row=>row.kind==='disc'&&row.at===disc.at);
   if(host.isConnected)mount(host,{current,sidebar,transfer,historyRows,saved,fromMail,pdf:disc?.pdf});
  };
  let signed=false;
  try{signed=localStorage.getItem('selfmio.resume')==='1'}catch{}
  if(signed)savedRoute().then(connect);else connect();
  if(!host.isConnected)return;
  // Jump directly to the live edition picker. It remains the only source of prices.
  if(current===1||current===2){
   const offer=element.querySelector(current===1?'#extOffer':'#bfBuy');
   const title=element.querySelector(current===1?'.sit-profile':'.bf-res .bf-profile');
   if(offer&&title&&!element.querySelector('.sm-pick')){
    const jump=document.createElement('button');
    jump.type='button';jump.className='sm-pick no-print';
    const price=offer.querySelector('.basic .rates bdi');
    const sync=()=>{
     const amount=price?.textContent.trim();
     jump.textContent=J.pickReport+' · '+tests[current].name+(amount?' '+J.from+' '+amount:'');
    };
    sync();
    if(price){
     priceWatch=new MutationObserver(sync);
     priceWatch.observe(price,{childList:true,subtree:true,characterData:true});
    }
    jump.onclick=()=>{
     const target=offer.querySelector('.dp-preview')||offer.querySelector('.sit-offer')||offer;
     window.scrollTo({top:Math.max(0,scrollY+target.getBoundingClientRect().top-92),behavior:'instant'});
    };
    title.after(jump);
   }
  }
 };
 if(window.smPending){
  const args=window.smPending;delete window.smPending;
  window.smResult(...args);
 }
}

installJourney([null,{"source":"disc","kind":"disc","name":"DISC","dur":"10 min","why":"Comment est-ce que je communique et prends mes décisions ?","last":"#last","href":"/fr/"},{"source":"bigfive","kind":"bf","name":"Big Five","dur":"15 min","why":"Quels traits de personnalité influencent mes habitudes ?","last":"#last","href":"/fr/big-five/"},{"source":"temperament","kind":"tp","name":"Tempérament","dur":"6 min","why":"Est-ce que je peux avoir deux tempéraments à la fois ?","last":"#result","href":"/fr/temperament/"},{"source":"career","kind":"career","name":"Orientation","dur":"5 min","why":"Quel métier pourrait me plaire ?","last":"#result","href":"/fr/career-test/"},{"source":"attachment","kind":"at","name":"Attachement","dur":"5 min","why":"Comment est-ce que je vis la proximité et la distance dans mon couple ?","href":"/fr/attachment/"},{"source":"iq","kind":"iq","name":"IQ","dur":"24 questions notées","why":"Pour quel type de questions ai-je eu le plus de bonnes réponses ?","href":"/fr/iq-pilot/"},{"source":"eq","kind":"eq","name":"EQ","dur":"7 min","why":"Comment est-ce que je réagis à mes émotions et à celles des autres ?","href":"/fr/emotional-intelligence/"},{"source":"types","kind":"types","name":"16 types de personnalité","dur":"4 min","why":"Comment est-ce que je prends mes décisions au quotidien ?","href":"/fr/personality-types/"},{"source":"socionics","kind":"socionics","name":"Socionique","dur":"6 min","why":"Quel type socionique me correspond le mieux ?","href":"/fr/socionics/"},{"source":"enneagram","kind":"enneagram","name":"Ennéagramme","dur":"45 affirmations","why":"Quelle motivation vous correspond le mieux ?","href":"/fr/enneagram/"},{"source":"anxiety","kind":"anxiety","name":"Test d’anxiété","dur":"7 questions + 1 sur le quotidien · 18+","why":"Quelle place l’anxiété prend-elle dans mon quotidien ?","href":"/fr/anxiety/"}],"#selfmio-peaks{\n --bg:light-dark(#f3f5fa,#14171c);--paper:light-dark(#fff,#1d222a);--ink:light-dark(#182548,#edf1f8);\n --sub:light-dark(#51627f,#aeb9ca);--edge:light-dark(#dce3f0,#323b47);--strong:light-dark(#c2cfe7,#45536a);\n --blue:light-dark(#234fc9,#99bcff);--wash:light-dark(#eaf2ff,#222f46);--cta:light-dark(#2453d2,#87adff);--on:light-dark(#fff,#102343);\n --mint:light-dark(#edf9f4,#1e3032);--green:light-dark(#14744e,#77dfb0);--checked:light-dark(#169664,#27c68d);\n --gold:light-dark(#f9be51,#ffc870);--amber:light-dark(#895208,#f3c26c);--cream:light-dark(#fff7df,#372f22);\n --r:13px;\n container:peaks / inline-size;font:14px/1.44 -apple-system,BlinkMacSystemFont,\"Segoe UI\",Arial,sans-serif;\n text-align:start;color:var(--ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;letter-spacing:0\n}\n#selfmio-peaks *{box-sizing:border-box}\n#selfmio-peaks :is(p,h1,h2,h3,h4,ul,li,blockquote){padding:0;margin:0;color:inherit;font:inherit}\n#selfmio-peaks :is(h1,h2,h3,h4){line-height:1.2;letter-spacing:-.4px;font-weight:720}\n#selfmio-peaks h1{font-size:23px}\n#selfmio-peaks h2{font-size:19px}\n#selfmio-peaks h3{font-size:16px}\n#selfmio-peaks h4{font-size:15px}\n#selfmio-peaks [hidden]{display:none!important}\n#selfmio-peaks button{font:inherit;text-align:inherit;padding:0;letter-spacing:inherit;background:transparent;color:inherit;border:0;max-width:100%;min-height:34px}\n#selfmio-peaks .scene{border-radius:var(--r);border:1px solid var(--edge);overflow:hidden;background:var(--paper)}\n#selfmio-peaks .panorama{--skyroom:38px;overflow:hidden;background:#96cbf4;padding-top:var(--skyroom)}\n#selfmio-peaks .view{position:relative;aspect-ratio:1200/292;isolation:isolate}\n#selfmio-peaks .terrain{position:absolute;bottom:0;display:block;width:100%;height:calc(100% + var(--skyroom));overflow:hidden}\n#selfmio-peaks .peak-name{display:block;position:absolute;white-space:nowrap;pointer-events:none;translate:0 calc(-100% - 6px);padding:5px 10px 6px;background:#fff;color:#182e51;box-shadow:0 2px 6px #16355827;border-radius:8px;font-size:13px;font-weight:690;letter-spacing:-.24px;line-height:1.13}\n#selfmio-peaks .peak-name:after{content:'';position:absolute;left:var(--point);top:calc(100% - 1px);translate:-50% 0;border-style:solid;border-color:white transparent transparent;border-width:6px 6px 0}\n@container peaks (max-width:855px){\n #selfmio-peaks .peak-name{font-size:12px;padding:5px 8px;letter-spacing:-.22px}\n #selfmio-peaks .panorama{--skyroom:35px}\n}\n@container peaks (min-width:591px) and (max-width:675px){\n #selfmio-peaks .peak-name{font-size:11px;padding:5px 6px}\n}\n#selfmio-peaks .pin{display:grid;place-items:center;width:40px;height:40px;position:absolute;translate:-50% -50%;border-radius:50%;touch-action:manipulation}\n#selfmio-peaks .pin span{display:grid;place-items:center;font-size:12px;line-height:1;min-width:24px;width:24px;height:24px;font-weight:720;border-radius:24px;background:#1a3763;color:#fff;border:2px solid #fff;box-shadow:0 2px 5px #17285363;transition:background .15s,scale .15s}\n#selfmio-peaks .pin.done span{background:#08775a;color:#fff}\n#selfmio-peaks .pin.paid span{background:#ffd163;color:#3d3014}\n#selfmio-peaks .pin.active span{box-shadow:0 0 0 4px #ffcf5aa1,0 1px 5px #1828454a}\n#selfmio-peaks .pin.standing span{transform:translateY(7px);height:18px;width:27px}\n#selfmio-peaks .pin.standing svg{height:13px}\n#selfmio-peaks .pin:hover span{scale:1.17}\n#selfmio-peaks .routetag{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#142e57;color:#f4f8ff;padding:3px 14px;min-height:37px;font-size:12px}\n#selfmio-peaks .routetag button{color:#ffdc91;min-height:30px;font-size:12px;flex:none}\n#selfmio-peaks .route-caption{display:flex;gap:6px;align-items:center}\n#selfmio-peaks .route-caption svg{flex:none;color:#ffd17a}\n#selfmio-peaks .side .steps{padding:14px 14px 6px;container:peaklist / inline-size}\n#selfmio-peaks .steps-heading{display:flex;align-items:center;gap:6px;margin-bottom:6px}\n#selfmio-peaks .steps-heading>svg{color:var(--peak-color);stroke-width:2;flex:none}\n#selfmio-peaks .steps-heading h3{font-size:15px;line-height:1.28;letter-spacing:-.3px}\n#selfmio-peaks .steps-heading small{margin-inline-start:auto;white-space:nowrap;font-size:12px;line-height:1.3;font-weight:600;color:var(--sub)}\n#selfmio-peaks .steps-heading small.finished{color:var(--green)}\n#selfmio-peaks .step{display:flex;gap:7px;align-items:center;width:100%;min-height:42px;font-size:13px;text-align:start;padding-block:6px}\n#selfmio-peaks .step-label{min-width:0;line-height:1.3;overflow-wrap:normal}\n#selfmio-peaks .step .meta{flex:none;text-align:end;line-height:1.28}\n#selfmio-peaks .step>svg{flex:none;color:var(--sub)}\n#selfmio-peaks .step.sel>svg,#selfmio-peaks .step:hover>svg{color:var(--blue)}\n#selfmio-peaks .step .suggested{background:var(--wash);color:var(--blue)}\n#selfmio-peaks .step+.step,#selfmio-peaks .entry+.entry{border-top:1px solid var(--edge)}\n#selfmio-peaks .step.sel{color:var(--blue);font-weight:640}\n#selfmio-peaks .number{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:var(--bg);color:var(--sub);font-weight:620;font-size:11px;flex:none}\n#selfmio-peaks .number.done{background:var(--mint);color:var(--green)}\n#selfmio-peaks .number.paid{background:var(--cream);color:var(--amber)}\n#selfmio-peaks .caption-tools{display:flex;align-items:center;gap:10px;flex:none}\n#selfmio-peaks .caption-tools:empty{display:none}\n#selfmio-peaks .awards{display:grid;grid-template-columns:minmax(168px,auto) minmax(270px,35%) minmax(0,1fr);align-items:center;gap:clamp(12px,2.1cqw,26px);padding:10px 16px;background:var(--paper);border-bottom:1px solid var(--edge)}\n#selfmio-peaks .awards .award-all{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:5px;text-align:start}\n#selfmio-peaks .award-title,#selfmio-peaks .award-latest{display:flex;align-items:center;gap:6px;line-height:1.26}\n#selfmio-peaks .award-title{font-size:15px;letter-spacing:-.3px;font-weight:690}\n#selfmio-peaks .award-title svg{color:var(--sub)}\n#selfmio-peaks .award-title b{font-size:12px;letter-spacing:0;font-weight:650;background:var(--cream);color:var(--amber);padding:2px 6px;border-radius:6px;white-space:nowrap}\n#selfmio-peaks .award-latest{color:var(--green);font-size:12px;font-weight:620;gap:4px}\n#selfmio-peaks .award-latest svg{stroke-width:2.7}\n#selfmio-peaks .medals{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));align-items:center}\n#selfmio-peaks .medal{display:grid;place-items:center;min-height:51px;position:relative;isolation:isolate;border-radius:9px}\n#selfmio-peaks .insignia{display:block;width:45px;height:auto;max-width:100%;overflow:visible;flex:none;transition:transform .18s ease-out}\n#selfmio-peaks .insignia.won{filter:drop-shadow(0 2px 2px light-dark(#924d1325,#05091150))}\n#selfmio-peaks .medal[aria-pressed=true]:after{content:'';position:absolute;bottom:-4px;width:18px;height:3px;border-radius:2px;background:var(--blue)}\n#selfmio-peaks .medal:hover .insignia,#selfmio-peaks .medal:focus-visible .insignia{transform:translateY(-3px)}\n#selfmio-peaks .medal.fresh .insignia{animation:spMedal .78s cubic-bezier(.16,.76,.35,1) .14s both}\n@keyframes spMedal{0%{transform:scale(.75) rotate(-12deg)}48%{transform:translateY(-4px) scale(1.13) rotate(5deg)}100%{transform:none}}\n#selfmio-peaks .award-info{border-inline-start:1px solid var(--edge);padding-inline-start:clamp(12px,2cqw,25px)}\n#selfmio-peaks .award-info .award-cta{width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;text-align:start;color:var(--blue)}\n#selfmio-peaks .award-cta strong{display:block;font-size:13px;font-weight:670;line-height:1.3}\n#selfmio-peaks .award-cta small{display:block;margin-top:3px;font-size:12px;color:var(--sub);line-height:1.36}\n#selfmio-peaks .award-all:hover .award-title,#selfmio-peaks .award-cta:hover small{color:var(--blue)}\n#selfmio-peaks .award-long{display:inline}\n#selfmio-peaks .award-short{display:none}\n@container peaks (max-width:825px){\n #selfmio-peaks .awards{grid-template-columns:156px minmax(246px,36%) 1fr;padding:9px 11px;gap:10px}\n #selfmio-peaks .award-title{font-size:14px;gap:4px}\n #selfmio-peaks .medal .insignia{width:40px}\n #selfmio-peaks .award-info{padding-inline-start:11px}\n #selfmio-peaks .award-long{display:none}\n #selfmio-peaks .award-short{display:inline}\n}\n@container peaks (max-width:667px){\n #selfmio-peaks .awards{grid-template-columns:minmax(0,1fr);padding:6px 10px 8px;gap:3px}\n #selfmio-peaks .awards .award-all{flex-direction:row;align-items:center;justify-content:space-between;width:100%;min-height:30px;flex-wrap:wrap;gap:3px 6px}\n #selfmio-peaks .award-latest{font-size:12px}\n #selfmio-peaks .medal{min-height:45px}\n #selfmio-peaks .medal .insignia{width:40px}\n #selfmio-peaks .medal[aria-pressed=true]:after{bottom:-2px;height:2px}\n #selfmio-peaks .award-info{border-inline-start:none;padding:3px 0 0}\n #selfmio-peaks .award-cta strong,#selfmio-peaks .award-cta small{font-size:12px}\n #selfmio-peaks .award-cta small{margin-top:1px}\n #selfmio-peaks .medals{margin:0 -4px}\n}\n@container peaks (max-width:355px){\n #selfmio-peaks .awards{padding:5px 7px 7px}\n #selfmio-peaks .award-title{font-size:13px}\n #selfmio-peaks .award-title b,#selfmio-peaks .award-latest{font-size:11px}\n #selfmio-peaks .award-title svg{display:none}\n #selfmio-peaks .medals{margin:0 -6px}\n}\n#selfmio-peaks .pin .pending{font-size:11px;width:max-content;min-width:24px;padding:0 6px}\n#selfmio-peaks .pin .pending:not(.short-name){width:17px;min-width:17px;height:17px;background:#1a3763}\n#selfmio-peaks .pin .pending:not(.short-name):after{content:'';width:5px;height:5px;border-radius:50%;background:#fff}\n#selfmio-peaks .pin.next-pin .pending{background:#234fc9;box-shadow:0 0 0 3px #ffffff50,0 2px 6px #17315180}\n#selfmio-peaks .pin.standing{z-index:2}\n#selfmio-peaks .pin .tag-name{display:none;pointer-events:none}\n#selfmio-peaks .pin.standing .tag-name{display:block;position:absolute;top:calc(50% + 19px);left:50%;translate:-50% 0;font-size:11px;line-height:1.25;color:#fff;background:#132d52f5;font-weight:640;border-radius:6px;max-width:165px;width:max-content;box-shadow:0 2px 5px #132d5240;padding:4px 8px}\n#selfmio-peaks .pin.standing .tag-name.edge-low{top:calc(50% + 15px)}\n#selfmio-peaks .view .pin:hover{z-index:3}\n#selfmio-peaks .hand-off{pointer-events:none}\n#selfmio-peaks .routetag .link:hover{color:#ffefc6}\n#selfmio-peaks .panorama,#selfmio-peaks .pin{touch-action:pan-y;user-select:none;-webkit-user-select:none}\n#selfmio-peaks .routetag{min-height:40px;padding:0 9px;gap:3px;font-size:11.5px;line-height:1.25}\n#selfmio-peaks .routetag .link{min-height:40px;gap:2px}\n#selfmio-peaks .routetag .link svg{display:block}\n#selfmio-peaks .routetag.browse{display:grid;grid-template-columns:42px minmax(0,1fr) 42px;min-height:44px;padding:0;gap:0}\n#selfmio-peaks .routetag.browse .route-caption{justify-content:center;text-align:center;gap:4px}\n#selfmio-peaks .browse .caption-tools{display:contents}\n#selfmio-peaks .routetag.browse .pan-arrow{width:100%;height:44px;display:grid;place-items:center;color:#fff}\n#selfmio-peaks .pan-arrow:disabled{opacity:.34}\n#selfmio-peaks .pan-arrow:first-child{grid-row:1;grid-column:1}\n#selfmio-peaks .pan-arrow:first-child svg{transform:rotate(180deg)}\n#selfmio-peaks .pan-arrow svg{display:block}\n#selfmio-peaks .pan-arrow:not(:disabled):hover{background:#ffffff1a}\n#selfmio-peaks .route-caption .link{min-height:40px;line-height:1.2}\n#selfmio-peaks .peak-name{display:inline-flex;align-items:center;gap:3px;pointer-events:auto;min-height:25px;line-height:1.13}\n#selfmio-peaks .peak-name:before{content:\"\";position:absolute;inset:-9px 0}\n#selfmio-peaks .peak-name:hover{color:#174cbe}\n#selfmio-peaks .test-list .steps.selected-peak{border-color:var(--peak-color)}\n#selfmio-peaks .test-list .steps.selected-peak h3{color:var(--peak-color)}\n:host{display:block;min-width:0;color-scheme:light dark;scroll-margin-top:90px}\n#selfmio-peaks{font-family:var(--font-body,-apple-system,BlinkMacSystemFont,\"Segoe UI\",Arial,sans-serif);font-size:14px}\n#selfmio-peaks button{cursor:pointer}\n#selfmio-peaks button:disabled{cursor:default}\n#selfmio-peaks button svg{flex:none}\n#selfmio-peaks .meta{font-size:12px;margin-inline-start:auto;font-weight:450;color:var(--sub)}\n#selfmio-peaks .line,#selfmio-peaks nav,#selfmio-peaks header{display:flex;justify-content:space-between;align-items:center;gap:8px}\n#selfmio-peaks a,#selfmio-peaks .link{color:var(--blue);font-weight:620;display:inline-flex;align-items:center;gap:5px;text-decoration:none}\n#selfmio-peaks .routetag .link{color:#ffdc91}\n#selfmio-peaks .line{font-size:13px;font-weight:550;margin-bottom:5px;color:var(--sub)}\n#selfmio-peaks .line a{min-height:32px}\n#selfmio-peaks nav{background:var(--paper);padding:0 12px;border-radius:var(--r);border:1px solid var(--edge);margin-bottom:10px;justify-content:space-around}\n#selfmio-peaks .tab{font-size:14px;min-height:46px;color:var(--sub);padding:6px;display:flex;align-items:center;justify-content:center;gap:6px;font-weight:580;position:relative}\n#selfmio-peaks .tab .user-avatar{width:24px;height:24px;border-radius:50%}\n#selfmio-peaks .tab[aria-current=page],#selfmio-peaks .tab:hover,#selfmio-peaks .step:hover{color:var(--blue);font-weight:680}\n#selfmio-peaks .tab[aria-current=page]:before{content:'';position:absolute;bottom:0;left:15%;right:15%;height:3px;border-radius:4px;background:var(--blue)}\n#selfmio-peaks .test-list{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}\n#selfmio-peaks .steps,#selfmio-peaks .sheet>section{border:1px solid var(--edge);background:var(--paper);border-radius:var(--r);padding:14px}\n#selfmio-peaks .step{font-size:14px;min-height:44px}\n#selfmio-peaks .step-label{letter-spacing:-.25px}\n#selfmio-peaks dialog{width:min(440px,100%);background:var(--bg);color:var(--ink);border:0;max-width:100%;border-radius:18px;padding:0;max-height:92dvh;overscroll-behavior:contain}\n#selfmio-peaks dialog::backdrop{background:rgb(8 20 40/.5)}\n#selfmio-peaks header{padding:4px 10px 4px 16px;position:sticky;z-index:2;top:0;background:var(--paper);border-bottom:1px solid var(--edge)}\n#selfmio-peaks .close{display:grid;place-items:center;min-height:44px;width:44px;font-size:26px}\n#selfmio-peaks .sheet{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:10px}\n#selfmio-peaks .sheet p{color:var(--sub);margin-top:5px}\n#selfmio-peaks .sheet .steps{padding:10px 12px 3px}\n#selfmio-peaks .badge{display:flex;gap:10px;align-items:center;margin-top:12px}\n#selfmio-peaks .badge p{font-size:13px;margin:0}\n#selfmio-peaks .badge svg{flex:none}\n@container peaks (min-width:651px){\n #selfmio-peaks .routetag.browse{display:flex;justify-content:center;font-size:13px;min-height:36px}\n #selfmio-peaks .routetag.browse .pan-arrow{display:none}\n}\n@container peaks (max-width:650px){\n #selfmio-peaks .view{aspect-ratio:auto;height:clamp(163px,48cqw,208px)}\n #selfmio-peaks .panorama{--skyroom:34px}\n #selfmio-peaks .medal .insignia{width:37px}\n #selfmio-peaks .award-title{font-size:14px}\n #selfmio-peaks .routetag{font-size:12px}\n #selfmio-peaks .award-info{padding-top:2px}\n #selfmio-peaks .tab{font-size:12px}\n}\n@media(max-width:760px){\n #selfmio-peaks nav{position:var(--sm-nav-position,fixed);inset:auto 0 0;z-index:88;border-width:1px 0 0;display:grid;grid-template-columns:repeat(4,minmax(max-content,1fr));gap:0;border-radius:0;margin:0;padding:0 3px env(safe-area-inset-bottom);box-shadow:0 -4px 16px #13233e0a}\n #selfmio-peaks .tab{display:flex;flex-direction:column;gap:2px;min-height:59px;font-size:12px;line-height:1.2;padding:6px 0 5px}\n #selfmio-peaks .tab[aria-current=page]:before{top:-1px;bottom:auto}\n #selfmio-peaks dialog{height:100dvh;max-height:100dvh;width:100%;margin:0;border-radius:0;padding-bottom:env(safe-area-inset-bottom)}\n #selfmio-peaks .sheet .steps-heading{margin-bottom:2px}\n #selfmio-peaks .sheet .steps{padding:8px 10px 3px}\n #selfmio-peaks .test-list{gap:8px}\n}\n@media(max-width:362px){\n #selfmio-peaks .tab{font-size:11px}\n #selfmio-peaks .step{font-size:13px;gap:5px}\n #selfmio-peaks .routetag{font-size:11px}\n #selfmio-peaks .line{font-size:12px}\n}\n@media(prefers-reduced-motion:reduce){#selfmio-peaks *{transition:none!important}}\n@media print{:host{display:none!important}}\n#selfmio-peaks dialog[open]{display:flex;flex-direction:column;overflow:hidden}\n#selfmio-peaks dialog header,#selfmio-peaks dialog nav{flex:none}\n#selfmio-peaks dialog .sheet{overflow-y:auto;overscroll-behavior:contain;display:block;position:relative}\n#selfmio-peaks .sheet>section+section{margin-top:10px}\n#selfmio-peaks dialog nav{position:static;margin:0;padding-bottom:0}\n@media(max-width:760px){\n #selfmio-peaks dialog .sheet{flex:1}\n}\n@media(max-height:780px) and (max-width:760px){\n #selfmio-peaks .view{height:153px}\n #selfmio-peaks .panorama{--skyroom:31px}\n #selfmio-peaks .medal .insignia{width:33px}\n #selfmio-peaks .medal{min-height:39px}\n #selfmio-peaks .routetag.browse{min-height:40px}\n #selfmio-peaks .routetag.browse .pan-arrow{height:40px}\n}\n#selfmio-peaks .save-route{display:flex;align-items:center;justify-content:space-between;gap:4px 14px;flex-wrap:wrap;padding:6px 12px 9px;background:var(--paper);border:1px solid var(--edge);border-radius:12px;margin-top:8px}\n.save-route .link{min-height:36px;font-size:14px;display:inline-flex;align-items:center}\n#selfmio-peaks .save-route small{font-size:12px;line-height:1.35;color:var(--sub)}\n\n/* The trail moves along fixed map coordinates. The captions and controls use the page language. */\n#selfmio-peaks[dir=rtl] .routetag.browse{direction:ltr}\n#selfmio-peaks[dir=rtl] .route-caption{direction:rtl}\n#selfmio-peaks[dir=rtl] :is(.step,.award-title,.award-cta,.peak-name,.save-route .link)>svg:last-child{transform:scaleX(-1)}\n#selfmio-peaks[dir=rtl] :is(.step-label,.peak-name,h2,h3,.award-title){letter-spacing:normal}\n#selfmio-peaks .steps-heading h3,#selfmio-peaks .step-label{overflow-wrap:anywhere;hyphens:auto}\n#selfmio-peaks .step .meta{max-width:45%}\n#selfmio-peaks .step .meta,#selfmio-peaks .award-title b{font-variant-numeric:tabular-nums}\n@media(max-width:370px){\n #selfmio-peaks .tab{font-size:clamp(10px,3.15vw,11px)}\n #selfmio-peaks .steps-heading h3{font-size:14px}\n}\n#selfmio-peaks .route-fold>summary{cursor:pointer;min-height:44px;padding:11px 12px;color:var(--blue);background:var(--wash);border-radius:var(--r);font-weight:600}\n#selfmio-peaks .route-fold[open]>summary{margin-bottom:6px}\n#selfmio-peaks .award-cta.upcoming span{flex:1}\n#selfmio-peaks .result-tools{margin:0;padding:0 2px;background:transparent;border:none}\n#selfmio-peaks .result-tools :is(a,.link){min-height:44px;font-size:13px;font-weight:600}\n#selfmio-peaks .route-tile,#selfmio-peaks .disc-fold>summary{display:flex;width:100%;margin-bottom:10px;overflow:hidden;padding:0;padding-inline-end:12px;gap:12px;align-items:center;text-align:start;border:1px solid var(--edge);border-radius:var(--r);background:var(--paper);color:var(--ink)}\n#selfmio-peaks .disc-fold>summary::-webkit-details-marker{display:none}\n#selfmio-peaks :is(.route-tile,.disc-fold>summary) span{flex:1;min-width:0;padding-block:6px}\n#selfmio-peaks :is(.route-tile,.disc-fold>summary) small{display:block;color:var(--sub);margin-top:4px;font-weight:450;font-size:12px}\n#selfmio-peaks :is(.route-tile,.disc-fold>summary):hover{border-color:var(--blue)}\n#selfmio-peaks :is(.route-tile,.disc-fold>summary)>svg:last-child{color:var(--blue)}\n#selfmio-peaks .route-mini{flex:none;width:30%;height:auto;min-height:76px;background:#bde1f5;align-self:stretch}\n#selfmio-peaks .disc-fold[open] summary>svg:last-child,#selfmio-peaks .route-tile[aria-expanded=true]>svg:last-child{transform:rotate(90deg)}\n@media(min-width:960px){\n #selfmio-peaks .disc-fold:not([open])>summary{display:none}\n #selfmio-peaks .disc-fold[open]>summary{padding-inline-start:12px}\n #selfmio-peaks .disc-fold[open] .route-mini{display:none}\n #selfmio-peaks .test-list .step{min-height:41px;font-size:13px}\n}\n@container peaks (max-width:650px){\n #selfmio-peaks .awards{grid-template-columns:minmax(76px,26%) minmax(0,1fr);padding:5px 12px 0;gap:4px 8px}\n #selfmio-peaks .award-info{grid-column:1/-1;border-top:1px solid var(--edge);padding:2px 0}\n #selfmio-peaks .award-title{display:grid;font-size:12px;gap:2px}\n #selfmio-peaks .award-title b{padding:0;background:transparent;color:var(--sub);font-size:11px}\n #selfmio-peaks .award-latest,#selfmio-peaks .award-title svg,#selfmio-peaks .upcoming small{display:none}\n #selfmio-peaks .medal .insignia{width:min(35px,10cqw)}\n #selfmio-peaks .upcoming strong{font-size:13px}\n #selfmio-peaks .view{height:clamp(174px,61cqw,240px)}\n #selfmio-peaks .disc-fold .route-mini{min-height:62px;width:78px}\n}\n","https://api.disc-test.org/pay");
})();
'use strict';
// The same short readings as on the test and in the result email. The account
// stores only scale totals, so never reconstruct answers or result codes.
function freeReading(M,T,row,copy){
 const x=M.clean(row);
 if(!x)throw Error('Missing result');
 const {kind:k,v}=x;
 const rank=M.rank(v),[i,j]=rank;
 const unit={disc:T.diff,bf:T.percentiles,tp:T.percentiles,career:T.scales,at:T.means}[k];
 const values=v.map((n,a)=>({
   label:M.names[k][a],value:k==='at'?M.mean(n):String(n),
   ratio:k==='at'?(n-100)/400:k==='career'?n/20:k==='disc'?(n+24)/48:n/100
 }));
 let title='',intro='',note='',sections=[];
 if(k==='disc'){
   // Keep ambiguous or flat scores neutral, as in the account.
   if(v[i]<=2||v[i]===v[j]){
     title=T.mixed;
     intro=v[i]<=2?copy.flat:v.map((n,a)=>n===v[i]?M.names.disc[a]:'').filter(Boolean).join(' · ');
     sections=v.map((n,a)=>[M.names.disc[a],copy.styles['DISC'[a]].traits.join(' · ')]);
   }else{
     const primary='DISC'[i],secondary=v[j]>=Math.max(3,Math.round(v[i]*.4))?'DISC'[j]:'';
     const key=primary+secondary,profile=copy.profiles[key],style=copy.styles[primary];
     title=key+' · '+profile.name;
     intro=profile.summary;
     sections=[[copy.strengths,...style.strengths],[copy.growth,...style.growth]];
   }
 }else if(k==='bf'){
   const scores=v.slice(0,5);
   const main=scores.reduce((a,n,b)=>Math.abs(n-50)>Math.abs(scores[a]-50)?b:a,0);
   title=M.names.bf[main]+' · '+M.level(scores[main]);
   intro=copy.bf.readings[main][scores[main]<=35?'L':scores[main]>=65?'H':'M'];
   note=copy.bf.note;
 }else if(k==='career'){
   title=M.summary(x);
   intro=copy.career.note;
   // Never arbitrarily break a tie at the third position.
   const cutoff=Math.max(10,v[rank[3]]);
   sections=rank.filter(a=>v[a]>cutoff).map(a=>[M.names.career[a],copy.career.readings[a]]);
 }else{
   // Attachment means are stored in hundredths. The endpoints 2.50 and 3.50
   // belong to the middle band, unlike the BFAS percentile cutoffs.
   const band=k==='at'?n=>n<250?'L':n>350?'H':'M':n=>n<=35?'L':n>=65?'H':'M';
   const key=v.map(band).join('');
   [title,intro]=copy[k].profiles[key];
   note=copy[k].note;
   sections=k==='tp'?[copy.temperament[key]]:[[copy.today,copy.attachment[key].example,copy.attachment[key].practice]];
 }
 return {kind:k,title,intro,note,sections,values,unit,name:M.titles[k],derived:row.derived?T.derived:''};
}

// One A4 page. Use the same local fonts and script shaping as the account.
// The PDF carries a selectable Unicode text layer alongside the 216 dpi image.
async function portraitPdf(report,T,date){
 const canvas=document.createElement('canvas'),W=595,H=842,pad=40,width=W-pad*2;
 canvas.width=W*3;canvas.height=H*3;
 const ctx=canvas.getContext('2d',{alpha:false}),rtl=document.documentElement.dir==='rtl';
 const font=getComputedStyle(document.body).fontFamily;
 const ink='#18264b',blue='#2456cd',muted='#4d6084',line='#dce6f6',pale='#f1f6ff';
 const colors=['#d75449','#bd7b12','#16856d','#416bd3'];
 const text=[],r=report;
 // Prefer the page fonts, but allow local fallbacks if font downloads are blocked.
 const sample=r.name+r.title+r.intro+r.values.map(row=>row.label).join('');
 await Promise.allSettled([400,500,600].map(w=>document.fonts.load(w+' 12px '+font,sample)));
 ctx.scale(3,3);
 ctx.direction=rtl?'rtl':'ltr';
 function box(x,y,w,h,color){
   ctx.fillStyle=color;ctx.fillRect(rtl?W-x-w:x,y,w,h);
 }
 function page(scale,draw){
   let y=0;
   function write(str,x,baseline,size,weight,color,end=false,limit=width){
     ctx.direction=rtl&&!/^(disc-test\.org|[0-9+−-])/.test(str)?'rtl':'ltr';
     ctx.font=weight+' '+size+'px '+font;
     const w=Math.min(limit,ctx.measureText(str).width);
     if(!draw)return;
     const left=(rtl?W-x:x)-(rtl!==end?w:0);
     ctx.fillStyle=color;ctx.textAlign='left';ctx.fillText(str,left,baseline,limit);
     text.push({str,x:left,y:baseline,w,size});
   }
   function para(str,size=12,weight=400,color=ink,indent=0){
     if(!str)return;
     ctx.direction=rtl?'rtl':'ltr';
     size*=scale;
     ctx.font=weight+' '+size+'px '+font;
     const max=width-indent;
     const add=s=>{write(s.trim(),pad+indent,y+size,size,weight,color,false,max);y+=size*1.48};
     let current='';
     // Retain word spacing and allow line breaks between CJK characters.
     for(const token of str.trim().split(/(\s+|[\u3000-\u9fff\uf900-\ufaff])/u)){
       if(!token)continue;
       if(current&&ctx.measureText(current+token).width>max&&!/^[、。，！？：）」』]/.test(token)){
         add(current);current='';
       }
       if(current||token.trim())current+=token;
     }
     if(current.trim())add(current);
   }
   if(draw){
     box(0,0,W,H,'white');box(0,0,W,6,blue);
     [10,16,12,20].forEach((h,i)=>box(pad+i*6,48-h,4,h,colors[i]));
     write('disc-test.org',pad+32,47,13,600,ink);
     // Arabic date formatters insert bidi controls around separators.
     write(date.replace(/[\u061c\u200e\u200f]/g,''),W-pad,47,11,400,muted,true);
     box(pad,64,width,1,line);
   }
   y=85;
   para(r.name,26,600);
   if(r.derived)para(r.derived,10,400,muted);
   y+=8*scale;
   para(r.title,16,600,blue);y+=6*scale;
   para(r.intro);y+=20*scale;
   para(r.unit,10.5,600,muted);y+=6*scale;
   const isDisc=r.kind==='disc',isBF=r.kind==='bf';
   const rowH=(isBF?25:35)*scale;
   r.values.forEach(({label,value,ratio},i)=>{
     if(isBF&&i===5)y+=9*scale;
     if(draw){
       const color=isDisc?colors[i]:isBF&&i>=5?'#7594d8':blue;
       const start=pad+width*.52,len=width*.35,zero=isDisc?0.5:0;
       const mid=y+rowH/2;
       box(pad,y,width,rowH,i%2?'#f8faff':pale);
       write(label,pad+10,mid+4*scale,11*scale,500,ink,false,start-pad-18);
       box(start,mid-3,len,6,line);
       box(start+Math.min(zero,ratio)*len,mid-3,Math.abs(ratio-zero)*len,6,color);
       if(isDisc)box(start+len*.5-.5,mid-5,1,10,muted);
       write(value,W-pad-10,mid+4*scale,11.5*scale,600,ink,true,48);
     }
     y+=rowH;
   });
   for(const [heading,...lines] of r.sections){
     y+=17*scale;para(heading,13,600,blue);
     for(const content of lines){
       y+=4*scale;
       if(isDisc&&lines.length>1){
         if(draw)box(pad,y+7*scale,4,4,blue);
         para(content,11.5,400,ink,12);
       }else para(content,11.5);
     }
   }
   if(r.note){y+=15*scale;para(r.note,10.5,400,muted)}
   if(draw){
     box(pad,H-56,width,1,line);
     write('disc-test.org/'+(T.lang==='en'?'':T.lang+'/')+'portrait/',pad,H-32,10,500,blue);
     write('1 / 1',W-pad,H-32,10,400,muted,true);
   }
   return y;
 }
 let scale=1;
 while(page(scale,false)>H-75&&scale>.72)scale-=.025;
 if(page(scale,true)>H-65)throw Error('Report overflow');
 const photo=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
 if(photo?.type!=='image/jpeg')throw Error('PDF image failed');
 const pdf=singlePage(photo,canvas.width,canvas.height,W,H,text,T.lang);
 canvas.width=canvas.height=0;
 return pdf;
}

// Binary streams use byte offsets, independent of the language in the document.
function singlePage(photo,px,py,w,h,text,lang){
 const utf16=str=>'FEFF'+str.split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 const chunks=[],offsets=[0],encoder=new TextEncoder();
 let size=0;
 const append=data=>{
   const part=typeof data==='string'?encoder.encode(data):data;
   chunks.push(part);size+=part.size??part.byteLength;
 };
 const object=(body,stream)=>{
   offsets.push(size);append((offsets.length-1)+' 0 obj\n');
   if(stream){
     append('<< '+body+' /Length '+(stream.size??stream.byteLength)+' >>\nstream\n');
     append(stream);append('\nendstream');
   }else append(body);
   append('\nendobj\n');
 };
 const instructions=['q '+w+' 0 0 '+h+' 0 0 cm /PageImage Do Q','BT 3 Tr'];
 for(const run of text){
   const {str,x,y,size:pt}=run;
   // ActualText preserves the original reading order, including Arabic and CJK.
   instructions.push('/Span << /ActualText <'+utf16(str)+'> >> BDC',
     '/F '+pt.toFixed(2)+' Tf '+(run.w/(pt*.556)).toFixed(3)+' 0 0 1 '+x.toFixed(2)+' '+(h-y).toFixed(2)+' Tm (0) Tj EMC');
 }
 instructions.push('ET');
 append('%PDF-1.7\n');
 object('<< /Type /Catalog /Pages 2 0 R /Lang ('+lang+') >>');
 object('<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
 object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /PageImage 4 0 R >> /Font << /F 6 0 R >> >> /Contents 5 0 R >>');
 object('/Type /XObject /Subtype /Image /Width '+px+' /Height '+py+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',photo);
 object('',encoder.encode(instructions.join('\n')));
 object('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
 const start=size;
 append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(const offset of offsets.slice(1))append(String(offset).padStart(10,'0')+' 00000 n \n');
 append('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}

const copy={"profiles":{"D":{"name":"Battant","summary":"Vous allez droit au but, et vite : vous prenez l'initiative, décidez sans longues discussions et ne craignez pas les résistances. Ce qui compte pour vous : garder le contrôle et obtenir des résultats mesurables."},"I":{"name":"Enthousiaste","summary":"Vous avancez grâce aux autres : vous nouez facilement des liens, communiquez votre enthousiasme et convainquez par la parole et votre bonne humeur. La reconnaissance et les échanges vivants comptent pour vous ; les formalités et la routine vous lassent vite."},"S":{"name":"Pilier","summary":"Vous créez de la stabilité : vous tenez parole, allez au bout de ce que vous commencez, soutenez les autres et apaisez les conflits. La prévisibilité, la confiance et le temps de s'habituer au changement comptent pour vous."},"C":{"name":"Analyste","summary":"Vous vous appuyez sur les faits et les normes : vous vérifiez, analysez, planifiez et n'aimez pas les décisions hâtives. La qualité et la justesse comptent davantage pour vous que la vitesse et l'effet produit."},"DI":{"name":"Pionnier","summary":"Allant et charme : vous avancez vite vers l'objectif et savez entraîner les autres. Vous convainquez par l'élan et l'enthousiasme, décidez dans l'action, mais manquez souvent de patience pour les détails et de prudence."},"DC":{"name":"Stratège","summary":"Vous visez la qualité et attendez autant de vous-même que des autres. Vous cherchez à comprendre les liens entre les éléments d’un problème et vous fondez vos décisions sur des arguments solides. Les tâches complexes vous réussissent, mais votre rigueur peut parfois passer pour de la froideur ou un excès de sévérité."},"DS":{"name":"Pragmatique","summary":"Ténacité et fiabilité : vous avancez avec obstination vers l'objectif, mais sans bruit, et allez au bout des choses. Vous tenez à la fois à l'autonomie et à la stabilité, une combinaison rare."},"ID":{"name":"Fédérateur","summary":"Vous prenez volontiers l’initiative et savez communiquer votre enthousiasme. Vous ralliez facilement les autres à vos projets, mais vous risquez de surestimer vos forces et de sous-estimer le temps à consacrer aux détails."},"IS":{"name":"Mentor","summary":"Votre chaleur inspire confiance. Vous savez soutenir les autres et les rassembler. Vous tenez beaucoup à la qualité des relations et à l’ambiance du groupe. Les conflits et les demandes trop fermes peuvent vous mettre mal à l’aise."},"IC":{"name":"Orateur","summary":"Éloquence et précision : vous savez présenter de façon convaincante une position bien réfléchie. Vous alliez sociabilité et attention aux faits, mais pouvez hésiter entre spontanéité et prudence."},"SI":{"name":"Diplomate","summary":"Votre calme et votre bienveillance créent un climat de confiance. Vous arrondissez les angles et soutenez l’équipe. Vous avez du mal à dire non et à défendre une décision impopulaire."},"SC":{"name":"Spécialiste","summary":"Fiabilité et soin : vous travaillez avec méthode, respectez les règles et menez les choses à terme sans précipitation. Vous appréciez la stabilité et des attentes claires ; les changements brusques et la pression vous pèsent."},"SD":{"name":"Bâtisseur","summary":"Vous menez les choses à bien avec patience et fermeté, sans vous perdre en discussions inutiles. Les autres savent qu’ils peuvent compter sur vous dans la durée, même si votre persévérance passe parfois pour de l’entêtement."},"CD":{"name":"Perfectionniste","summary":"Vous exigez autant de précision de vous-même que des autres. Vous repérez vite les erreurs et n’hésitez pas à les signaler. Vous excellez dans les missions complexes qui demandent une expertise pointue, mais vous pouvez parfois manquer de souplesse et d’ouverture."},"CS":{"name":"Expert","summary":"Vous prenez le temps de réfléchir, vérifiez les détails et vous appuyez sur des méthodes éprouvées. On peut compter sur votre rigueur et votre constance, même si l’incertitude et les changements rapides vous pèsent."},"CI":{"name":"Conseiller","summary":"Vous savez approfondir une question et l’expliquer en termes simples. Vous alliez prudence dans vos conclusions et aisance dans les échanges. Il vous arrive d’hésiter entre communiquer vos résultats et les vérifier une dernière fois."}},"styles":{"D":{"strengths":["Vous décidez vite et assumez vos décisions","Vous gardez le cap en situation de crise et agissez quand les autres hésitent","Vous vous fixez des objectifs ambitieux et les atteignez","Vous parlez franchement, sans ambiguïté"],"growth":["Impatience envers ceux qui travaillent plus lentement ou plus prudemment","Tendance à imposer une décision sans examiner les autres options","Une brusquerie que les autres ressentent comme de la pression"],"traits":["Franc-parler","Détermination","Goût des résultats concrets","Indépendance","Exigence"]},"I":{"strengths":["Vous établissez facilement le contact et savez vous faire apprécier","Vous inspirez et motivez l'équipe","Vous générez des idées et voyez des opportunités là où d'autres voient des problèmes","Vous restez optimiste dans les situations difficiles"],"growth":["Des promesses faites sous le coup de l'émotion, difficiles à tenir ensuite","Un manque d'attention aux détails et aux délais","Tendance à parler plus qu'à écouter"],"traits":["Sociabilité","Optimisme","Expressivité","Persuasion","Spontanéité"]},"S":{"strengths":["On peut durablement compter sur vous","Vous savez écouter et soutenir les autres","Vous travaillez avec patience et méthode","Vous fédérez l'équipe et apaisez les conflits"],"growth":["Résistance au changement, même bénéfique","Difficulté à dire non et à défendre votre position","Désaccord passé sous silence pour préserver la paix"],"traits":["Patience","Fiabilité","Calme","Attention aux autres","Constance"]},"C":{"strengths":["Un travail de grande qualité et le souci du détail","Logique et objectivité dans les évaluations","Capacité à anticiper les risques et à planifier","Discipline et respect des engagements"],"growth":["Difficulté à tenir les délais à force de vouloir tout perfectionner","Excès de critique envers vous-même et les autres","Tendance à se réfugier dans l'analyse au lieu d'agir"],"traits":["Précision","Esprit d'analyse","Prudence","Esprit méthodique","Réserve"]}},"flat":"Profil équilibré : aucun style ne ressort nettement. Cela traduit généralement une souplesse de comportement, mais peut parfois révéler une hésitation dans les réponses. Le style dominant a été déterminé d'après la valeur la plus élevée.","strengths":"Points forts","growth":"Axes de progression","bf":{"kind":"traits","name":"Big Five","labels":["Ouverture à l'expérience","Conscienciosité","Extraversion","Agréabilité","Névrosisme"],"min":1,"max":99,"percentile":true,"note":"Chaque trait reçoit un score de 1 à 99 : le nombre de personnes sur 100 qui obtiennent moins que vous. 50, c'est exactement le milieu. Un score élevé n'est pas meilleur qu'un score bas : chaque pôle a ses forces et ses risques.","readings":[{"L":"Vous avez l’esprit pratique et appréciez les solutions claires, utiles et éprouvées. Les idées abstraites et les expériences vous intéressent quand vous y voyez une application concrète. On peut compter sur vous lorsqu’il faut du bon sens et de la constance.","M":"Vous vous ouvrez à la nouveauté quand elle a du sens, sans la rechercher pour elle-même. Une idée ou un livre peut vous passionner, mais vous savez aussi travailler sereinement selon une méthode éprouvée : tout dépend des circonstances.","H":"La nouveauté vous intéresse : idées, livres, lieux, points de vue inhabituels. Vous repérez facilement les liens entre les choses, aimez comprendre comment tout fonctionne et restez sensible à la beauté. La routine et le « c'est comme ça » vous lassent vite : au travail, il vous faut de la place pour explorer."},{"L":"Vous agissez avec souplesse, au gré de l'humeur, changez facilement vos plans et n'aimez pas les cadres rigides. Cela aide à improviser, mais les délais, la routine et les détails vous coûtent davantage : des rappels extérieurs et de petits engagements envers vous-même vous y aident.","M":"Vous savez vous organiser quand l’enjeu est important et vous accorder plus de souplesse le reste du temps. Vous faites des plans que vous adaptez au besoin.","H":"Vous tenez parole, planifiez et menez à terme ce que vous commencez. L'ordre dans le travail vous vient naturellement, et l'on compte sur vous. Revers de la médaille : il vous est difficile de lâcher prise, et la négligence des autres peut beaucoup vous agacer."},{"L":"Vous ménagez votre énergie : vous préférez un cercle restreint, les conversations de fond et des moments à vous. Vous ne cherchez pas à être au centre de l'attention ni à prendre la parole en premier. En contrepartie, vous réfléchissez avant de parler.","M":"Vous appréciez autant la compagnie des autres que les moments de solitude. Selon la situation et les personnes présentes, vous pouvez mener la conversation ou écouter.","H":"Les échanges et les activités de groupe vous donnent de l’énergie. Vous faites facilement connaissance, parlez volontiers et prenez des initiatives. Le silence et la solitude vous pèsent vite. Pensez à laisser aussi la parole aux personnes plus discrètes."},{"L":"Vous allez droit au but et tenez à votre indépendance : vous dites ce que vous pensez, entrez sans gêne dans le débat et faites passer la tâche avant les sentiments des autres. C'est un atout dans les négociations et les décisions difficiles, mais dans les relations, cela peut sembler abrupt.","M":"Vous êtes à l’écoute des autres et savez aussi défendre votre point de vue. Vous aidez volontiers, sans vous oublier pour autant.","H":"Les personnes et les relations comptent beaucoup pour vous : vous compatissez, aidez, cherchez l'accord et évitez la dureté. Il est facile de travailler avec vous. Le risque : céder là où il faudrait défendre votre point de vue."},{"L":"Vous faites preuve de stabilité émotionnelle : vous supportez la pression avec calme, vous inquiétez rarement et récupérez vite. Le risque : sous-estimer un danger réel ou ce que vivent les autres.","M":"Vous réagissez au stress comme la plupart des gens : il vous arrive de vous inquiéter ou de vous fâcher, mais vous retrouvez en général vite votre équilibre.","H":"Vous ressentez vivement le stress : vous vous inquiétez, doutez, mettez du temps à vous remettre des contrariétés. Cette sensibilité aide à repérer les risques tôt, mais elle use : il est important de savoir ce qui vous ressource et de ne pas affronter l'inquiétude sans soutien."}]},"career":{"kind":"interest","name":"Test d’orientation professionnelle","labels":["Activités manuelles","Recherche","Créativité","Aide aux autres","Entrepreneuriat","Organisation"],"max":20,"note":"Pour chacun des six domaines, nous additionnons les notes de cinq activités, de 0 à 4 chacune. Plus le total est élevé, plus ces activités vous attirent. Le test ne mesure pas vos aptitudes.","readings":["Vous aimez voir un résultat tangible. Cherchez des tâches où vous pouvez assembler, tester et améliorer quelque chose avec vos propres mains.","Vous attirent les questions sans réponse claire. Vous pourriez aimer comparer des faits et tester des explications.","Vous intéresse de trouver votre propre façon d'exprimer une idée. Regardez les tâches où l'on peut proposer plusieurs variantes et aboutir à la meilleure.","Il est important de voir comment votre participation aide quelqu'un à comprendre ou à acquérir une nouvelle compétence. Prenez note de la communication avec des retours immédiats.","Vous avez intérêt à convaincre les gens et à prendre des décisions. Regardez du travail impliquant beaucoup de contacts avec des partenaires pour faire avancer vos projets.","Vous aimez transformer des informations dispersées en un système clair. Cherchez des tâches où la précision, l'ordre et l'attention aux détails déterminent le résultat global."]},"tp":{"kind":"pair","name":"Test de tempérament","labels":["Extraversion","Stabilité émotionnelle"],"min":1,"max":99,"percentile":true,"note":"Le nombre indique combien de personnes sur 100 obtiennent un score inférieur au vôtre.","profiles":{"HH":["Sanguin","Vous animez facilement une conversation et retrouvez vite vos repères en cas d’imprévu."],"HL":["Colérique","Vous prenez volontiers les devants et réagissez vivement face à un obstacle."],"LH":["Flegmatique","Vous écoutez avant de parler et restez généralement calme face aux changements."],"LL":["Mélancolique","Vous préférez peut-être les petits groupes et repensez longtemps à un échange tendu."],"MH":["Sanguin / Flegmatique","Vous gardez généralement votre calme face aux imprévus. Selon les personnes qui vous entourent, vous prenez les devants ou vous préférez écouter."],"ML":["Colérique / Mélancolique","Vous percevez vite les tensions. Parfois, en parler vous fait du bien. À d’autres moments, vous avez besoin de prendre du recul."],"HM":["Sanguin / Colérique","Vous engagez facilement la conversation. Votre réaction face à un imprévu dépend souvent de ce qui est en jeu."],"LM":["Flegmatique / Mélancolique","Vous préférez souvent écouter avant de parler. Certains imprévus vous laissent de marbre, d’autres vous préoccupent plus longtemps."],"MM":["Sans type dominant","Aucun tempérament ne domine. Dans quelles situations aimez-vous prendre les devants ? Quand préférez-vous rester en retrait ?"]}},"at":{"kind":"pair","attachment":true,"name":"Test de style d’attachement","labels":["Anxiété relationnelle","Évitement de l'intimité"],"max":100,"note":"La carte décrit vos réponses concernant un type de relation. À un autre moment, elles peuvent différer. On ne peut pas juger des sentiments du partenaire ou de la compatibilité du couple sur cette base.","profiles":{"LL":["Plutôt sécure","Dans ces relations, vous parvenez généralement à garder le sentiment de proximité, même quand chacun a ses propres plans. Selon vos réponses, il vous arrive assez facilement de demander du soutien et de l'accepter."],"LM":["Peu d’anxiété, distance modérée","Vous ne percevez rarement une pause dans la communication comme une menace pour la relation. Cependant, la facilité avec laquelle vous partagez des choses personnelles est mieux visible dans les réponses individuelles."],"LH":["Plutôt évitant","Vous doutez rarement de la solidité du couple. Pourtant, l'idée de devoir montrer à quel point vous avez besoin de soutien peut vous mettre mal à l'aise."],"ML":["Anxiété modérée, proximité facile","Il vous est assez facile de parler de vous-même et d'accepter le soutien. La confiance de votre partenaire envers vous est exprimée de manière moins claire."],"MM":["Deux scores dans la zone moyenne","Aucune des deux tendances dans les réponses ne domine clairement. Les valeurs moyennes peuvent provenir de nombreuses réponses « partiellement » ou de réactions très différentes face à divers événements."],"MH":["Anxiété modérée, évitement marqué","On remarque dans les réponses un désir de garder ses émotions pour soi. Dans quelle mesure avez-vous peur de l'éloignement du partenaire, il serait préférable de préciser cela dans des situations concrètes."],"HL":["Plutôt anxieux","Vous avez généralement facilement l'envie de vous rapprocher et d'accepter le soutien. Quand la communication habituelle change, des doutes peuvent rapidement surgir, êtes-vous aussi important pour le partenaire qu'auparavant."],"HM":["Anxiété élevée, distance modérée","Les réponses montrent souvent une préoccupation concernant l'importance que vous accordez à votre partenaire. La volonté d'exprimer ses émotions est modérée."],"HH":["Plutôt craintif-évitant","Les réponses montrent immédiatement deux tendances. Vous pouvez être très inquiet d'une distance croissante avec votre partenaire, et en même temps, il vous est difficile de montrer combien la proximité vous signifie."]}},"today":"Que tester aujourd'hui","temperament":{"HH":["Affirmation de soi","AS","Avant d’accepter un projet, décidez quelle tâche terminer en premier."],"HL":["Affirmation de soi","AS","Avant de conclure, demandez si quelqu’un a des réserves."],"LH":["Affirmation de soi","AS","Envoyez votre proposition avant la réunion pour lui donner une place dans la discussion."],"LL":["Affirmation de soi","AS","Demandez l’ordre du jour et préparez un point à soulever."],"MH":["Affirmation de soi","AS","Après la prochaine réunion, notez quand vous avez parlé et ce qui a changé en écoutant les autres."],"ML":["Affirmation de soi","AS","Après la prochaine réunion, notez quand vous avez parlé et ce qui a changé en écoutant les autres."],"HM":["Affirmation de soi","AS","Avant de conclure, demandez si quelqu’un a des réserves."],"LM":["Affirmation de soi","AS","Envoyez votre proposition avant la réunion pour lui donner une place dans la discussion."],"MM":["Affirmation de soi","AS","Après la prochaine réunion, notez quand vous avez parlé et ce qui a changé en écoutant les autres."]},"attachment":{"LL":{"example":"Après un différend, on peut encore être en colère et se sentir quand même ensemble. C'est peut-être pourquoi vous donnez plus facilement à un débat le temps de se résoudre.","practice":"Rappelez-vous ce qui vous a aidé à vous réconcilier la dernière fois. Nommez un acte concret à votre partenaire que vous aimeriez répéter."},"LM":{"example":"Vous pouvez aimer que votre partenaire soit à vos côtés après une journée difficile, bien que vous ne vouliez pas encore en parler. Dans un tel moment, est-ce plus agréable : une conversation, une compagnie silencieuse ou du temps seul ?","practice":"Essayez le soir prochain, dans une période difficile, de dire quelle forme de soutien vous conviendrait le mieux."},"LH":{"example":"Quand une personne proche vous demande comment vous allez, la première réponse peut être « tout va bien ». Observez, voulez-vous vraiment rester seul avec vos émotions après ?","practice":"Si vous avez besoin de participation, choisissez une petite demande pour laquelle il ne faudra pas tout raconter d'un coup."},"ML":{"example":"Quand un message habituellement chaleureux est remplacé par un simple « d'accord », une question peut surgir : tout va bien entre vous ? Votre volonté d'en parler peut s'avérer utile ici.","practice":"Essayez de commencer par un changement que vous avez remarqué, puis posez une seule question ouverte. Ainsi, votre partenaire aura la possibilité de raconter ce qui se passe."},"MM":{"example":"Comparez comment vous avez répondu concernant le moment passé ensemble et le silence après une dispute. Est-il aussi facile pour vous d'aborder des sujets personnels dans un moment calme que pendant un conflit ?","practice":"Rappelez-vous une conversation où il vous était facile d'être ouvert. Qu'est-ce qui a aidé — le temps, le lieu, les mots du partenaire ? Essayez de reproduire l'une de ces conditions."},"MH":{"example":"Après une conversation franche, il peut venir l'envie de reculer. Il est utile d'écouter si vous souhaitez simplement vous reposer ou aussi savoir comment le partenaire a perçu ce qui a été dit.","practice":"Si vous avez besoin d'une pause, essayez d'indiquer quand vous pourrez vous-même revenir à la conversation. Choisissez un moment qui vous convient vraiment."},"HL":{"example":"Après une dispute, attendre peut parfois être plus difficile que de parler. Tant que l'on ne sait pas quand vous vous réconciliez, le silence peut sembler être un signe que le couple est en danger.","practice":"Si attendre est difficile, essayez de convenir d'un prochain contact. C'est une petite demande, sur laquelle l'on peut répondre, même si les deux ne sont pas encore prêts à discuter du sujet lui-même."},"HM":{"example":"À une fête, vous pouvez manquer l'attention de votre partenaire. À ce moment, il est facile de se laisser aller à des suppositions et de manquer une question plus simple — ce que vous désirez vraiment en ce moment ?","practice":"Essayez de nommer une seule nécessité concrète en tête. Si cela vous convient, proposez une petite étape qui pourrait la satisfaire."},"HH":{"example":"Après une conversation franche, il arrive que l'on veuille à la fois entendre une réponse chaleureuse et être seul. Les deux besoins méritent attention. Ils peuvent survenir à des moments différents.","practice":"Lorsque vous vous sentez en sécurité, essayez de nommer le besoin de maintenir le contact et la frontière qui vous est importante en ce moment. Les détails peuvent attendre."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
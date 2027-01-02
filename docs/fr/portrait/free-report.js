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

const copy={"profiles":{"D":{"name":"Battant","summary":"Vous allez droit au but, et vite : vous prenez l'initiative, décidez sans longues discussions et ne craignez pas les résistances. Ce qui compte pour vous : garder le contrôle et obtenir des résultats mesurables."},"I":{"name":"Enthousiaste","summary":"Vous avancez grâce aux autres : vous nouez facilement des liens, communiquez votre enthousiasme et convainquez par la parole et votre bonne humeur. La reconnaissance et les échanges vivants comptent pour vous ; les formalités et la routine vous lassent vite."},"S":{"name":"Pilier","summary":"Vous créez de la stabilité : vous tenez parole, allez au bout de ce que vous commencez, soutenez les autres et apaisez les conflits. La prévisibilité, la confiance et le temps de s'habituer au changement comptent pour vous."},"C":{"name":"Analyste","summary":"Vous vous appuyez sur les faits et les normes : vous vérifiez, analysez, planifiez et n'aimez pas les décisions hâtives. La qualité et la justesse comptent davantage pour vous que la vitesse et l'effet produit."},"DI":{"name":"Pionnier","summary":"Vous avancez vite vers votre objectif et savez entraîner les autres. Votre dynamisme et votre enthousiasme vous aident à convaincre. Quand vous décidez sur le vif, vous risquez de négliger certains détails ou de sous-estimer les risques."},"DC":{"name":"Stratège","summary":"Vous visez la qualité et attendez autant de vous-même que des autres. Vous cherchez à comprendre les liens entre les éléments d’un problème et vous fondez vos décisions sur des arguments solides. Les tâches complexes vous réussissent, mais votre rigueur peut parfois passer pour de la froideur ou un excès de sévérité."},"DS":{"name":"Pragmatique","summary":"Ténacité et fiabilité : vous avancez avec obstination vers l'objectif, mais sans bruit, et allez au bout des choses. Vous tenez à la fois à l'autonomie et à la stabilité, une combinaison rare."},"ID":{"name":"Fédérateur","summary":"Vous prenez volontiers l’initiative et savez communiquer votre enthousiasme. Vous ralliez facilement les autres à vos projets, mais vous risquez de surestimer vos forces et de sous-estimer le temps à consacrer aux détails."},"IS":{"name":"Mentor","summary":"Votre chaleur inspire confiance. Vous savez soutenir les autres et les rassembler. Vous tenez beaucoup à la qualité des relations et à l’ambiance du groupe. Les conflits et les demandes trop fermes peuvent vous mettre mal à l’aise."},"IC":{"name":"Orateur","summary":"Éloquence et précision : vous savez présenter de façon convaincante une position bien réfléchie. Vous alliez sociabilité et attention aux faits, mais pouvez hésiter entre spontanéité et prudence."},"SI":{"name":"Diplomate","summary":"Votre calme et votre bienveillance créent un climat de confiance. Vous arrondissez les angles et soutenez l’équipe. Vous avez du mal à dire non et à défendre une décision impopulaire."},"SC":{"name":"Spécialiste","summary":"Fiabilité et soin : vous travaillez avec méthode, respectez les règles et menez les choses à terme sans précipitation. Vous appréciez la stabilité et des attentes claires ; les changements brusques et la pression vous pèsent."},"SD":{"name":"Bâtisseur","summary":"Vous menez les choses à bien avec patience et fermeté, sans vous perdre en discussions inutiles. Les autres savent qu’ils peuvent compter sur vous dans la durée, même si votre persévérance passe parfois pour de l’entêtement."},"CD":{"name":"Perfectionniste","summary":"Vous exigez autant de précision de vous-même que des autres. Vous repérez vite les erreurs et n’hésitez pas à les signaler. Vous excellez dans les missions complexes qui demandent une expertise pointue, mais vous pouvez parfois manquer de souplesse et d’ouverture."},"CS":{"name":"Expert","summary":"Vous prenez le temps de réfléchir, vérifiez les détails et vous appuyez sur des méthodes éprouvées. On peut compter sur votre rigueur et votre constance, même si l’incertitude et les changements rapides vous pèsent."},"CI":{"name":"Conseiller","summary":"Vous savez approfondir une question et l’expliquer en termes simples. Vous alliez prudence dans vos conclusions et aisance dans les échanges. Il vous arrive d’hésiter entre communiquer vos résultats et les vérifier une dernière fois."}},"styles":{"D":{"strengths":["Vous décidez vite et assumez vos décisions","Vous gardez le cap en situation de crise et agissez quand les autres hésitent","Vous vous fixez des objectifs ambitieux et les atteignez","Vous parlez franchement, sans ambiguïté"],"growth":["Impatience envers ceux qui travaillent plus lentement ou plus prudemment","Tendance à imposer une décision sans examiner les autres options","Une brusquerie que les autres ressentent comme de la pression"],"traits":["Franc-parler","Détermination","Goût des résultats concrets","Indépendance","Exigence"]},"I":{"strengths":["Vous établissez facilement le contact et savez vous faire apprécier","Vous inspirez et motivez l'équipe","Vous générez des idées et voyez des opportunités là où d'autres voient des problèmes","Vous restez optimiste dans les situations difficiles"],"growth":["Des promesses faites sous le coup de l'émotion, difficiles à tenir ensuite","Un manque d'attention aux détails et aux délais","Tendance à parler plus qu'à écouter"],"traits":["Sociabilité","Optimisme","Expressivité","Persuasion","Spontanéité"]},"S":{"strengths":["On peut durablement compter sur vous","Vous savez écouter et soutenir les autres","Vous travaillez avec patience et méthode","Vous fédérez l'équipe et apaisez les conflits"],"growth":["Résistance au changement, même bénéfique","Difficulté à dire non et à défendre votre position","Désaccord passé sous silence pour préserver la paix"],"traits":["Patience","Fiabilité","Calme","Attention aux autres","Constance"]},"C":{"strengths":["Un travail de grande qualité et le souci du détail","Logique et objectivité dans les évaluations","Capacité à anticiper les risques et à planifier","Discipline et respect des engagements"],"growth":["Difficulté à tenir les délais à force de vouloir tout perfectionner","Tendance à porter un jugement trop sévère sur vous-même et sur les autres","Tendance à se réfugier dans l'analyse au lieu d'agir"],"traits":["Précision","Esprit d'analyse","Prudence","Esprit méthodique","Réserve"]}},"flat":"Profil équilibré : aucun style ne ressort nettement. Cela traduit généralement une souplesse de comportement, mais peut parfois révéler une hésitation dans les réponses. Le style dominant a été déterminé d'après la valeur la plus élevée.","strengths":"Points forts","growth":"Axes de progression","bf":{"kind":"traits","name":"Big Five","labels":["Ouverture à l'expérience","Conscienciosité","Extraversion","Agréabilité","Névrosisme"],"min":1,"max":99,"percentile":true,"note":"Chaque trait reçoit un score de 1 à 99 : le nombre de personnes sur 100 qui obtiennent moins que vous. 50, c'est exactement le milieu. Un score élevé n'est pas meilleur qu'un score bas : chaque pôle a ses forces et ses risques.","readings":[{"L":"Vous avez l’esprit pratique et appréciez les solutions claires, utiles et éprouvées. Les idées abstraites et les expériences vous intéressent quand vous y voyez une application concrète. On peut compter sur vous lorsqu’il faut du bon sens et de la constance.","M":"Vous vous ouvrez à la nouveauté quand elle a du sens, sans la rechercher pour elle-même. Une idée ou un livre peut vous passionner, mais vous savez aussi travailler sereinement selon une méthode éprouvée : tout dépend des circonstances.","H":"La nouveauté vous intéresse : idées, livres, lieux, points de vue inhabituels. Vous repérez facilement les liens entre les choses, aimez comprendre comment tout fonctionne et restez sensible à la beauté. La routine et le « c'est comme ça » vous lassent vite : au travail, il vous faut de la place pour explorer."},{"L":"Vous adaptez facilement vos projets à vos envies du moment et les règles rigides vous déplaisent. Vous savez improviser, mais respecter les délais, garder une routine et veiller aux détails peut vous demander plus d’efforts. Des rappels et quelques règles simples peuvent vous aider.","M":"Vous savez vous organiser quand l’enjeu est important et vous accorder plus de souplesse le reste du temps. Vous faites des plans que vous adaptez au besoin.","H":"Vous tenez parole, organisez votre travail à l’avance et terminez ce que vous commencez. Vous aimez que tout soit en ordre et les autres savent qu’ils peuvent compter sur vous. En revanche, il vous est parfois difficile de lâcher prise et la négligence des autres peut beaucoup vous agacer."},{"L":"Vous ménagez votre énergie : vous préférez un cercle restreint, les conversations de fond et des moments à vous. Vous ne cherchez pas à être au centre de l'attention ni à prendre la parole en premier. En contrepartie, vous réfléchissez avant de parler.","M":"Vous appréciez autant la compagnie des autres que les moments de solitude. Selon la situation et les personnes présentes, vous pouvez mener la conversation ou écouter.","H":"Les échanges et les activités de groupe vous donnent de l’énergie. Vous faites facilement connaissance, parlez volontiers et prenez des initiatives. Le silence et la solitude vous pèsent vite. Pensez à laisser aussi la parole aux personnes plus discrètes."},{"L":"Vous tenez à votre indépendance et dites franchement ce que vous pensez, même en cas de désaccord. Vous préférez alors résoudre le problème plutôt qu’apaiser les tensions. C’est un atout pour négocier ou prendre des décisions difficiles, mais votre franchise peut parfois heurter votre entourage.","M":"Vous êtes à l’écoute des autres et savez aussi défendre votre point de vue. Vous aidez volontiers, sans vous oublier pour autant.","H":"Vos relations avec les autres comptent beaucoup pour vous. Vous savez vous mettre à leur place, aimez rendre service et cherchez un terrain d’entente. Vous évitez les paroles blessantes. Il est facile de travailler avec vous, mais vous risquez parfois de céder alors que vous auriez intérêt à défendre votre point de vue."},{"L":"Vous faites preuve de stabilité émotionnelle : vous supportez la pression avec calme, vous inquiétez rarement et récupérez vite. Le risque : sous-estimer un danger réel ou ce que vivent les autres.","M":"Vous réagissez au stress comme la plupart des gens : il vous arrive de vous inquiéter ou de vous fâcher, mais vous retrouvez en général vite votre équilibre.","H":"Vous ressentez vivement le stress. Vous vous inquiétez, doutez de vous et mettez du temps à vous remettre des contrariétés. Cette sensibilité vous aide à anticiper les risques, mais elle peut aussi vous épuiser. Pensez à ce qui vous ressource et aux personnes à qui vous pouvez parler de vos inquiétudes."}]},"career":{"kind":"interest","name":"Test d’orientation professionnelle","labels":["Activités manuelles","Recherche","Créativité","Aide aux autres","Entrepreneuriat","Organisation"],"max":20,"note":"Pour chacun des six domaines, nous additionnons les notes de cinq activités, de 0 à 4 chacune. Plus le total est élevé, plus ces activités vous attirent. Le test ne mesure pas vos aptitudes.","readings":["Vous aimez voir un résultat tangible. Cherchez des tâches où vous pouvez assembler, tester et améliorer quelque chose avec vos propres mains.","Les questions qui n’ont pas encore de réponse claire vous attirent. Vous pourriez aimer confronter des faits et tester différentes explications.","Vous aimez trouver votre propre façon d’exprimer une idée. Cherchez des activités qui vous permettent de proposer plusieurs pistes et de mener la meilleure à son terme.","Vous aimez voir quelqu’un comprendre une notion ou acquérir une compétence grâce à votre aide. Privilégiez les activités où vous pouvez observer directement les réactions de la personne.","Vous aimez convaincre et prendre des décisions. Cherchez des postes où vous échangez souvent avec des partenaires et défendez vos idées.","Vous aimez transformer des informations dispersées en un système clair. Cherchez des tâches où la précision, l'ordre et l'attention aux détails déterminent le résultat global."]},"tp":{"kind":"pair","name":"Test de tempérament","labels":["Extraversion","Stabilité émotionnelle"],"min":1,"max":99,"percentile":true,"note":"Sur 100 personnes du groupe de référence, combien obtiendraient un score inférieur au vôtre ? Votre score en donne une estimation.","profiles":{"HH":["Sanguin","Vous animez facilement une conversation et retrouvez vite vos repères en cas d’imprévu."],"HL":["Colérique","Vous prenez volontiers les devants et réagissez vivement face à un obstacle."],"LH":["Flegmatique","Vous écoutez avant de parler et restez généralement calme face aux changements."],"LL":["Mélancolique","Vous préférez peut-être les petits groupes et repensez longtemps à un échange tendu."],"MH":["Sanguin / Flegmatique","Vous gardez généralement votre calme face aux imprévus. Selon les personnes qui vous entourent, vous prenez les devants ou vous préférez écouter."],"ML":["Colérique / Mélancolique","Vous percevez vite les tensions. Parfois, en parler vous fait du bien. À d’autres moments, vous avez besoin de prendre du recul."],"HM":["Sanguin / Colérique","Vous engagez facilement la conversation. Votre réaction face à un imprévu dépend souvent de ce qui est en jeu."],"LM":["Flegmatique / Mélancolique","Vous préférez souvent écouter avant de parler. Certains imprévus vous perturbent à peine, mais d’autres vous préoccupent plus longtemps."],"MM":["Sans type dominant","Aucun tempérament ne domine. Dans quelles situations aimez-vous prendre les devants ? Quand préférez-vous rester en retrait ?"]}},"at":{"kind":"pair","attachment":true,"name":"Test de style d’attachement","labels":["Anxiété relationnelle","Évitement de l'intimité"],"max":100,"note":"La carte reflète vos réponses au sujet d’une seule relation. À un autre moment, vous pourriez répondre autrement. Ces réponses ne permettent de déduire ni ce que ressent votre partenaire ni si vous êtes compatibles.","profiles":{"LL":["Plutôt sécure","Dans cette relation, vous gardez généralement le sentiment d’être proche de votre partenaire, même quand chacun a ses propres projets. D’après vos réponses, vous demandez et acceptez du soutien assez facilement."],"LM":["Peu d’anxiété, distance modérée","Vous voyez rarement dans une pause entre deux échanges une menace pour votre relation. Vos réponses à chaque situation permettent de mieux comprendre dans quelle mesure vous vous confiez facilement."],"LH":["Plutôt évitant","Vous doutez rarement de la solidité du couple. Pourtant, l'idée de devoir montrer à quel point vous avez besoin de soutien peut vous mettre mal à l'aise."],"ML":["Anxiété modérée, proximité facile","D’après vos réponses, vous vous confiez et acceptez du soutien assez facilement. Il est moins évident de savoir à quel point vous avez le sentiment de compter pour votre partenaire."],"MM":["Deux scores dans la zone moyenne","Aucune tendance ne ressort nettement de vos réponses. Vos scores peuvent se situer dans la moyenne si vous avez souvent choisi la réponse du milieu ou si vos réactions varient beaucoup d’une situation à l’autre."],"MH":["Anxiété modérée, évitement marqué","Vos réponses suggèrent que vous avez tendance à garder vos émotions pour vous. Pour mieux comprendre à quel point vous craignez que votre partenaire s’éloigne, examinez vos réponses à chaque situation."],"HL":["Plutôt anxieux","Vous trouvez généralement assez facile de vous rapprocher de votre partenaire et d’accepter son soutien. Si vos échanges changent, vous pouvez vite vous demander si vous comptez toujours autant pour lui."],"HM":["Anxiété élevée, distance modérée","Vos réponses suggèrent que vous vous demandez souvent à quel point vous comptez pour votre partenaire. Vous semblez modérément à l’aise pour montrer ce que vous ressentez."],"HH":["Plutôt craintif-évitant","Deux tendances ressortent de vos réponses. Vous pouvez craindre vivement que votre partenaire s’éloigne et avoir en même temps du mal à montrer à quel point cette proximité compte pour vous."]}},"today":"Que tester aujourd'hui","temperament":{"HH":["Affirmation de soi","AS","Avant d’accepter un projet, décidez quelle tâche terminer en premier."],"HL":["Affirmation de soi","AS","Avant de conclure, demandez si quelqu’un a des réserves."],"LH":["Affirmation de soi","AS","Envoyez votre proposition avant la réunion pour que vos collègues aient le temps d’y réfléchir."],"LL":["Affirmation de soi","AS","Demandez l’ordre du jour et préparez un point à soulever."],"MH":["Affirmation de soi","AS","Après votre prochaine réunion, notez à quel moment vous avez pris la parole pour la première fois et ce que vous vouliez dire. Votre avis a-t-il changé après avoir entendu celui des autres ?"],"ML":["Affirmation de soi","AS","Après votre prochaine réunion, notez à quel moment vous avez pris la parole pour la première fois et ce que vous vouliez dire. Votre avis a-t-il changé après avoir entendu celui des autres ?"],"HM":["Affirmation de soi","AS","Avant de conclure, demandez si quelqu’un a des réserves."],"LM":["Affirmation de soi","AS","Envoyez votre proposition avant la réunion pour que vos collègues aient le temps d’y réfléchir."],"MM":["Affirmation de soi","AS","Après votre prochaine réunion, notez à quel moment vous avez pris la parole pour la première fois et ce que vous vouliez dire. Votre avis a-t-il changé après avoir entendu celui des autres ?"]},"attachment":{"LL":{"example":"Après une dispute, vous pouvez encore ressentir de la colère tout en gardant confiance dans votre relation. C’est peut-être ce qui vous permet d’attendre un peu avant de reprendre la conversation.","practice":"Repensez à ce qui vous a aidé à vous réconcilier la dernière fois. Dites à votre partenaire ce que vous aimeriez refaire ensemble. Donnez un exemple précis."},"LM":{"example":"Après une journée difficile, vous aimez peut-être avoir votre partenaire près de vous, même si vous n’avez pas encore envie d’en parler. Qu’est-ce qui vous ferait le plus de bien à ce moment-là ? Discuter, rester ensemble en silence ou prendre un moment pour vous ?","practice":"La prochaine fois que vous passerez une soirée difficile, essayez de dire à votre partenaire quel soutien vous ferait le plus de bien."},"LH":{"example":"Quand un proche vous demande comment vous allez, vous répondez peut-être d’abord « tout va bien ». Demandez-vous si, après avoir répondu ainsi, vous avez toujours envie de garder vos émotions pour vous.","practice":"Si vous avez besoin de soutien, demandez à votre partenaire quelque chose de simple, sans avoir à tout raconter d’un coup."},"ML":{"example":"Quand un message habituellement chaleureux est remplacé par un simple « d'accord », une question peut surgir : tout va bien entre vous ? Votre volonté d'en parler peut s'avérer utile ici.","practice":"Essayez de commencer par un changement que vous avez remarqué, puis posez une seule question ouverte. Ainsi, votre partenaire aura la possibilité de raconter ce qui se passe."},"MM":{"example":"Comparez vos réponses pour la soirée à deux et pour la pause après une dispute. Vous est-il aussi facile de vous confier dans un moment calme qu’en plein désaccord ?","practice":"Rappelez-vous une conversation où il vous était facile d'être ouvert. Qu'est-ce qui a aidé — le temps, le lieu, les mots du partenaire ? Essayez de reproduire l'une de ces conditions."},"MH":{"example":"Après une confidence, vous avez peut-être envie de prendre un peu de recul. Demandez-vous si vous avez simplement besoin de souffler ou si vous aimeriez aussi savoir comment votre partenaire a réagi à ce que vous lui avez dit.","practice":"Si vous avez besoin d'une pause, essayez d'indiquer quand vous pourrez vous-même revenir à la conversation. Choisissez un moment qui vous convient vraiment."},"HL":{"example":"Après une dispute, attendre est parfois plus difficile que de parler. Tant que vous ne savez pas quand vous vous réconcilierez, cette pause peut vous donner l’impression que votre relation est en danger.","practice":"Si l’attente vous pèse, essayez de convenir d’un moment pour reprendre la conversation. Vous pouvez le fixer même si vous n’êtes pas encore prêts à reparler de la dispute."},"HM":{"example":"Lors d’une soirée, vous aimeriez peut-être que votre partenaire vous accorde plus d’attention. À force de chercher des explications, vous risquez d’oublier de vous demander ce dont vous avez envie sur le moment.","practice":"Demandez-vous ce qui vous ferait du bien maintenant. Si vous êtes à l’aise pour en parler, proposez quelque chose de concret à votre partenaire, par exemple une petite promenade à deux."},"HH":{"example":"Après une conversation franche, il arrive que l'on veuille à la fois entendre une réponse chaleureuse et être seul. Les deux besoins méritent attention. Ils peuvent survenir à des moments différents.","practice":"Lorsque vous vous sentez en sécurité, essayez de dire que vous tenez à garder le contact et d’expliquer quelle limite vous souhaitez poser pour le moment. Les détails peuvent attendre."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
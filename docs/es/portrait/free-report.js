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

const copy={"profiles":{"D":{"name":"Impulsor","summary":"Avanza hacia la meta de forma directa y rápida: toma la iniciativa, decide sin largas discusiones y no teme la resistencia. Le importa controlar la situación y ver resultados medibles."},"I":{"name":"Inspirador","summary":"Se gana a los demás con facilidad. Sabe transmitir su entusiasmo y convencer con sus palabras. Valora el reconocimiento y el trato cercano. Las formalidades y la rutina le cansan pronto."},"S":{"name":"Pilar","summary":"Crea estabilidad: cumple su palabra, termina lo que empieza, apoya a las personas y suaviza los conflictos. Le importan la previsibilidad, la confianza y el tiempo para acostumbrarse a los cambios."},"C":{"name":"Analista","summary":"Se guía por los hechos y por criterios claros. Antes de decidir, comprueba los datos, analiza la situación y planifica. Le importa más hacer bien el trabajo que hacerlo deprisa o causar una buena impresión."},"DI":{"name":"Pionero","summary":"Avanza con rapidez hacia sus metas y sabe cómo hacer que los demás se sumen a sus planes. Su energía y entusiasmo le ayudan a convencer. Al tomar decisiones sobre la marcha, puede pasar por alto algunos detalles o subestimar los riesgos."},"DC":{"name":"Estratega","summary":"Busca resultados de calidad y exige mucho tanto de su propio trabajo como del ajeno. Analiza cómo se relacionan las partes de un problema y necesita razones sólidas para decidir. Destaca en tareas complejas, aunque a veces su actitud puede parecer fría o demasiado crítica."},"DS":{"name":"Pragmático","summary":"Tenacidad y confiabilidad: avanza con firmeza hacia la meta, pero sin hacer ruido, y termina lo que empieza. Valora a la vez la autonomía y la estabilidad, una combinación poco común."},"ID":{"name":"Motivador","summary":"Transmite su entusiasmo por las ideas y no teme tomar la iniciativa. Sabe convencer a los demás para que se sumen a un proyecto. A veces asume más de lo que puede hacer y subestima el tiempo que requieren los detalles."},"IS":{"name":"Mentor","summary":"Calidez y cercanía: se gana a la gente, sabe apoyar y unir a las personas. Le importan las relaciones y el ambiente; los conflictos y las exigencias duras le cuestan."},"IC":{"name":"Comunicador","summary":"Elocuencia y precisión: sabe presentar de forma convincente una postura bien meditada. Combina sociabilidad con atención a los hechos, pero puede oscilar entre la espontaneidad y la cautela."},"SI":{"name":"Diplomático","summary":"Serenidad y cordialidad: crea un clima de confianza, lima asperezas y apoya al equipo. Le cuesta decir «no» y defender una decisión impopular."},"SC":{"name":"Especialista","summary":"Confiabilidad y esmero: trabaja con método, respeta las normas y lleva las cosas hasta el final sin prisas. Valora la estabilidad y las expectativas claras; los cambios bruscos y la presión le pesan."},"SD":{"name":"Ejecutor","summary":"Con calma y firmeza, termina lo que empieza sin enredarse en discusiones innecesarias. Los demás saben que pueden contar con usted a largo plazo, aunque a veces confunden su constancia con obstinación."},"CD":{"name":"Perfeccionista","summary":"Se exige tanta precisión como la que pide a los demás. Detecta enseguida los errores y no teme señalarlos. Destaca en tareas complejas que requieren conocimientos especializados, aunque a veces puede mostrar demasiada rigidez y reserva."},"CS":{"name":"Experto","summary":"Trabaja con cuidado y constancia, revisa los detalles y utiliza métodos probados. Los demás confían en su criterio, aunque la incertidumbre y los cambios rápidos pueden resultarle difíciles."},"CI":{"name":"Consultor","summary":"Sabe analizar una cuestión a fondo y explicarla con claridad. Combina la prudencia al sacar conclusiones con la facilidad para relacionarse. A veces le cuesta decidir si compartir sus hallazgos enseguida o volver a comprobarlos."}},"styles":{"D":{"strengths":["Toma decisiones con rapidez y asume la responsabilidad de ellas","No pierde el rumbo en una crisis y actúa cuando otros dudan","Se fija metas ambiciosas y las alcanza","Habla claro, sin ambigüedades"],"growth":["Impaciencia con quienes trabajan más despacio o con más cautela","Tendencia a imponer una decisión sin escuchar alternativas","Brusquedad en el trato, que los demás perciben como presión"],"traits":["Directo/a","Decidido/a","Orientado/a a resultados","Independiente","Exigente"]},"I":{"strengths":["Establece contacto con facilidad y se gana a la gente","Inspira y motiva al equipo","Genera ideas y ve oportunidades donde otros ven problemas","Mantiene el optimismo en situaciones difíciles"],"growth":["Promesas hechas en caliente que luego cuesta cumplir","Falta de atención a los detalles y los plazos","Tendencia a hablar más que a escuchar"],"traits":["Sociable","Optimista","Expresivo/a","Persuasivo/a","Espontáneo/a"]},"S":{"strengths":["Se puede contar con usted a largo plazo","Sabe escuchar y apoyar a los demás","Trabaja con paciencia y método","Une al equipo y apacigua los conflictos"],"growth":["Resistencia a los cambios, incluso a los beneficiosos","Dificultad para decir que no y defender su postura","Callar el desacuerdo para mantener la paz"],"traits":["Paciente","Confiable","Tranquilo/a","Atento/a a las personas","Constante"]},"C":{"strengths":["Alta calidad de trabajo y atención al detalle","Lógica y objetividad en las valoraciones","Capacidad de prever riesgos y planificar","Disciplina y cumplimiento de los acuerdos"],"growth":["Dificultad para cumplir los plazos por querer que todo quede perfecto","Exceso de autocrítica y de exigencia hacia los demás","Refugiarse en el análisis en lugar de actuar"],"traits":["Preciso/a","Analítico/a","Prudente","Sistemático/a","Reservado/a"]}},"flat":"Su perfil es equilibrado: ningún estilo destaca con claridad. Normalmente esto indica flexibilidad de comportamiento, aunque a veces refleja inseguridad en las respuestas. El estilo predominante se ha determinado por la puntuación más alta.","strengths":"Puntos fuertes","growth":"Áreas de mejora","bf":{"kind":"traits","name":"Big Five","labels":["Apertura a la experiencia","Responsabilidad","Extraversión","Amabilidad","Neuroticismo"],"min":1,"max":99,"percentile":true,"note":"La puntuación de cada rasgo va del 1 al 99 e indica cuántas personas de cada 100 puntúan por debajo de usted. El 50 marca el punto medio. Ningún extremo es mejor que el otro. Ambos tienen sus ventajas y sus riesgos.","readings":[{"L":"Es una persona práctica: valora lo probado, lo claro y lo útil. Las ideas abstractas y los experimentos le interesan cuando tienen una utilidad directa. Se puede contar con usted cuando hacen falta sentido común y estabilidad.","M":"Se abre a lo nuevo cuando le ve sentido, pero no busca la novedad por la novedad. Puede entusiasmarse con una idea o un libro, o trabajar con calma con un método probado, según las circunstancias.","H":"Le interesa lo nuevo: ideas, libros, lugares, puntos de vista poco comunes. Ve con facilidad las conexiones entre las cosas, le gusta entender cómo funcionan y aprecia la belleza. La rutina y el «siempre se ha hecho así» le cansan pronto; en el trabajo necesita margen para explorar."},{"L":"Se adapta a las circunstancias, cambia de planes con facilidad y prefiere evitar las normas rígidas. Eso le ayuda a improvisar, aunque puede costarle cumplir los plazos, mantener una rutina y estar pendiente de los detalles. Los recordatorios y unas pocas reglas sencillas pueden ayudarle.","M":"Cuando algo le importa, se organiza bien. En asuntos de menor importancia se permite más flexibilidad. Hace planes, pero los ajusta cuando hace falta.","H":"Cumple su palabra, planifica y termina lo que empieza. Organizarse le resulta natural y los demás confían en usted. La otra cara: le cuesta relajarse y soltar el control, y el descuido ajeno puede irritarle mucho."},{"L":"Prefiere un círculo reducido, las conversaciones profundas y el tiempo a solas para recuperar energía. No busca ser el centro de atención y suele pensar bien lo que va a decir antes de intervenir.","M":"Se encuentra a gusto tanto en compañía como a solas. Puede llevar la conversación o escuchar, según la situación y las personas.","H":"Se carga de energía con la gente y con lo que pasa a su alrededor: conoce gente con facilidad, habla mucho y toma la iniciativa. El silencio y la soledad prolongados le aburren pronto. Conviene dejar espacio también a quienes hablan menos."},{"L":"Piensa por su cuenta y expresa su opinión sin rodeos, aunque los demás discrepen. En una discusión le importa más resolver el problema que limar asperezas. Eso ayuda al negociar y tomar decisiones difíciles, aunque a veces su franqueza puede parecer brusca.","M":"Presta atención a los demás, pero también sabe mantener su postura. Ayuda con gusto, aunque no a costa de sus propios intereses.","H":"Le importan las personas y las relaciones: se pone en el lugar de los demás, ayuda, busca el acuerdo y evita la brusquedad. Es fácil trabajar con usted. El riesgo: ceder donde convendría defender lo suyo."},{"L":"Tiene estabilidad emocional: lleva la presión con calma, rara vez se angustia y se recupera rápido. La otra cara: puede subestimar un riesgo real o lo que sienten los demás.","M":"Reacciona al estrés como la mayoría de la gente: puede preocuparse o irritarse, pero normalmente recupera pronto el equilibrio.","H":"Vive el estrés con intensidad: se preocupa, duda y tarda en recuperarse de los contratiempos. Esa sensibilidad ayuda a ver los riesgos a tiempo, pero consume energía; conviene saber qué le ayuda a recuperarse y no quedarse a solas con la preocupación."}]},"career":{"kind":"interest","name":"Test de orientación vocacional","labels":["Trabajo práctico","Investigación","Creatividad","Ayuda a los demás","Emprendimiento","Organización"],"max":20,"note":"Para cada una de las seis áreas sumamos las puntuaciones de cinco actividades, de 0 a 4 puntos cada una. Cuanto mayor sea la suma, más te interesan esas actividades. El test no mide tus aptitudes.","readings":["Te gusta ver un resultado tangible. Busca tareas donde puedas armar, probar y mejorar algo con tus propias manos.","Te atraen las preguntas que aún no tienen una respuesta clara. Podría gustarte un trabajo en el que tengas que contrastar datos y poner a prueba distintas explicaciones.","Te interesa encontrar tu propia forma de expresar una idea. Busca tareas en las que puedas proponer varias opciones y desarrollar la mejor hasta darle forma definitiva.","Te importa ver que alguien entiende algo o aprende una habilidad gracias a tu ayuda. Busca trabajos en los que puedas ver de inmediato cómo responde la otra persona.","Te interesa convencer a otras personas y tomar decisiones. Busca puestos en los que puedas hablar a menudo con socios y conseguir apoyo para tus ideas.","Te gusta organizar la información dispersa para que sea fácil de entender. Busca tareas en las que la precisión, el orden y la atención al detalle sean decisivos."]},"tp":{"kind":"pair","name":"Test de temperamento","labels":["Extraversión","Estabilidad emocional"],"min":1,"max":99,"percentile":true,"note":"El número indica aproximadamente cuántas personas de cada 100 del grupo de referencia obtendrían una puntuación inferior a la suya.","profiles":{"HH":["Sanguíneo","Le resulta fácil animar una conversación y adaptarse cuando cambian los planes."],"HL":["Colérico","Suele tomar la iniciativa y reaccionar con intensidad si algo le frena."],"LH":["Flemático","Suele escuchar antes de hablar y mantiene la calma ante los cambios."],"LL":["Melancólico","Tal vez prefiera los grupos pequeños y siga pensando en una conversación tensa mucho después de que termine."],"MH":["Sanguíneo / Flemático","Suele mantener la calma ante los cambios. Según con quién esté, puede tomar la iniciativa o preferir escuchar."],"ML":["Colérico / Melancólico","Percibe enseguida la tensión. A veces le ayuda hablar de lo que pasa y otras veces prefiere pensarlo a solas."],"HM":["Sanguíneo / Colérico","Le resulta fácil iniciar una conversación. Cuando surge un contratiempo, la intensidad de su reacción depende de lo que esté en juego."],"LM":["Flemático / Melancólico","Suele escuchar antes de intervenir. Algunos cambios apenas le afectan. Asimilar otros le lleva más tiempo."],"MM":["Sin un tipo dominante","Ningún tipo predomina. Piense en qué situaciones prefiere tomar la iniciativa y en cuáles le viene mejor observar."]}},"at":{"kind":"pair","attachment":true,"name":"Test de estilo de apego","labels":["Ansiedad por la relación","Evitación de la intimidad"],"max":100,"note":"El mapa refleja tus respuestas sobre una sola relación. En otro momento podrías responder de otra manera. Estas respuestas no permiten saber qué siente tu pareja ni si hay compatibilidad entre los dos.","profiles":{"LL":["Más cerca del apego seguro","En esta relación sueles sentir que hay cercanía entre los dos, incluso cuando cada uno tiene sus propios planes. Por tus respuestas, parece que te resulta bastante fácil pedir apoyo y aceptarlo."],"LM":["Poca ansiedad, distancia moderada","Rara vez interpretas una pausa en la comunicación como una amenaza para tu relación. Tus respuestas a cada situación permiten ver con más claridad hasta qué punto te resulta fácil hablar de asuntos personales."],"LH":["Más cerca del apego evitativo","Rara vez dudas de la solidez de tu relación. Aun así, puede incomodarte la idea de mostrar cuánto apoyo necesitas."],"ML":["Ansiedad moderada y facilidad para acercarse","Por tus respuestas, parece que te resulta bastante fácil hablar de asuntos personales y aceptar apoyo. No queda tan claro hasta qué punto sientes que le importas a tu pareja."],"MM":["Ambas puntuaciones en la zona media","Ninguna de las dos tendencias en las respuestas predomina claramente. Los valores medios pueden derivarse de muchas respuestas «en parte» o de reacciones completamente diferentes ante distintos eventos."],"MH":["Ansiedad moderada, alta evitación","Tus respuestas sugieren que tiendes a guardarte lo que sientes. Para entender cuánto te preocupa que tu pareja se aleje, conviene fijarse en situaciones concretas."],"HL":["Más cerca del apego ansioso","Por lo general, te resulta fácil acercarte a tu pareja y aceptar su apoyo. Si cambia la forma en que se comunican, enseguida puedes empezar a dudar de si le importas tanto como antes."],"HM":["Ansiedad alta, distancia moderada","Tus respuestas indican que a menudo te preocupa cuánto le importas a tu pareja. Tu disposición a mostrar lo que sientes se sitúa en un nivel intermedio."],"HH":["Más cerca del apego temeroso-evitativo","Tus respuestas muestran dos tendencias. Puede preocuparte mucho que tu pareja se aleje y, al mismo tiempo, puede costarte mostrar cuánto significa para ti sentir esa cercanía."]}},"today":"Qué probar hoy","temperament":{"HH":["Asertividad","AS","Antes de aceptar otro proyecto, decida qué tarea va a terminar primero."],"HL":["Asertividad","AS","Pida una opinión crítica antes de dar por cerrado el debate."],"LH":["Asertividad","AS","Envíe su propuesta antes de la reunión para que se tenga en cuenta."],"LL":["Asertividad","AS","Pida el orden del día y prepare un punto que quiera plantear."],"MH":["Asertividad","AS","En su próxima reunión, fíjese en cuándo interviene por primera vez y en cómo cambia lo que quería decir al escuchar a los demás."],"ML":["Asertividad","AS","En su próxima reunión, fíjese en cuándo interviene por primera vez y en cómo cambia lo que quería decir al escuchar a los demás."],"HM":["Asertividad","AS","Pida una opinión crítica antes de dar por cerrado el debate."],"LM":["Asertividad","AS","Envíe su propuesta antes de la reunión para que se tenga en cuenta."],"MM":["Asertividad","AS","En su próxima reunión, fíjese en cuándo interviene por primera vez y en cómo cambia lo que quería decir al escuchar a los demás."]},"attachment":{"LL":{"example":"Después de una discusión puedes seguir sintiendo enfado y, a la vez, sentir que el vínculo sigue intacto. Quizá por eso te resulte más fácil esperar un poco antes de retomar la conversación.","practice":"Recuerda qué te ayudó a reconciliarte la última vez. Di a tu pareja una acción concreta que te gustaría repetir."},"LM":{"example":"Después de un día difícil, quizá te guste tener a tu pareja cerca aunque todavía no quieras contarle qué ha pasado. En ese momento, ¿qué prefieres? ¿Hablar, estar juntos en silencio o pasar un rato a solas?","practice":"La próxima vez que tengas una noche difícil, intenta decir qué tipo de apoyo te vendría mejor en ese momento."},"LH":{"example":"Cuando alguien cercano te pregunta cómo estás, tal vez respondas de entrada «todo bien». Después de decirlo, pregúntate si de verdad quieres afrontar lo que sientes sin compañía.","practice":"Si necesitas apoyo, pídele a tu pareja algo sencillo que no te obligue a contarlo todo de golpe."},"ML":{"example":"Si en vez del mensaje cariñoso de siempre recibes un simple «ok», quizá te preguntes si todo va bien entre ustedes. En ese momento, tener la confianza para hablar del tema puede ayudarte.","practice":"Intenta comenzar con un cambio que hayas notado, y luego haz una pregunta abierta. Así tu pareja tendrá la posibilidad de contar qué está pasando."},"MM":{"example":"Compara tus respuestas sobre la noche en pareja y la pausa después de una discusión. ¿Te resulta igual de fácil hablar de lo que sientes en un momento tranquilo que en pleno desacuerdo?","practice":"Recuerda una conversación en la que te resultó fácil abrirte. ¿Qué te ayudó en concreto? ¿El momento, el lugar o las palabras de tu pareja? Intenta repetir una de esas condiciones."},"MH":{"example":"Después de una conversación sincera quizá necesites tomar un poco de distancia. Pregúntate si solo quieres descansar o si también te gustaría saber cómo se tomó tu pareja lo que le contaste.","practice":"Si necesitas una pausa, intenta indicar cuándo podrías volver tú mismo a la conversación. Elige un tiempo que realmente te convenga."},"HL":{"example":"Esperar después de una discusión a veces resulta más difícil que la propia discusión. Mientras no está claro cuándo se reconcitarán, la pausa puede parecer un signo de que la relación está en peligro.","practice":"Si te cuesta esperar, intenta acordar con tu pareja cuándo volverán a hablar. Pueden fijar un momento aunque todavía no se sientan en condiciones de hablar de la discusión."},"HM":{"example":"En una fiesta puedes echar de menos la atención de tu pareja. En ese momento es fácil perderse en suposiciones y olvidar una pregunta más sencilla. ¿Qué te apetece ahora mismo?","practice":"Intenta identificar para ti una necesidad concreta. Si te sientes a gusto, propón un pequeño paso que podría ayudarte a cubrirla."},"HH":{"example":"Después de una conversación franca, a veces se desea simultáneamente escuchar una respuesta cálida y estar solo. Ambas necesidades merecen atención. Pueden surgir en momentos diferentes.","practice":"Cuando te sientas seguro, intenta nombrar el deseo de mantener el contacto y el límite que te importa ahora. Los detalles se pueden dejar para después."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
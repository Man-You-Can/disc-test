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

const copy={"profiles":{"D":{"name":"Macher","summary":"Sie steuern direkt und schnell auf das Ziel zu: Sie gehen voran, entscheiden ohne lange Diskussionen und scheuen keinen Widerstand. Ihnen ist es wichtig, die Situation im Griff zu haben und messbare Ergebnisse zu sehen."},"I":{"name":"Impulsgeber","summary":"Sie knüpfen leicht Kontakte und gewinnen andere mit Ihrer Begeisterung und Überzeugungskraft für Ihre Ziele. Anerkennung und ein lebendiger Austausch sind Ihnen wichtig. Formalitäten und Routine ermüden Sie schnell."},"S":{"name":"Anker","summary":"Sie geben anderen Halt, halten Ihr Wort, bringen Aufgaben zu Ende und entschärfen Konflikte. Vertrauen und Planbarkeit sind Ihnen wichtig. Bei Veränderungen brauchen Sie Zeit, um sich umzustellen."},"C":{"name":"Analytiker","summary":"Sie stützen sich auf Fakten und Standards: Sie prüfen, analysieren, planen und mögen keine übereilten Entscheidungen. Ihnen sind Qualität und Richtigkeit wichtiger als Tempo und äußere Wirkung."},"DI":{"name":"Pionier","summary":"Sie verbinden Tatendrang mit Charme, kommen zügig ans Ziel und verstehen es, andere mitzureißen. Sie überzeugen andere mit Ihrer Begeisterung. Wenn Sie schnell entscheiden, können Sie dabei Details übersehen und Risiken unterschätzen."},"DC":{"name":"Stratege","summary":"Sie stellen hohe Ansprüche an Ihre eigene Arbeit und an die anderer. Sie erkennen Zusammenhänge und wollen gute Gründe für eine Entscheidung haben. Komplexe Aufgaben liegen Ihnen, doch auf andere können Sie kühl und überkritisch wirken."},"DS":{"name":"Praktiker","summary":"Beharrlich und verlässlich gehen Sie auf Ihr Ziel zu, aber ohne viel Aufhebens, und bringen Begonnenes zu Ende. Sie schätzen Eigenständigkeit und Stabilität gleichermaßen – eine seltene Kombination."},"ID":{"name":"Motivator","summary":"Sie ergreifen gern die Initiative und können andere für Ihre Ideen und Ziele begeistern. Dabei überschätzen Sie manchmal Ihre Kräfte und unterschätzen den Aufwand, den die Details mit sich bringen."},"IS":{"name":"Mentor","summary":"Mit Wärme und Anteilnahme gewinnen Sie Menschen für sich, können sie unterstützen und zusammenbringen. Beziehungen und Atmosphäre sind Ihnen wichtig, Konflikte und harte Forderungen fallen Ihnen schwer."},"IC":{"name":"Kommunikator","summary":"Sie vertreten Ihre gut durchdachten Standpunkte wortgewandt und überzeugend. Dabei verbinden Sie Kontaktfreude mit einem Blick für Fakten. Manchmal schwanken Sie zwischen Spontaneität und Vorsicht."},"SI":{"name":"Diplomat","summary":"Ruhig und freundlich schaffen Sie eine Atmosphäre des Vertrauens, glätten die Wogen und unterstützen das Team. Nein zu sagen und eine unpopuläre Entscheidung zu vertreten, fällt Ihnen schwer."},"SC":{"name":"Spezialist","summary":"Sie arbeiten verlässlich, sorgfältig und methodisch, halten sich an Regeln und bringen Aufgaben ohne Hast zu Ende. Sie schätzen Stabilität und klare Erwartungen; abrupte Veränderungen und Druck belasten Sie."},"SD":{"name":"Umsetzer","summary":"Mit Ausdauer und Geduld führen Sie Dinge ruhig, aber bestimmt zum Ergebnis, ohne sich in überflüssigen Diskussionen zu verlieren. Auf lange Sicht sind Sie verlässlich, auch wenn Sie nach außen stur wirken können."},"CD":{"name":"Perfektionist","summary":"Mit hohen Standards und viel Willenskraft verlangen Sie Genauigkeit von sich und anderen, erkennen Fehler schnell und scheuen sich nicht, sie anzusprechen. Bei anspruchsvollen Fachaufgaben sind Sie stark, können aber zu streng und verschlossen wirken."},"CS":{"name":"Experte","summary":"Sie arbeiten sorgfältig und überlegt, prüfen Details und setzen auf bewährte Methoden. Auf Ihre Fachkenntnis ist Verlass. Unsicherheit und rasche Veränderungen können Ihnen allerdings zu schaffen machen."},"CI":{"name":"Berater","summary":"Sie gehen komplexen Fragen auf den Grund und erklären sie verständlich. Dabei verbinden Sie ein vorsichtiges Urteil mit einem sicheren Gespür für den Umgang mit Menschen. Manchmal zögern Sie, weil Sie Ihre Ergebnisse vor der Weitergabe noch einmal prüfen möchten."}},"styles":{"D":{"strengths":["Sie entscheiden schnell und übernehmen die Verantwortung dafür","Sie verlieren in der Krise nicht den Kopf und handeln, wenn andere zögern","Sie setzen sich ehrgeizige Ziele und erreichen sie","Sie sprechen Klartext, ohne Doppeldeutigkeiten"],"growth":["Ungeduld gegenüber Menschen, die langsamer oder vorsichtiger arbeiten","Die Neigung, Entscheidungen durchzusetzen, ohne sich andere Vorschläge anzuhören","Schroffheit im Umgang, die andere als Druck empfinden"],"traits":["Direkt","Entschlossen","Ergebnisorientiert","Unabhängig","Anspruchsvoll"]},"I":{"strengths":["Sie knüpfen leicht Kontakte und gewinnen Menschen für sich","Sie begeistern und motivieren das Team","Sie entwickeln Ideen und sehen Chancen, wo andere Probleme sehen","Sie bleiben auch in schwierigen Situationen optimistisch"],"growth":["Versprechen im Überschwang, die sich später schwer halten lassen","Zu wenig Aufmerksamkeit für Details und Termine","Neigung, mehr zu reden als zuzuhören"],"traits":["Gesellig","Optimistisch","Ausdrucksstark","Überzeugend","Spontan"]},"S":{"strengths":["Auf Sie ist auch langfristig Verlass","Sie können zuhören und andere unterstützen","Sie arbeiten geduldig und methodisch","Sie halten das Team zusammen und entschärfen Konflikte"],"growth":["Widerstand gegen Veränderungen, auch gegen sinnvolle","Schwierigkeiten, Nein zu sagen und die eigene Position zu vertreten","Widerspruch herunterschlucken, um den Frieden zu wahren"],"traits":["Geduldig","Zuverlässig","Ruhig","Einfühlsam","Beständig"]},"C":{"strengths":["Hohe Arbeitsqualität und Blick fürs Detail","Logik und Objektivität im Urteil","Fähigkeit, Risiken zu durchdenken und vorauszuplanen","Disziplin und das Einhalten von Vereinbarungen"],"growth":["Die Gefahr, vor lauter Perfektionismus Fristen zu verpassen","Übermäßige Kritik an sich selbst und anderen","Die Neigung, immer weiter zu analysieren und das Handeln aufzuschieben"],"traits":["Präzise","Analytisch","Vorsichtig","Systematisch","Zurückhaltend"]}},"flat":"Ihr Profil ist ausgeglichen: Kein Stil tritt deutlich hervor. Meist bedeutet das Flexibilität im Verhalten, manchmal aber auch Unsicherheit beim Antworten. Der Hauptstil wurde nach dem höchsten Wert bestimmt.","strengths":"Stärken","growth":"Entwicklungsfelder","bf":{"kind":"traits","name":"Big Five","labels":["Offenheit für Erfahrungen","Gewissenhaftigkeit","Extraversion","Verträglichkeit","Neurotizismus"],"min":1,"max":99,"percentile":true,"note":"Für jedes Merkmal erhalten Sie einen Wert zwischen 1 und 99. Er gibt an, wie viele von 100 Menschen einen niedrigeren Wert haben als Sie. 50 liegt genau in der Mitte. Hohe und niedrige Werte sind gleichwertig. Beide Enden der Skala haben ihre Stärken und Risiken.","readings":[{"L":"Sie sind praktisch veranlagt: Sie schätzen Bewährtes, Verständliches und Nützliches. Abstrakte Überlegungen und Experimente interessieren Sie, wenn sie einen direkten Nutzen haben. Dafür kann man sich auf Sie verlassen, wo gesunder Menschenverstand und Beständigkeit gefragt sind.","M":"Sie lassen sich gern auf Neues ein, wenn Sie darin einen Sinn sehen. Manchmal vertiefen Sie sich in ein Buch oder eine neue Idee. In anderen Situationen bleiben Sie lieber bei einer bewährten Methode.","H":"Neues reizt Sie: Ideen, Bücher, Orte, ungewöhnliche Sichtweisen. Sie erkennen leicht Zusammenhänge, wollen verstehen, wie etwas funktioniert, und haben einen Sinn für Schönheit. Routine und „Das macht man so“ ermüden Sie schnell – bei der Arbeit brauchen Sie Raum zum Ausprobieren."},{"L":"Sie handeln flexibel und nach Gefühl, passen Pläne schnell an und mögen keine starren Vorgaben. Das hilft Ihnen beim Improvisieren. Schwerer fällt es Ihnen, Fristen einzuhalten, Routineaufgaben zu erledigen und auf Details zu achten. Erinnerungen von außen und einfache Regeln, die Sie sich selbst setzen, können helfen.","M":"Wenn es darauf ankommt, gehen Sie gut organisiert vor. Bei weniger wichtigen Dingen lassen Sie sich mehr Spielraum. Sie machen Pläne, passen sie aber bei Bedarf an.","H":"Sie halten Wort, planen und bringen Begonnenes zu Ende. Sie organisieren Ihre Arbeit wie selbstverständlich, und andere verlassen sich auf Sie. Allerdings fällt es Ihnen schwer, abzuschalten und Kontrolle abzugeben. Wenn andere nachlässig sind, kann Sie das sehr ärgern."},{"L":"Sie gehen sparsam mit Ihrer Energie um: Sie bevorzugen einen kleinen Kreis, tiefe Gespräche und Zeit für sich. Sie drängen nicht in den Mittelpunkt und haben es nicht eilig, das Wort zu ergreifen – dafür denken Sie nach, bevor Sie sprechen.","M":"Sie fühlen sich in Gesellschaft ebenso wohl wie allein. Je nach Situation und Gesprächspartner können Sie das Gespräch führen oder zuhören.","H":"Menschen und Ereignisse geben Ihnen Energie: Sie lernen leicht Leute kennen, reden viel und ergreifen die Initiative. Lange Stille und Alleinsein werden Ihnen schnell zu viel. Lassen Sie auch den Leiseren Raum."},{"L":"Sie sagen offen, was Sie denken, scheuen keine Auseinandersetzung und stellen die Sache über die Gefühle anderer. Das hilft Ihnen bei Verhandlungen und schwierigen Entscheidungen. Im persönlichen Umgang kann Ihre Direktheit allerdings schroff wirken.","M":"Sie achten auf andere, können sich aber auch durchsetzen. Sie helfen gern, aber nicht auf eigene Kosten.","H":"Menschen und Beziehungen sind Ihnen wichtig. Sie zeigen Mitgefühl, helfen gern und suchen nach gemeinsamen Lösungen. Auch bei Meinungsverschiedenheiten achten Sie auf Ihren Ton. Mit Ihnen lässt es sich gut zusammenarbeiten. Manchmal geben Sie allerdings nach, obwohl es besser wäre, für sich einzustehen."},{"L":"Sie sind emotional stabil: Sie halten Druck gelassen aus, sorgen sich selten und erholen sich schnell. Die Kehrseite: Echte Risiken oder die Sorgen anderer lassen sich so leicht unterschätzen.","M":"Sie reagieren auf Stress wie die meisten Menschen: Sie können sich sorgen und ärgern, finden aber meist schnell ins Gleichgewicht zurück.","H":"Sie spüren Stress deutlich. Sie machen sich Sorgen, zweifeln und brauchen lange, um belastende Erlebnisse zu verarbeiten. Diese Empfindsamkeit hilft Ihnen, Risiken früh zu erkennen, kostet aber Kraft. Finden Sie heraus, was Ihnen guttut, und sprechen Sie mit jemandem über Ihre Sorgen."}]},"career":{"kind":"interest","name":"Berufsorientierungstest","labels":["Praktisches Arbeiten","Forschung","Kreativität","Anderen helfen","Unternehmertum","Organisation"],"max":20,"note":"Für jeden der sechs Bereiche addieren wir die Bewertungen von fünf Tätigkeiten mit jeweils 0 bis 4 Punkten. Eine höhere Summe spricht für mehr Interesse. Der Test misst keine Fähigkeiten.","readings":["Sie sehen gern ein greifbares Ergebnis. Suchen Sie nach Aufgaben, bei denen Sie etwas selbst bauen, testen und verbessern können.","Sie faszinieren Fragen, auf denen es noch keine eindeutige Antwort gibt. Ihnen mag eine Arbeit gefallen, bei der Fakten verglichen und Erklärungen geprüft werden müssen.","Es interessiert Sie, Ihren eigenen Weg zu finden, um eine Idee auszudrücken. Achten Sie auf Aufgaben, bei denen mehrere Varianten vorgeschlagen und die beste zu einem fertigen Werk weiterentwickelt werden kann.","Es ist wichtig zu sehen, wie andere durch Ihre Beteiligung etwas verstehen oder eine neue Fähigkeit erlernen. Achten Sie auf die Arbeit mit direktem Feedback.","Es interessiert Sie, Menschen zu überzeugen und Entscheidungen zu treffen. Schauen Sie sich Berufe an, in denen viel mit Partnern kommuniziert wird und eigene Ideen vorangetrieben werden.","Sie mögen es, unzusammenhängende Informationen in ein verständliches System zu verwandeln. Suchen Sie nach Aufgaben, bei denen Genauigkeit, durchdachter Ordnungssinn und Detailorientierung den Gesamterfolg bestimmen."]},"tp":{"kind":"pair","name":"Temperamentstest","labels":["Extraversion","Emotionale Stabilität"],"min":1,"max":99,"percentile":true,"note":"Die Zahl zeigt, wie viele von 100 Menschen einen niedrigeren Wert haben.","profiles":{"HH":["Sanguiniker","Sie bringen Gespräche leicht in Gang und finden sich bei Planänderungen schnell zurecht."],"HL":["Choleriker","Sie ergreifen oft die Initiative und reagieren intensiv, wenn etwas Ihren Plan durchkreuzt."],"LH":["Phlegmatiker","Sie hören meist erst zu und bleiben bei Veränderungen gelassen."],"LL":["Melancholiker","Vielleicht fühlen Sie sich in kleinen Gruppen besonders wohl. Angespannte Gespräche beschäftigen Sie oft noch eine Weile."],"MH":["Sanguiniker / Phlegmatiker","Sie bleiben bei Veränderungen meist gelassen. Ob Sie die Initiative ergreifen oder erst zuhören, hängt oft von der Runde ab."],"ML":["Choleriker / Melancholiker","Sie spüren Spannungen schnell. Manchmal hilft es Ihnen, darüber zu reden, manchmal brauchen Sie erst Zeit für sich."],"HM":["Sanguiniker / Choleriker","Sie kommen leicht mit anderen ins Gespräch. Wie stark Sie auf einen Rückschlag reagieren, hängt davon ab, was für Sie auf dem Spiel steht."],"LM":["Phlegmatiker / Melancholiker","Sie hören meist erst zu. Manche Veränderungen nehmen Sie gelassen hin, andere beschäftigen Sie länger."],"MM":["Kein vorherrschender Typ","Bei Ihnen überwiegt kein einzelner Typ. Wann übernehmen Sie gern die Führung, wann beobachten Sie lieber erst einmal?"]}},"at":{"kind":"pair","attachment":true,"name":"Bindungstyp-Test","labels":["Verlustangst in der Beziehung","Vermeidung von Nähe"],"max":100,"note":"Die Karte beschreibt Ihre Antworten zu einer Beziehung. Zu einem anderen Zeitpunkt können sie sich unterscheiden. Daraus lässt sich nicht über die Gefühle des Partners oder die Kompatibilität des Paares urteilen.","profiles":{"LL":["Eher sicher gebunden","In dieser Beziehung fühlen Sie sich Ihrem Partner meist auch dann nahe, wenn Sie beide eigene Pläne haben. Ihren Antworten zufolge fällt es Ihnen recht leicht, um Unterstützung zu bitten und sie anzunehmen."],"LM":["Wenig Angst, mäßige Distanz","Sie nehmen eine Pause in der Kommunikation selten als Bedrohung der Beziehung wahr. Wie leicht es Ihnen fällt, persönliche Dinge zu teilen, zeigt sich besser in einzelnen Antworten."],"LH":["Eher vermeidend gebunden","Sie zweifeln selten an der Stabilität der Beziehung. Gleichzeitig kann der Gedanke, dass Sie zeigen müssen, wie sehr Sie Unterstützung benötigen, Unbehagen auslösen."],"ML":["Mäßige Angst, Nähe fällt leicht","Ihren Antworten zufolge fällt es Ihnen recht leicht, über Persönliches zu sprechen und Unterstützung anzunehmen. Weniger klar ist, wie sicher Sie sich der Gefühle Ihres Partners sind."],"MM":["Beide Werte im mittleren Bereich","In Ihren Antworten überwiegt keine der beiden Tendenzen eindeutig. Mittlere Werte können entstehen, wenn Sie oft „Trifft teilweise zu“ wählen oder wenn Sie auf verschiedene Situationen sehr unterschiedlich reagieren."],"MH":["Mäßige Angst, starke Vermeidung","Ihre Antworten deuten darauf hin, dass Sie Ihre Gefühle eher für sich behalten. Wie sehr Sie befürchten, dass sich Ihr Partner von Ihnen entfernt, lässt sich an einzelnen Situationen besser erkennen."],"HL":["Eher ängstlich gebunden","Meist fällt es Ihnen leicht, Nähe zuzulassen und Unterstützung anzunehmen. Verändert sich der vertraute Austausch, zweifeln Sie vielleicht schnell daran, ob Sie Ihrem Partner noch genauso wichtig sind wie früher."],"HM":["Starke Angst, mäßige Distanz","In den Antworten kommt häufig die Sorge zum Ausdruck, wie wichtig man dem Partner ist. Die Bereitschaft, eigene Gefühle zu zeigen, ist moderat."],"HH":["Eher ängstlich-vermeidend gebunden","In Ihren Antworten zeigen sich zwei Tendenzen. Sie machen sich vielleicht große Sorgen, dass sich Ihr Partner von Ihnen entfernt. Zugleich kann es Ihnen schwerfallen zu zeigen, wie viel Ihnen Nähe bedeutet."]}},"today":"Was Sie heute ausprobieren können","temperament":{"HH":["Durchsetzungsvermögen","AS","Legen Sie vor einer neuen Zusage fest, welche Aufgabe Sie zuerst abschließen."],"HL":["Durchsetzungsvermögen","AS","Fragen Sie vor einer Entscheidung, welche Bedenken es noch gibt."],"LH":["Durchsetzungsvermögen","AS","Verschicken Sie Ihren Vorschlag vor der Besprechung, damit er Gehör findet."],"LL":["Durchsetzungsvermögen","AS","Bitten Sie um die Tagesordnung und bereiten Sie einen Beitrag vor."],"MH":["Durchsetzungsvermögen","AS","Notieren Sie nach der nächsten Besprechung, wann Sie gesprochen haben und wie die Beiträge der anderen Ihre Sicht verändert haben."],"ML":["Durchsetzungsvermögen","AS","Notieren Sie nach der nächsten Besprechung, wann Sie gesprochen haben und wie die Beiträge der anderen Ihre Sicht verändert haben."],"HM":["Durchsetzungsvermögen","AS","Fragen Sie vor einer Entscheidung, welche Bedenken es noch gibt."],"LM":["Durchsetzungsvermögen","AS","Verschicken Sie Ihren Vorschlag vor der Besprechung, damit er Gehör findet."],"MM":["Durchsetzungsvermögen","AS","Notieren Sie nach der nächsten Besprechung, wann Sie gesprochen haben und wie die Beiträge der anderen Ihre Sicht verändert haben."]},"attachment":{"LL":{"example":"Nach einem Streit kann man noch wütend sein und sich trotzdem verbunden fühlen. Vielleicht fällt es Ihnen deshalb leichter, sich mit dem nächsten Gespräch Zeit zu lassen.","practice":"Denken Sie daran, was Ihnen beim Versöhnen in letzter Zeit geholfen hat. Nennen Sie Ihrem Partner eine konkrete Handlung, die Sie wiederholen möchten."},"LM":{"example":"Vielleicht tut es Ihnen nach einem schweren Tag gut, Ihren Partner bei sich zu haben, auch wenn Sie noch nicht darüber sprechen möchten. Was wäre Ihnen dann am liebsten – ein Gespräch, stille Gesellschaft oder Zeit für sich?","practice":"Versuchen Sie am nächsten schwierigen Abend zu sagen, welche Unterstützung Ihnen gerade am meisten helfen würde."},"LH":{"example":"Wenn jemand, der Ihnen nahesteht, fragt, wie es Ihnen geht, lautet Ihre erste Antwort vielleicht „Alles in Ordnung“. Achten Sie darauf, ob Sie danach wirklich immer mit Ihren Gefühlen allein bleiben möchten.","practice":"Wenn Sie Anteilnahme wünschen, wählen Sie eine kleine Bitte, bei der nicht alles auf einmal erzählt werden muss."},"ML":{"example":"Kommt statt einer herzlichen Nachricht nur ein kurzes „Okay“, fragen Sie sich vielleicht, ob zwischen Ihnen alles in Ordnung ist. Dann kann es helfen, dass Sie bereit sind, das anzusprechen.","practice":"Versuchen Sie, mit einer Veränderung zu beginnen, die Sie bemerkt haben, und dann eine offene Frage zu stellen. So hat der Partner die Möglichkeit, zu erzählen, was passiert."},"MM":{"example":"Vergleichen Sie Ihre Antworten zum Abend zu zweit und zur Pause nach einem Streit. Fällt es Ihnen in einem ruhigen Moment genauso leicht, über Persönliches zu sprechen, wie mitten in einer Auseinandersetzung?","practice":"Denken Sie an ein Gespräch, in dem es Ihnen leichtfiel, sich zu öffnen. Was hat Ihnen dabei geholfen – der Zeitpunkt, der Ort oder die Worte Ihres Partners? Versuchen Sie, eine dieser Bedingungen wieder zu schaffen."},"MH":{"example":"Nach einem offenen Gespräch möchten Sie sich vielleicht zurückziehen. Fragen Sie sich, ob Sie nur kurz durchatmen oder auch erfahren möchten, wie Ihr Partner das Gesagte aufgenommen hat.","practice":"Wenn Sie eine Pause benötigen, versuchen Sie, zu benennen, wann Sie selbst wieder zum Gespräch zurückkehren können. Wählen Sie eine Zeit, die Ihnen wirklich passt."},"HL":{"example":"Nach einem Streit fällt das Warten manchmal schwerer als das Gespräch selbst. Solange unklar ist, wann Sie sich versöhnen, kann die Pause wie ein Zeichen dafür wirken, dass die Beziehung in Gefahr ist.","practice":"Wenn Ihnen das Warten schwerfällt, vereinbaren Sie, wann Sie weiterreden. Einen Zeitpunkt können Sie auch dann festlegen, wenn Sie beide noch nicht bereit sind, über den Streit selbst zu sprechen."},"HM":{"example":"Auf einer Party fehlt Ihnen vielleicht die Aufmerksamkeit Ihres Partners. Dann können Sie sich leicht in Vermutungen verlieren und eine einfachere Frage übersehen – was wünschen Sie sich gerade?","practice":"Benennen Sie für sich ein konkretes Bedürfnis. Wenn Sie sich damit wohlfühlen, schlagen Sie einen kleinen Schritt vor, der helfen könnte, dieses Bedürfnis zu erfüllen."},"HH":{"example":"Nach einem offenen Gespräch wünschen Sie sich vielleicht zugleich eine liebevolle Reaktion und etwas Zeit für sich. Beide Bedürfnisse verdienen Beachtung. Sie können auch zu unterschiedlichen Zeiten auftreten.","practice":"Wenn Sie sich sicher fühlen, versuchen Sie, das Verlangen nach Kontakt und die Grenze zu benennen, die Ihnen gerade wichtig sind. Details können später besprochen werden."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
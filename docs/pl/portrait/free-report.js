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

const copy={"profiles":{"D":{"name":"Zdobywca","summary":"Zmierzasz do celu szybko i najkrótszą drogą: przejmujesz inicjatywę, podejmujesz decyzje bez długich dyskusji i nie boisz się oporu. Ważne są dla ciebie kontrola nad sytuacją i mierzalne wyniki."},"I":{"name":"Inspirator","summary":"Łatwo nawiązujesz znajomości, zarażasz innych entuzjazmem i potrafisz ich przekonać do swoich pomysłów. Cenisz uznanie i bezpośredni kontakt z ludźmi. Formalności i rutyna szybko cię męczą."},"S":{"name":"Ostoja","summary":"Wnosisz stabilność: dotrzymujesz słowa, doprowadzasz sprawy do końca, wspierasz ludzi i łagodzisz konflikty. Ważne są dla ciebie przewidywalność, zaufanie i czas na oswojenie się ze zmianami."},"C":{"name":"Analityk","summary":"Opierasz się na faktach i standardach: sprawdzasz, analizujesz, planujesz i nie lubisz pochopnych decyzji. Jakość i poprawność są dla ciebie ważniejsze niż szybkość i efektowność."},"DI":{"name":"Pionier","summary":"Dzięki przebojowości i urokowi osobistemu szybko zdobywasz poparcie dla swoich pomysłów. Potrafisz porwać innych za sobą. Podejmując decyzje w biegu, możesz przeoczyć szczegóły i nie doszacować ryzyka."},"DC":{"name":"Strateg","summary":"Osiągasz wyniki dzięki jakości: dużo wymagasz od siebie i innych, myślisz systemowo i nie podejmujesz decyzji bez argumentów. Dobrze radzisz sobie ze złożonymi zadaniami, ale możesz sprawiać wrażenie osoby chłodnej i zbyt krytycznej."},"DS":{"name":"Praktyk","summary":"Można na tobie polegać. Wytrwale dążysz do celu i bez zbędnego rozgłosu doprowadzasz sprawy do końca. Liczą się dla ciebie zarówno samodzielność, jak i stabilność."},"ID":{"name":"Motywator","summary":"Masz dużo energii i siłę przebicia. Chętnie przejmujesz inicjatywę i łatwo przekonujesz innych do swoich pomysłów. Czasem przeceniasz własne siły i pomijasz ważne szczegóły."},"IS":{"name":"Mentor","summary":"Ciepłem i życzliwością zjednujesz sobie ludzi. Potrafisz ich wspierać i jednoczyć. Zależy ci na dobrych relacjach i przyjaznej atmosferze, dlatego trudno ci stawiać wysokie wymagania i mierzyć się z konfliktami."},"IC":{"name":"Prezenter","summary":"Łączysz elokwencję z dokładnością: umiesz przekonująco przedstawić dobrze przemyślane stanowisko. Łączysz towarzyskość z dbałością o fakty, ale zdarza ci się wahać między spontanicznością a ostrożnością."},"SI":{"name":"Dyplomata","summary":"Wnosisz spokój i życzliwość: tworzysz atmosferę zaufania, łagodzisz napięcia i wspierasz zespół. Trudno ci mówić „nie” i bronić niepopularnej decyzji."},"SC":{"name":"Specjalista","summary":"Stawiasz na niezawodność i staranność: pracujesz metodycznie, przestrzegasz zasad i doprowadzasz sprawy do końca bez pośpiechu. Cenisz stabilność i jasne oczekiwania, a gwałtowne zmiany i presję znosisz z trudem."},"SD":{"name":"Realizator","summary":"Cierpliwie i konsekwentnie dążysz do celu, nie tracąc czasu na zbędne dyskusje. Można na tobie polegać nawet przy długich projektach, choć inni mogą odbierać twoją wytrwałość jako upór."},"CD":{"name":"Perfekcjonista","summary":"Masz wysokie standardy i silną wolę: wymagasz dokładności od siebie i innych, szybko dostrzegasz błędy i nie boisz się ich wskazać. Dobrze radzisz sobie ze złożonymi zadaniami eksperckimi, ale zdarza ci się przesadzać z surowością i zamykać się w sobie."},"CS":{"name":"Ekspert","summary":"Pracujesz z namysłem, dbasz o szczegóły i polegasz na sprawdzonych metodach. Inni cenią twoją fachowość i rzetelność. Trudno ci odnaleźć się w niepewnych warunkach i szybko dostosować się do zmian."},"CI":{"name":"Doradca","summary":"Potrafisz zgłębić temat i przystępnie wyjaśnić go innym. Swobodnie rozmawiasz z ludźmi, choć ostrożnie wyciągasz wnioski. Czasami wahasz się, czy podzielić się pomysłem od razu, czy najpierw jeszcze raz wszystko sprawdzić."}},"styles":{"D":{"strengths":["Szybko podejmujesz decyzje i bierzesz za nie odpowiedzialność","Nie tracisz głowy w kryzysie i działasz, gdy inni się wahają","Stawiasz sobie ambitne cele i je osiągasz","Mówisz wprost, bez niedomówień"],"growth":["Niecierpliwość wobec osób, które pracują wolniej lub ostrożniej","Skłonność do forsowania własnego rozwiązania bez wysłuchania innych propozycji","Ostry ton w rozmowie, który inni odbierają jako presję"],"traits":["Bezpośredniość","Stanowczość","Nastawienie na wyniki","Niezależność","Wysokie wymagania"]},"I":{"strengths":["Łatwo nawiązujesz kontakt i zjednujesz sobie ludzi","Inspirujesz i motywujesz zespół","Sypiesz pomysłami i dostrzegasz szanse tam, gdzie inni widzą problemy","Zachowujesz optymizm w trudnych sytuacjach"],"growth":["Składane pod wpływem emocji obietnice, które potem trudno spełnić","Zbyt mała dbałość o szczegóły i terminy","Skłonność, by więcej mówić niż słuchać"],"traits":["Towarzyskość","Optymizm","Ekspresyjność","Siła przekonywania","Spontaniczność"]},"S":{"strengths":["Można na tobie polegać na dłuższą metę","Umiesz słuchać i wspierać innych","Pracujesz cierpliwie i metodycznie","Spajasz zespół i łagodzisz konflikty"],"growth":["Opór wobec zmian, nawet korzystnych","Trudność w odmawianiu i obronie własnego stanowiska","Przemilczanie sprzeciwu dla świętego spokoju"],"traits":["Cierpliwość","Niezawodność","Spokój","Uważność na ludzi","Konsekwencja"]},"C":{"strengths":["Dbasz o wysoką jakość pracy i zwracasz uwagę na szczegóły","Myślisz logicznie i obiektywnie oceniasz sytuację","Potrafisz ocenić ryzyko i zaplanować pracę","Pracujesz systematycznie i dotrzymujesz ustaleń"],"growth":["Perfekcjonizm i odkładanie zakończenia pracy w pogoni za ideałem","Nadmierny krytycyzm wobec siebie i innych","Ucieczka w analizę zamiast działania"],"traits":["Dokładność","Analityczne myślenie","Ostrożność","Systematyczność","Powściągliwość"]}},"flat":"Profil jest zrównoważony: żaden styl nie wybija się wyraźnie. Zwykle oznacza to elastyczność zachowania, ale czasem świadczy o niepewności przy udzielaniu odpowiedzi. Styl wiodący określono na podstawie najwyższej wartości.","strengths":"Mocne strony","growth":"Obszary rozwoju","bf":{"kind":"traits","name":"Wielka Piątka","labels":["Otwartość na doświadczenie","Sumienność","Ekstrawersja","Ugodowość","Neurotyczność"],"min":1,"max":99,"percentile":true,"note":"Liczba od 1 do 99 przy każdej cesze pokazuje, ile osób na 100 uzyskuje niższy wynik niż ty. Środek skali to 50. Zarówno wysoki, jak i niski wynik może oznaczać pewne atuty i wiązać się z trudnościami.","readings":[{"L":"Stawiasz na praktykę: cenisz to, co sprawdzone, zrozumiałe i użyteczne. Abstrakcyjne rozważania i eksperymenty interesują cię wtedy, gdy wynika z nich konkretny pożytek. Za to można na tobie polegać tam, gdzie potrzeba zdrowego rozsądku i stabilności.","M":"Chętnie próbujesz nowych rzeczy, gdy widzisz w tym sens. Potrafisz zachwycić się pomysłem albo wciągnąć się w lekturę, ale równie dobrze odnajdujesz się w pracy według sprawdzonych metod.","H":"Ciekawi cię to, co nowe: idee, książki, miejsca, nietypowe poglądy. Łatwo dostrzegasz powiązania, lubisz rozumieć, jak coś działa, i cenisz piękno. Rutyna i „tak się przyjęło” szybko cię męczą – w pracy potrzebujesz miejsca na poszukiwania."},{"L":"Łatwo zmieniasz plany i często działasz pod wpływem chwili. Nie lubisz sztywnych ram, więc dobrze radzisz sobie z improwizacją. Trudniej ci pilnować terminów i szczegółów przy rutynowych zadaniach. Pomagają przypomnienia i proste zasady, które ustalasz dla siebie.","M":"Kiedy sprawa jest ważna, potrafisz się zmobilizować. W innych sytuacjach dajesz sobie więcej swobody. Planujesz, ale nie trzymasz się planu za wszelką cenę.","H":"Dotrzymujesz słowa, planujesz i kończysz to, co zaczynasz. Porządek w sprawach przychodzi ci naturalnie, inni na tobie polegają. Druga strona medalu: trudno ci odpuścić i oddać kontrolę, a cudza niedbałość potrafi mocno irytować."},{"L":"Oszczędzasz energię: wolisz wąskie grono, głębokie rozmowy i czas dla siebie. Nie zabiegasz o miejsce w centrum uwagi i nie spieszysz się z zabieraniem głosu – za to przemyślisz sprawę, zanim coś powiesz.","M":"Dobrze czujesz się zarówno wśród ludzi, jak i w samotności. W zależności od sytuacji i rozmówców możesz prowadzić rozmowę albo po prostu słuchać.","H":"Spotkania z ludźmi i nowe wydarzenia dodają ci energii. Łatwo nawiązujesz znajomości, dużo mówisz i przejmujesz inicjatywę. Dłuższa cisza i samotność szybko cię nużą. Warto też dać dojść do głosu tym, którzy mówią ciszej."},{"L":"Cenisz niezależność, mówisz wprost, co myślisz, i nie boisz się sporu. Nieraz ważniejsze jest dla ciebie rozwiązanie problemu niż załagodzenie napięcia. To pomaga w negocjacjach i przy trudnych decyzjach, choć inni mogą odebrać twoją bezpośredniość jako szorstkość.","M":"Zwracasz uwagę na ludzi, ale potrafisz też postawić na swoim. Pomagasz chętnie, choć nie kosztem siebie.","H":"Ważni są dla ciebie ludzie i relacje: współczujesz, pomagasz, szukasz porozumienia i unikasz ostrych słów. Dobrze się z tobą współpracuje. Ryzyko – ustępowanie tam, gdzie warto by obstać przy swoim."},{"L":"Zachowujesz emocjonalną równowagę: spokojnie znosisz presję, rzadko się niepokoisz i szybko się regenerujesz. Odwrotna strona: łatwo przeoczyć realne ryzyko albo cudze przeżycia.","M":"Reagujesz na stres jak większość ludzi: zdarza ci się martwić i złościć, ale zwykle szybko wracasz do równowagi.","H":"Silnie odczuwasz stres, wiele spraw bierzesz sobie do serca i długo dochodzisz do siebie po przykrych wydarzeniach. Dzięki tej wrażliwości szybko dostrzegasz zagrożenia, ale może cię to kosztować sporo sił. Warto wiedzieć, co pomaga ci odpocząć i z kim możesz porozmawiać o swoich obawach."}]},"career":{"kind":"interest","name":"Test zainteresowań zawodowych","labels":["Zajęcia praktyczne","Badania","Twórczość","Pomaganie innym","Przedsiębiorczość","Organizacja"],"max":20,"note":"W każdym z sześciu obszarów sumujemy oceny pięciu zajęć, od 0 do 4 punktów za każde. Im wyższa suma, tym większe zainteresowanie. Test nie mierzy zdolności.","readings":["Podoba Ci się widzenie odczuwalnego rezultatu pracy. Szukaj zadań, w których można zebrać, przetestować i ulepszyć rzecz własnymi rękami.","Zachwyca Cię pytaniami, na które nie ma jednoznacznej odpowiedzi. Może Ci się spodobać praca polegająca na porównywaniu faktów i sprawdzaniu wyjaśnień.","Ciekawi Cię szukanie własnego sposobu wyrażenia pomysłu. Zwróć uwagę na zadania, gdzie można zaproponować kilka wariantów i doprowadzić najlepszy do gotowej formy.","Ważne jest, aby widzieć, dzięki Twojej pomocy inna osoba zrozumiała coś lub opanowała nowy umiejętność. Zwróć uwagę na pracę z bezpośrednim zwrotem.","Ciekawe jest przekonywanie ludzi i podejmowanie decyzji. Zwróć uwagę na pracę, gdzie trzeba dużo rozmawiać z partnerami i promować własne pomysły.","Podoba Ci się przekształcanie rozproszonych informacji w zrozumiałą strukturę. Szukaj zadań, gdzie wynik zależy od precyzji, uporządkowania i uwagi na detale."]},"tp":{"kind":"pair","name":"Test temperamentu","labels":["Ekstrawersja","Stabilność emocjonalna"],"min":1,"max":99,"percentile":true,"note":"Liczba pokazuje, ile osób na 100 ma niższy wynik niż ty.","profiles":{"HH":["Sangwinik","Łatwo ożywiasz rozmowę i szybko odnajdujesz się po zmianie planów."],"HL":["Choleryk","Często przejmujesz inicjatywę i silnie reagujesz na przeszkody."],"LH":["Flegmatyk","Zwykle najpierw słuchasz i zachowujesz spokój, gdy zmienia się codzienny rytm."],"LL":["Melancholik","Być może najlepiej czujesz się w małym gronie i długo wracasz myślami do trudnych rozmów."],"MH":["Sangwinik / Flegmatyk","Gdy zmieniają się plany, zwykle zachowujesz spokój. W zależności od towarzystwa przejmujesz inicjatywę albo wolisz posłuchać."],"ML":["Choleryk / Melancholik","Szybko wyczuwasz napięcie. Czasem pomaga ci rozmowa, a czasem potrzebujesz chwili dla siebie."],"HM":["Sangwinik / Choleryk","Łatwo nawiązujesz rozmowę. To, jak silnie reagujesz na przeszkody, zależy od tego, jak ważna jest dla ciebie dana sprawa."],"LM":["Flegmatyk / Melancholik","Zwykle wolisz najpierw posłuchać. Niektóre zmiany przyjmujesz ze spokojem, inne jeszcze długo cię zajmują."],"MM":["Bez dominującego typu","Żaden typ nie dominuje. Przypomnij sobie, kiedy chętnie przejmujesz inicjatywę, a kiedy wolisz obserwować."]}},"at":{"kind":"pair","attachment":true,"name":"Test stylu przywiązania","labels":["Lęk w relacjach","Unikanie bliskości"],"max":100,"note":"Mapa opisuje Twoje odpowiedzi dotyczące jednej relacji. W innym czasie mogą się one różnić. Na ich podstawie nie można wywołać uczuć partnera ani kompatybilności pary.","profiles":{"LL":["Bliżej stylu bezpiecznego","W tych relacjach zwykle udaje Ci się zachować poczucie bliskości, nawet gdy każdy ma własne plany. Wydaje się, że łatwo Ci o to prosić i akceptować."],"LM":["Niski lęk, umiarkowany dystans","Rzadko postrzegasz ciszę w komunikacji jako zagrożenie dla relacji. Jednak łatwość dzielenia się osobistym lepiej widać w poszczególnych odpowiedziach."],"LH":["Bliżej stylu unikającego","Rzadko wątpisz w trwałość relacji. Tymczasem myśl o tym, że musisz pokazać, jak bardzo potrzebujesz wsparcia, może budzić niepokój."],"ML":["Umiarkowany lęk i łatwość zbliżania się","Na podstawie odpowiedzi łatwo mówisz o tym osobistym i przyjmujesz wsparcie. Zaangażowanie partnera wobec Ciebie jest mniej jednoznaczne."],"MM":["Oba wyniki w środkowym zakresie","Żadna z dwóch tendencji w odpowiedziach nie jest wyraźnie przeważająca. Średnie wartości mogą wynikać z wielu odpowiedzi „częściowo"],"MH":["Umiarkowany lęk, silne unikanie","W odpowiedziach widać dążenie do trzymania emocji w sobie. Jak bardzo w tym przypadku boisz się oddalenia partnera, lepiej doprecyzować to w konkretnych sytuacjach."],"HL":["Bliżej stylu lękowego","Zazwyczaj łatwo Ci zbliżać się i przyjmować wsparcie. Gdy zwykła komunikacja zmienia się, możesz szybko pojawić się wątpliwości, czy nadal jesteś dla partnera tak ważny, jak wcześniej."],"HM":["Wysoki lęk, umiarkowany dystans","W odpowiedziach często pojawia się obawa o to, jak bardzo jesteś ważny dla partnera. Gotowość do pokazania swoich emocji jest umiarkowana."],"HH":["Bliżej stylu lękowo-unikającego","W odpowiedziach widać od razu dwie tendencje. Możesz mocno martwić się o ewentualne oddalenie partnera, a jednocześnie trudno Ci pokazać, jak bardzo bliskosc jest dla Ciebie ważna."]}},"today":"Co spróbować dzisiaj","temperament":{"HH":["Asertywność","AS","Zanim przyjmiesz kolejny projekt, zdecyduj, które zadanie skończysz najpierw."],"HL":["Asertywność","AS","Przed zakończeniem dyskusji poproś o jeden kontrargument."],"LH":["Asertywność","AS","Wyślij propozycję przed spotkaniem, by znalazła się w porządku obrad."],"LL":["Asertywność","AS","Poproś o plan spotkania i przygotuj jeden punkt do omówienia."],"MH":["Asertywność","AS","Po spotkaniu zapisz, kiedy udało ci się zabrać głos i co zmieniło się po wysłuchaniu innych."],"ML":["Asertywność","AS","Po spotkaniu zapisz, kiedy udało ci się zabrać głos i co zmieniło się po wysłuchaniu innych."],"HM":["Asertywność","AS","Przed zakończeniem dyskusji poproś o jeden kontrargument."],"LM":["Asertywność","AS","Wyślij propozycję przed spotkaniem, by znalazła się w porządku obrad."],"MM":["Asertywność","AS","Po spotkaniu zapisz, kiedy udało ci się zabrać głos i co zmieniło się po wysłuchaniu innych."]},"attachment":{"LL":{"example":"Po sporze nadal możesz być zły, ale czuć, że nadal jesteście razem. Może dlatego łatwiej Ci dać rozmowie czas.","practice":"Pomyśl, co pomogło Ci się pogodzić ostatni raz. Powiedz partnerowi jedną konkretną czynność, którą chciałbyś powtórzyć."},"LM":{"example":"Może Ci odpowiadać, gdy partner jest obok po trudnym dniu, choć nie chcesz jeszcze o tym mówić. W takim momencie co jest najprzyjemniejsze – rozmowa, cicha towarzystwo czy czas sam na sam?","practice":"W następnym trudnym wieczorze spróbuj nazwać, jaka teraz wsparcie najbardziej Ci odpowiada."},"LH":{"example":"Gdy bliska osoba pyta, jak masz, pierwszym odpowiedzią może być „wszystko w porządku”. Zauważ, czy po tym zawsze naprawdę chcesz zostać sam/a z emocjami.","practice":"Jeśli potrzebujesz udziału, wybierz jedną małą prośbę, dla której nie trzeba od razu mówić o wszystkim."},"ML":{"example":"Gdy zamiast typowego ciepłego wiadomości przychodzi krótkie „ok","practice":"Spróbuj zacząć od zmiany, którą zauważyłeś/aś, a następnie zadaj jeden otwarte pytanie. Dzięki temu partner ma szansę opowiedzieć, co się dzieje."},"MM":{"example":"Porównaj, jak odpowiadałeś na pytania o wieczór w dwóch i o pauzę po kłótni. Czy tak samo łatwo mówisz o tym, co dla Ciebie ważne, w spokojnej chwili, jak w trakcie sporu?","practice":"Pomyśl o jednej rozmowie, w której było Ci łatwo otworzyć się. Co dokładnie pomogło – czas, miejsce, słowa partnera? Spróbuj powtórzyć jedną z tych sytuacji."},"MH":{"example":"Po szczerej rozmowie może być chęć odwrócenia się w bok. Warto posłuchać, czy po prostu chcesz się odpocząć, czy też chcesz dowiedzieć się, jak partner pojął to, co powiedział.","practice":"Jeśli potrzebujesz pauzy, spróbuj określić, kiedy sam będziesz mógł wrócić do rozmowy. Wybierz czas, który naprawdę Ci odpowiada."},"HL":{"example":"Poza kłótnią czekanie bywa czasem trudniejsze niż sama rozmowa. Nie wiadomo jeszcze, kiedy się pogodzicie, więc cisza może wydawać się oznaką zagrożenia relacji.","practice":"Jeśli trudno czekać, spróbujcie ustalić kontakt w przyszłości. To mała prośba, na którą można odpowiedzieć, nawet jeśli obaj jeszcze nie jesteście gotowi do omówienia samej kłótni."},"HM":{"example":"Na imprezie możesz czuć brak uwagi partnera. W takiej chwili łatwo uwierzyć w domysły i pominąć prostsze pytanie – czego dokładnie teraz potrzebujesz?","practice":"Spróbuj nazwaj sobie jedną konkretną potrzebę. Jeśli czujesz się komfortowo, zaproponuj mały krok, który mógłby ją zaspokoić."},"HH":{"example":"Po szczerej rozmowie czasem jednocześnie chce się usłyszeć ciepły odzew i być w samotności. Obie potrzeby zasługują na uwagę. Mogą pojawiać się w różne momenty.","practice":"Gdy czujesz się bezpiecznie, spróbuj nazwać pragnienie utrzymania kontaktu oraz granicę, która jest Ci teraz ważna. Szczegóły można zostawić na później."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
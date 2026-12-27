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

const copy={"profiles":{"D":{"name":"Hedef Avcısı","summary":"Hedefe dolambaçsız ve hızlı gidersiniz: inisiyatif alır, uzun uzun tartışmadan karar verir, dirençle karşılaşmaktan çekinmezsiniz. Durumu kontrol etmek ve ölçülebilir sonuç görmek sizin için önemlidir."},"I":{"name":"İlham Veren","summary":"Yeni insanlarla kolayca tanışır, enerjiniz ve coşkunuzla onları fikirlerinize ortak edersiniz. İnsanlarla birebir iletişim kurmak ve takdir görmek sizin için önemlidir. Formaliteler ve rutin işler sizi çabuk yorar."},"S":{"name":"Dayanak","summary":"Sözünüzü tutar, başladığınız işi bitirir, çevrenizdekilere destek olur ve gerginlikleri azaltırsınız. İnsanlar size güvenebilir. Önünüzü görebilmek, başkalarına güvenmek ve değişime alışacak zaman bulmak sizin için önemlidir."},"C":{"name":"Analist","summary":"Verilere ve standartlara dayanırsınız: kontrol eder, analiz eder, planlarsınız; aceleyle alınan kararlardan hoşlanmazsınız. Sizin için önemli olan hız ve gösteriş değil, kalite ve doğruluktur."},"DI":{"name":"Öncü","summary":"Enerjiniz ve kararlılığınızla hızla ilerler, başkalarını da peşinizden sürüklersiniz. Coşkunuz insanları ikna etmenizi kolaylaştırır. Hızlı karar verirken bazen ayrıntıları gözden kaçırabilir ve riskleri hafife alabilirsiniz."},"DC":{"name":"Stratejist","summary":"Sonuca kaliteyle ulaşırsınız: kendinizden de başkalarından da çok şey beklersiniz, sistemli düşünür ve gerekçesiz karar almazsınız. Karmaşık işlerde güçlüsünüz, ancak soğuk ve fazla eleştirel görünebilirsiniz."},"DS":{"name":"Pragmatist","summary":"Azimli ve güvenilir birisiniz. Fazla dikkat çekmeden hedefinize kararlılıkla ilerler, başladığınız işi sonuna kadar götürürsünüz. Hem bağımsız çalışabilmek hem de istikrarlı bir ortamda olmak sizin için önemlidir."},"ID":{"name":"Motivatör","summary":"Enerjik ve girişkensiniz. İnisiyatif almaktan çekinmez, başkalarını fikirlerinizle heyecanlandırır ve ortak bir hedefe yönlendirirsiniz. Bazen kendi gücünüzü abartabilir ve ayrıntıları hafife alabilirsiniz."},"IS":{"name":"Mentor","summary":"Sıcak ve ilgilisiniz: insanların güvenini kolayca kazanır, onlara destek olmayı ve onları bir araya getirmeyi bilirsiniz. İlişkiler ve ortamın havası sizin için önemlidir; çatışmalar ve sert talepler ise size ağır gelir."},"IC":{"name":"İletişimci","summary":"İyi düşünülmüş bir görüşü ikna edici biçimde sunarsınız. İnsanlarla rahatça iletişim kurar, bir yandan da verilerin doğruluğuna özen gösterirsiniz. Bazen aklınıza geleni hemen söylemekle önce kontrol etmek arasında kalırsınız."},"SI":{"name":"Diplomat","summary":"Sakin ve cana yakınsınız: bir güven ortamı yaratır, gerginlikleri yumuşatır ve ekibe destek olursunuz. “Hayır” demek ve sevilmeyen bir kararı savunmak size zor gelir."},"SC":{"name":"Usta","summary":"Güvenilir ve özenlisiniz: yöntemli çalışır, kurallara uyar ve işi acele etmeden sonuna kadar götürürsünüz. İstikrara ve net beklentilere değer verirsiniz; ani değişiklikler ve baskı ise sizi zorlar."},"SD":{"name":"Uygulayıcı","summary":"Sebatlı ve sabırlısınız: işi sakin ama kararlı biçimde sonuca götürür, gereksiz tartışmalarla vakit kaybetmezsiniz. Uzun vadede güvenilirsiniz, yine de dışarıdan inatçı görünebilirsiniz."},"CD":{"name":"Mükemmeliyetçi","summary":"Standartlarınız yüksek, iradeniz güçlüdür: kendinizden de başkalarından da titizlik beklersiniz, hataları çabuk görür ve bunları söylemekten çekinmezsiniz. Uzmanlık gerektiren karmaşık işlerde güçlüsünüz, ancak fazla katı ve içine kapalı olabilirsiniz."},"CS":{"name":"Uzman","summary":"Titiz ve tutarlısınız: düşünerek çalışır, ayrıntıları kontrol eder ve denenmiş yöntemlere dayanırsınız. Güvenilir bir uzmansınız; belirsizlik ve hızlı değişim ise size zor gelir."},"CI":{"name":"Danışman","summary":"Bir konuyu derinlemesine inceleyip başkalarına anlaşılır bir dille anlatabilirsiniz. İnsanlarla rahatça konuşur, sonuca varırken temkinli davranırsınız. Bazen bulgularınızı hemen paylaşmakla önce bir kez daha kontrol etmek arasında kalırsınız."}},"styles":{"D":{"strengths":["Hızlı karar verir ve kararlarınızın sorumluluğunu üstlenirsiniz","Kriz anında soğukkanlılığınızı korur, başkaları tereddüt ederken harekete geçersiniz","İddialı hedefler koyar ve onlara ulaşırsınız","Açık ve net konuşur, belirsizliğe yer bırakmazsınız"],"growth":["Daha yavaş ya da daha temkinli çalışanlara karşı sabırsızlık","Alternatifleri dinlemeden kararı dayatma eğilimi","İletişimde baskı olarak algılanan sertlik"],"traits":["Açık sözlü","Kararlı","Sonuç odaklı","Bağımsız","Talepkâr"]},"I":{"strengths":["Kolayca iletişim kurar, insanların sempatisini kazanırsınız","Ekip arkadaşlarınıza ilham verir, onları motive edersiniz","Fikir üretir, başkalarının sorun gördüğü yerde fırsat görürsünüz","Zor durumlarda iyimserliğinizi korursunuz"],"growth":["Heyecana kapılıp sonradan tutmakta zorlanacağınız sözler verme eğilimi","Ayrıntılara ve teslim tarihlerine yeterince dikkat etmeme","Dinlemekten çok konuşma eğilimi"],"traits":["Sosyal","İyimser","Coşkulu","İkna edici","Spontane"]},"S":{"strengths":["Uzun soluklu işlerde size güvenilebilir","Dinlemeyi ve başkalarına destek olmayı bilirsiniz","Sabırlı ve metodik çalışırsınız","Ekibi kaynaştırır, çatışmaları yatıştırırsınız"],"growth":["Yararlı olsa bile değişime direnç","Hayır demekte ve kendi görüşünüzü savunmakta zorlanma","Huzur bozulmasın diye itirazlarınızı dile getirmeme"],"traits":["Sabırlı","Güvenilir","Sakin","İnsanlara duyarlı","Tutarlı"]},"C":{"strengths":["İşinizi özenle yapar, ayrıntılara dikkat edersiniz","Durumu mantıklı ve tarafsız bir şekilde değerlendirirsiniz","Riskleri öngörür ve buna göre plan yaparsınız","Disiplinli çalışır ve verdiğiniz sözleri tutarsınız"],"growth":["Her şeyi kusursuz yapmaya çalışırken işi zamanında teslim edememe","Kendine ve başkalarına karşı aşırı eleştirellik","Harekete geçmek yerine analize gömülme"],"traits":["Titiz","Analitik","Temkinli","Sistemli","Ölçülü"]}},"flat":"Profil dengeli: hiçbir stil belirgin biçimde öne çıkmıyor. Bu genellikle davranış esnekliği anlamına gelir, ancak bazen yanıtlardaki kararsızlığa da işaret edebilir. Ana stil, en yüksek değere göre belirlendi.","strengths":"Güçlü yönler","growth":"Gelişim alanları","bf":{"kind":"traits","name":"Büyük Beşli","labels":["Deneyime açıklık","Sorumluluk","Dışadönüklük","Uyumluluk","Nevrotiklik"],"min":1,"max":99,"percentile":true,"note":"Her özellik için verilen 1 ile 99 arasındaki sayı, 100 kişiden kaçının sizden daha düşük puan aldığını gösterir. Ölçeğin orta noktası 50’dir. Yüksek ve düşük puanların her biri farklı güçlü yönlere ve olası zorluklara işaret eder.","readings":[{"L":"Pratik birisiniz: denenmiş, anlaşılır ve işe yarayan şeylere değer verirsiniz. Soyut tartışmalar ve deneyler, somut bir faydası olduğunda ilginizi çeker. Buna karşılık sağduyu ve istikrar gereken yerlerde size güvenilebilir.","M":"Bir değişikliğin anlamlı olduğunu düşündüğünüzde onu denemeye açıksınız. Bazen bir fikre ya da kitaba kendinizi kaptırabilir, bazen de bildiğiniz bir yöntemle rahatça çalışabilirsiniz.","H":"Yeni fikirler, kitaplar, yerler ve alışılmadık bakış açıları ilginizi çeker. Bağlantıları kolayca fark eder, işlerin nasıl yürüdüğünü anlamayı sever ve güzelliğe değer verirsiniz. Rutin işler ve “Hep böyle yapıyoruz” yanıtı sizi çabuk yorar. İşinizde yeni yollar deneyebilmek istersiniz."},{"L":"O an nasıl hissettiğinize göre hareket eder, planlarınızı kolayca değiştirirsiniz. Bu esneklik doğaçlama yapmanızı kolaylaştırır. Rutin işleri sürdürmek, teslim tarihlerine uymak ve ayrıntıları takip etmek ise daha zor gelebilir. Hatırlatıcılar ve kendinize koyacağınız basit kurallar işinize yarayabilir.","M":"Önemli işlerde planınıza bağlı kalır, diğer durumlarda kendinize daha fazla esneklik tanırsınız. İşlerinizi gerektiği kadar düzenler ve koşullar değiştiğinde planınızı uyarlarsınız.","H":"Sözünüzü tutar, plan yapar ve başladığınız işi bitirirsiniz. İşlerde düzen size doğal gelir, insanlar size güvenir. Madalyonun öbür yüzü: gevşemek ve kontrolü bırakmak zor gelir, başkalarının özensizliği sizi epey sinirlendirebilir."},{"L":"Enerjinizi korursunuz: küçük bir çevreyi, derin sohbetleri ve kendinize ayırdığınız zamanı tercih edersiniz. İlgi odağı olmaya çalışmaz, söz almak için acele etmezsiniz; buna karşılık konuşmadan önce düşünürsünüz.","M":"Hem kalabalıkta hem de kendi başınıza kendinizi iyi hissedersiniz. Duruma ve insanlara göre sohbeti yönetebilir ya da dinlemeyi seçebilirsiniz.","H":"İnsanlardan ve olaylardan enerji alırsınız: kolayca tanışır, çok konuşur, inisiyatif alırsınız. Uzun süren sessizlik ve yalnızlık sizi çabuk sıkar. Daha sessiz konuşanlara da yer bırakmak iyi olur."},{"L":"Açık sözlü ve bağımsızsınız. Düşündüğünüzü söyler, gerektiğinde tartışmaktan çekinmezsiniz. Bazen bir sorunu çözmeye, aradaki gerginliği gidermekten daha çok önem verirsiniz. Bu yaklaşım müzakerelerde ve zor kararlar alırken işe yarasa da bazılarına sert gelebilir.","M":"İnsanlara karşı özenlisiniz ama gerektiğinde kendi bildiğinizi de savunabilirsiniz. Seve seve yardım edersiniz, ancak kendinizden ödün vermeden.","H":"İnsanlar ve ilişkiler sizin için önemlidir: anlayış gösterir, yardım eder, uzlaşma arar ve sertlikten kaçınırsınız. Sizinle çalışmak kolaydır. Risk: kendi görüşünüzü savunmanız gereken yerde geri adım atmak."},{"L":"Baskı altında sakinliğinizi korur, nadiren kaygılanır ve çabuk toparlanırsınız. Bazen gerçek bir riski ya da başkalarının yaşadığı sıkıntıları olduğundan daha önemsiz görebilirsiniz.","M":"Strese çoğu insan gibi tepki verirsiniz: endişelenebilir, sinirlenebilirsiniz ama genellikle dengenizi çabuk yeniden bulursunuz.","H":"Stresi yoğun hissedersiniz: endişelenir, kuşkuya düşer, tatsız olayların etkisinden geç kurtulursunuz. Bu duyarlılık riskleri önceden fark etmenize yardım eder ama enerjinizi tüketir. Sizi neyin toparladığını bilmek ve kaygıyla tek başınıza kalmamak önemlidir."}]},"career":{"kind":"interest","name":"Mesleki ilgi testi","labels":["Uygulamalı işler","Araştırma","Yaratıcılık","Başkalarına yardım","Girişimcilik","Organizasyon"],"max":20,"note":"Altı ilgi alanının her biri için beş etkinliğe verdiğiniz puanları topluyoruz. Her etkinlik 0 ile 4 arasında puanlanıyor. Toplam yükseldikçe ilginiz de artıyor. Test yeteneklerinizi ölçmüyor.","readings":["Elinizden gelenle bir şeyi toplamak, denemek ve iyileştirmek istediğiniz somut bir sonuç görmek sizi mutlu eder. Kendi ellerinizle bir şeyi toplamak, deneyimlemek ve geliştirmek isteyeceğiniz görevleri arayın.","Henüz kesin cevabı olmayan sorulara ilgi duyuyorsunuz. Bilgileri karşılaştırıp açıklamaları doğrulamak gerektiren işlerde keyif alabilirsiniz.","Bir fikri kendi özgün yollarla ifade etmek ilginizi çekiyor. Birden fazla seçenek sunup en iyisini tamamlanmış bir ürüne dönüştürmek gerektiren görevlere bakabilirsiniz.","Başkasının katılımı sayesinde yeni bir konuda anladığını veya yeni bir beceri kazandığını görmek sizin için önemlidir. Canlı geri bildirimle çalışmaya dikkat edin.","İnsanları ikna etmek ve kararlar vermek sizin için ilginçtir. Çok fazla iletişim kuracağınız ve fikirlerinizi savunan işlerde çalışmayı gözden geçirin.","Dağınık bilgileri anlaşılır bir sisteme dönüştürmeyi seviyor musunuz? Detaylara, planlı sıraya ve hassasiyete bağlı sonuçları bulmak istediğiniz görevleri arayın."]},"tp":{"kind":"pair","name":"Mizaç testi","labels":["Dışadönüklük","Duygusal denge"],"min":1,"max":99,"percentile":true,"note":"Sayı, 100 kişiden kaçının sizden düşük puan aldığını gösterir.","profiles":{"HH":["Sanguinik","Sohbeti kolayca canlandırır, planlar değişince çabuk uyum sağlarsınız."],"HL":["Kolerik","Çoğu zaman ilk adımı siz atarsınız. Bir engelle karşılaştığınızda sert tepki verebilirsiniz."],"LH":["Flegmatik","Genellikle önce dinler, düzeniniz değişince sakin kalırsınız."],"LL":["Melankolik","Küçük grupları tercih edebilir, gergin bir konuşmayı uzun süre düşünebilirsiniz."],"MH":["Sanguinik / Flegmatik","Planlar değiştiğinde genellikle sakin kalırsınız. Bazen söze ilk siz girer, bazen de önce dinlersiniz."],"ML":["Kolerik / Melankolik","Ortamdaki gerginliği çabuk fark edersiniz. Bazen konuşmak, bazen de bir süre yalnız kalmak size iyi gelir."],"HM":["Sanguinik / Kolerik","Sohbet başlatmakta zorlanmazsınız. Bir aksilik karşısında vereceğiniz tepki, konunun sizin için ne kadar önemli olduğuna bağlıdır."],"LM":["Flegmatik / Melankolik","Genellikle önce dinlersiniz. Bazı değişiklikler sizi pek etkilemezken bazılarına alışmanız zaman alabilir."],"MM":["Baskın tip yok","Tek bir mizaç tipi öne çıkmıyor. Hangi durumlarda ilk adımı atmayı, hangilerinde önce gözlemlemeyi tercih ediyorsunuz?"]}},"at":{"kind":"pair","attachment":true,"name":"Bağlanma stili testi","labels":["İlişki kaygısı","Yakınlıktan kaçınma"],"max":100,"note":"Harita, ilişkileriniz hakkında cevaplarınızı açıklar. Başka bir zamanda farklı olabilir. Bu puanlarla partnerin duygularına veya çift uyumuna hükmedilemez.","profiles":{"LL":["Güvenli bağlanmaya yakın","Bu ilişkilerde, her birinin kendi planları olsa bile, yakın hissetmeyi koruyabiliyorsunuz. Cevaplarınıza bakıldığında, destek istemekte ve kabul etmekte oldukça rahat olduğunuzu görüyoruz."],"LM":["Düşük kaygı, orta düzeyde mesafe","Genellikle iletişimdeki bir duraklamayı ilişki tehdidi olarak algılamıyorsunuz. Ancak kişisel paylaşımda ne kadar rahat olduğunuzu, ayrıntılı cevaplar daha iyi gösteriyor."],"LH":["Kaçıngan bağlanmaya yakın","İlişkinizin dayanıklılığında şüphe etmeniz nadirdir. Ancak destek ihtiyacınızı göstermeniz gerektiği düşüncesi, sizi rahatsız edebilir."],"ML":["Orta düzeyde kaygı, kolay yakınlaşma","Kişisel konular hakkında konuşmak ve desteği kabul etmek için size cevaplarınızdan oldukça kolay. Partnerinizin size olan güveni daha az net bir şekilde ifade edilmiştir."],"MM":["Her iki puan da orta aralıkta","İki eğilimden de açıkça birinin diğerinin üstünlüğü yok. Ortalamalar, birçok 'biraz' cevabından veya farklı olaylara karşı tamamen farklı tepkilerden de oluşabilir."],"MH":["Orta düzeyde kaygı, yüksek kaçınma","Cevaplarda duyguları kendinde tutma eğilimi belirgin. Bu durumda partnerinizin uzaklaşmasından ne kadar korkuyorsunuz? Bu konuda daha fazla bilgi için somut durumlarda netleştirmeniz faydalı olacaktır."],"HL":["Kaygılı bağlanmaya yakın","Genellikle yakınlık kurmak ve desteği kabul etmek sizin için kolaydır. Alışılmış iletişim değiştiğinde, partnerinizin eskisi kadar önemli olduğunuzdan şüphelenmeniz hızlıca başlayabilir."],"HM":["Yüksek kaygı, orta düzeyde mesafe","Cevaplarda, partnerin ne kadar önemli olduğunuz konusunda endişe sıkça görülür. Duygularınızı göstermeye hazırlıklı olmanız orta düzeydedir."],"HH":["Korkulu-kaçıngan bağlanmaya yakın","Cevaplarda hemen iki eğilim fark edilir. Partnerinizin uzaklaşabileceği ihtimalinden çok endişelenirsiniz ve aynı zamanda yakınlığın sizin için ne kadar önemli olduğunu göstermek zor bulunursunuz."]}},"today":"Bugün denenebilecekler","temperament":{"HH":["Atılganlık","AS","Yeni bir projeyi kabul etmeden önce hangi işi bitireceğinize karar verin."],"HL":["Atılganlık","AS","Konuyu kapatmadan önce farklı düşünen biri olup olmadığını sorun."],"LH":["Atılganlık","AS","Fikrinizin ele alınması için önerinizi toplantıdan önce iletin."],"LL":["Atılganlık","AS","Gündemi isteyin ve dile getirmek istediğiniz bir noktayı hazırlayın."],"MH":["Atılganlık","AS","Bir sonraki toplantıda ne zaman konuştuğunuzu ve başkalarını dinleyince fikrinizin nasıl değiştiğini not edin."],"ML":["Atılganlık","AS","Bir sonraki toplantıda ne zaman konuştuğunuzu ve başkalarını dinleyince fikrinizin nasıl değiştiğini not edin."],"HM":["Atılganlık","AS","Konuyu kapatmadan önce farklı düşünen biri olup olmadığını sorun."],"LM":["Atılganlık","AS","Fikrinizin ele alınması için önerinizi toplantıdan önce iletin."],"MM":["Atılganlık","AS","Bir sonraki toplantıda ne zaman konuştuğunuzu ve başkalarını dinleyince fikrinizin nasıl değiştiğini not edin."]},"attachment":{"LL":{"example":"Argümandan sonra hala öfkelenmek ve yine de birlikte hissetmek mümkün. Bu yüzden size konuşmaya zaman vermek daha kolay olabilir.","practice":"Son kez nasıl uzlaştığınızı hatırlayın. Partnerinize tekrarlamak istediğiniz bir spesifik eylemi belirtin."},"LM":{"example":"Zor bir günün ardından partnerin yanında olmak hoşunuza gidebilir, ancak olayları henüz anlatmak istemiyorsunuz. Böyle bir anda en hoş olan ne? Konuşmak, sessizlikte birlikte olmak mı yoksa yalnız kalma mı?","practice":"Bir sonraki zor akşamda, şu anda size en iyi destek olanı nasıl adlandırabileceğinizi deneyin."},"LH":{"example":"Bir yakın kişi nasıl olduğunuzu sorduğunda, ilk cevap","practice":"Eğer katılım istiyorsanız, hemen her şeyi anlatmaya gerek olmayan küçük bir istek seçin."},"ML":{"example":"Adetlik sıcak mesaj yerine kısa bir","practice":"Değişimi fark ettiğinizle başlayın, ardından tek bir açık soru sorun. Böylece partnerinizin ne olduğunu anlamanın fırsatı olacaktır."},"MM":{"example":"İki kişilik akşam ve kavgadan sonraki sessizlik anına verdiklerinizden nasıl cevap verdiğinizi karşılaştırın. Sessiz bir anda ve tartışmanın ortasında kişisel konularda konuşmak sizin için aynı kolaylıkta mı?","practice":"Size kolayca açılmanıza yardımcı olan bir konuşmayı hatırlayın. Ne yardımcı oldu? Zaman, yer mi yoksa partnerinizin sözleri mi? Bunlardan birini tekrarlamaya çalışın."},"MH":{"example":"Açık bir konuşmadan sonra geri çekilmek istenebilir. Sadece dinlenmek mi yoksa partnerinizin söylediği şeyleri nasıl algıladığını da öğrenmek mi istediğinizi dinlemeye yarar.","practice":"Sizin için bir mola gerekiyorsa, konuşmaya geri dönebileceğiniz zamanı belirtmeye çalışın. Sizin için gerçekten uygun olan bir zaman seçin."},"HL":{"example":"Sürgüden sonra bekleme, bazen konuşmaktan daha zor gelebilir. Sizin barışacağınız zaman belli değilken, o boşluk ilişkilerin tehlikede olduğunu işaret edebilir.","practice":"Beklemek zor geliyorsa, bir sonraki iletişime dair anlaşma yapmayı deneyin. Bu küçük bir istektir; her iki taraf da tartışmayı henüz konuşmaya hazır olmasa bile yanıtlanabilir."},"HM":{"example":"Partide partnerinizin dikkatini eksik hissedebilirsiniz. Böyle anlarda daha basit soruyu kaçırmak kolaydır — şu an tam olarak ne istediğinizi.","practice":"Bir kural olarak kendinize tek bir somut ihtiyacı söyleyin. Konfor seviyorsanız, onu karşılayabilecek küçük bir adım önerin."},"HH":{"example":"Derin bir konuşmadan sonra bazen aynı anda sıcak bir karşılık duymak ve yalnız kalmak istersiniz. Her iki ihtiyaca da dikkat edilmelidir. Farklı anlarda da ortaya çıkabilirler.","practice":"Güvenli hissettiğinizde, iletişimi korumak ve şu an önemli olan sınırları belirtmeye çalışın. Detaylar daha sonra bırakılabilir."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
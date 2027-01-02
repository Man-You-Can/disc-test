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

const copy={"profiles":{"D":{"name":"Pencapai","summary":"Anda bergerak menuju tujuan secara langsung dan cepat: mengambil inisiatif, memutuskan tanpa diskusi panjang, dan tidak gentar menghadapi tentangan. Bagi Anda, penting untuk memegang kendali atas situasi dan melihat hasil yang terukur."},"I":{"name":"Inspirator","summary":"Anda mencapai tujuan dengan mengajak orang lain bekerja sama. Anda mudah berkenalan, antusiasme Anda menular, dan Anda pandai meyakinkan orang. Anda menghargai apresiasi dan percakapan yang hidup, sedangkan formalitas dan rutinitas cepat membuat Anda jenuh."},"S":{"name":"Penopang","summary":"Anda menghadirkan kestabilan: menepati janji, menuntaskan apa yang sudah dimulai, mendukung orang lain, dan meredakan konflik. Yang penting bagi Anda adalah kepastian, kepercayaan, dan waktu untuk menyesuaikan diri dengan perubahan."},"C":{"name":"Analis","summary":"Anda berpegang pada fakta dan standar: memeriksa, menganalisis, merencanakan, dan tidak menyukai keputusan yang tergesa-gesa. Bagi Anda, kualitas dan ketepatan lebih penting daripada kecepatan dan kesan di permukaan."},"DI":{"name":"Perintis","summary":"Anda bergerak cepat mengejar tujuan dan pandai mengajak orang lain ikut serta. Ketegasan dan antusiasme Anda meyakinkan orang. Saat mengambil keputusan dengan cepat, Anda bisa melewatkan detail penting dan meremehkan risiko."},"DC":{"name":"Ahli Strategi","summary":"Anda mengejar hasil dengan menetapkan standar tinggi bagi diri sendiri dan orang lain. Anda berpikir sistematis dan perlu alasan yang kuat sebelum mengambil keputusan. Anda unggul dalam tugas yang rumit, tetapi bisa terkesan dingin dan terlalu kritis."},"DS":{"name":"Penuntas","summary":"Kegigihan dan keandalan: Anda tekun mengejar tujuan, tetapi melakukannya tanpa banyak ribut dan menuntaskan apa yang sudah dimulai. Anda menghargai kemandirian sekaligus stabilitas, dan itu perpaduan yang langka."},"ID":{"name":"Motivator","summary":"Anda bersemangat, berani mengambil inisiatif, dan pandai membuat orang lain tertarik pada gagasan Anda. Anda mudah meyakinkan mereka untuk mengejar tujuan bersama, tetapi terkadang terlalu yakin pada kemampuan sendiri dan meremehkan detail."},"IS":{"name":"Mentor","summary":"Kehangatan dan kepedulian: Anda membuat orang lain merasa nyaman, pandai memberi dukungan, dan mampu menyatukan mereka. Hubungan dan suasana penting bagi Anda, sedangkan konflik dan tuntutan yang keras terasa berat."},"IC":{"name":"Komunikator","summary":"Kefasihan berbicara dan ketepatan: Anda mampu menyampaikan pandangan yang matang secara meyakinkan. Anda memadukan keluwesan bergaul dengan perhatian pada fakta, tetapi bisa bimbang antara spontanitas dan kehati-hatian."},"SI":{"name":"Diplomat","summary":"Ketenangan dan keramahan: Anda menciptakan suasana saling percaya, meredam gesekan, dan mendukung tim. Anda sulit berkata “tidak” dan mempertahankan keputusan yang tidak populer."},"SC":{"name":"Spesialis","summary":"Keandalan dan kerapian: Anda bekerja secara metodis, mematuhi aturan, dan menuntaskan pekerjaan tanpa terburu-buru. Anda menghargai stabilitas dan ekspektasi yang jelas, sedangkan perubahan mendadak dan tekanan terasa berat bagi Anda."},"SD":{"name":"Pelaksana","summary":"Anda tekun dan sabar. Dengan tenang tetapi tegas, Anda menuntaskan pekerjaan tanpa berlama-lama dalam diskusi yang tidak perlu. Anda bisa diandalkan dalam jangka panjang, meski terkadang terkesan keras kepala."},"CD":{"name":"Perfeksionis","summary":"Standar dan kemauan keras: Anda menuntut ketepatan dari diri sendiri dan orang lain, cepat melihat kesalahan, dan tidak segan menunjukkannya. Anda unggul dalam tugas kompleks yang menuntut keahlian, tetapi bisa terlalu keras dan tertutup."},"CS":{"name":"Pakar","summary":"Ketepatan dan konsistensi: Anda bekerja dengan cermat, memeriksa detail, dan berpegang pada metode yang sudah teruji. Anda profesional yang andal, tetapi ketidakpastian dan perubahan yang cepat terasa berat bagi Anda."},"CI":{"name":"Konsultan","summary":"Anda mampu mendalami suatu persoalan dan menjelaskannya dengan bahasa sederhana. Jarang orang bisa seluwes Anda dalam berkomunikasi sekaligus begitu hati-hati dalam menarik kesimpulan. Kadang Anda ragu apakah perlu memeriksa temuan sekali lagi atau sudah waktunya menyampaikannya."}},"styles":{"D":{"strengths":["Anda cepat mengambil keputusan dan bertanggung jawab atas keputusan itu","Anda tidak panik saat krisis dan bertindak ketika orang lain masih ragu","Anda memasang target yang ambisius dan mencapainya","Anda berbicara lugas, tanpa makna ganda"],"growth":["Kurang sabar terhadap orang yang bekerja lebih lambat atau lebih berhati-hati","Cenderung memaksakan keputusan tanpa mendengarkan alternatif","Nada bicara yang tajam bisa membuat orang lain merasa tertekan"],"traits":["Lugas","Tegas","Berfokus pada hasil","Mandiri","Menuntut standar yang tinggi"]},"I":{"strengths":["Anda mudah menjalin hubungan dan cepat disukai orang","Anda menginspirasi dan memotivasi tim","Anda melahirkan banyak ide dan melihat peluang saat orang lain melihat masalah","Anda tetap optimistis dalam situasi sulit"],"growth":["Janji yang dibuat karena terbawa emosi dan kemudian sulit ditepati","Kurang memperhatikan detail dan tenggat","Cenderung lebih banyak berbicara daripada mendengarkan"],"traits":["Mudah bergaul","Optimistis","Ekspresif","Persuasif","Spontan"]},"S":{"strengths":["Anda dapat diandalkan dalam jangka panjang","Anda pandai mendengarkan dan mendukung orang lain","Anda bekerja dengan sabar dan metodis","Anda menyatukan tim dan meredam konflik"],"growth":["Sulit menerima perubahan, bahkan yang bermanfaat","Sulit berkata tidak dan mempertahankan pendirian","Memendam ketidaksetujuan demi menjaga suasana tetap damai"],"traits":["Sabar","Dapat diandalkan","Tenang","Peduli pada orang lain","Konsisten"]},"C":{"strengths":["Kualitas kerja yang tinggi dan perhatian pada detail","Logis dan objektif dalam menilai","Kemampuan memperhitungkan risiko dan menyusun rencana","Disiplin dan taat pada kesepakatan"],"growth":["Terlalu mengejar kesempurnaan hingga pekerjaan terlambat selesai","Terlalu kritis terhadap diri sendiri dan orang lain","Tenggelam dalam analisis alih-alih bertindak"],"traits":["Teliti","Analitis","Berhati-hati","Sistematis","Tidak mudah menunjukkan perasaan"]}},"flat":"Profil seimbang: tidak ada gaya yang sangat menonjol. Biasanya ini menandakan perilaku yang fleksibel, tetapi kadang juga menunjukkan keraguan saat menjawab. Gaya utama ditentukan berdasarkan nilai tertinggi.","strengths":"Kekuatan","growth":"Area pengembangan","bf":{"kind":"traits","name":"Big Five","labels":["Keterbukaan terhadap pengalaman","Kehati-hatian","Ekstraversi","Keramahan","Neurotisisme"],"min":1,"max":99,"percentile":true,"note":"Skor tiap sifat berkisar dari 1 hingga 99. Angka ini menunjukkan berapa banyak peserta di antara 100 orang yang mendapat skor lebih rendah daripada Anda. Skor 50 tepat di tengah. Skor tinggi maupun rendah memiliki kelebihan dan risiko masing-masing.","readings":[{"L":"Anda orang yang praktis: menghargai hal yang sudah terbukti, jelas, dan berguna. Pemikiran abstrak dan eksperimen menarik bagi Anda jika hasilnya bisa langsung dipakai. Karena itu, Anda bisa diandalkan di tempat yang membutuhkan akal sehat dan kestabilan.","M":"Anda terbuka pada hal baru jika melihat manfaatnya. Anda bisa asyik mendalami sebuah gagasan atau membaca buku, tetapi juga nyaman bekerja dengan cara yang sudah terbukti. Pilihan Anda tergantung pada situasi.","H":"Hal baru menarik minat Anda: gagasan, buku, tempat, dan cara pandang yang tidak biasa. Anda mudah melihat keterkaitan, senang memahami cara kerja sesuatu, dan menghargai keindahan. Rutinitas dan alasan “memang sudah begitu” cepat membuat Anda jenuh — dalam pekerjaan, Anda butuh ruang untuk mencari dan mencoba."},{"L":"Anda bertindak luwes dan mengikuti suasana hati, mudah mengubah rencana, dan tidak suka aturan yang kaku. Anda pun mudah menyesuaikan diri saat situasi berubah. Namun, menepati tenggat, menjalani rutinitas, dan memperhatikan detail bisa terasa sulit. Cobalah memasang pengingat dan menetapkan aturan sederhana untuk diri sendiri.","M":"Untuk urusan penting, Anda bekerja dengan sungguh-sungguh. Untuk hal yang kurang mendesak, Anda lebih santai. Anda membuat rencana dan bisa menyesuaikannya bila perlu.","H":"Anda menepati janji, membuat rencana, dan menuntaskan apa yang Anda mulai. Anda terbiasa bekerja secara teratur sehingga orang lain bisa mengandalkan Anda. Namun, Anda mungkin sulit bersantai atau melepaskan kendali. Kecerobohan orang lain pun bisa sangat mengganggu Anda."},{"L":"Anda menghemat energi: lebih suka lingkaran pertemanan yang kecil, percakapan yang mendalam, dan waktu untuk diri sendiri. Anda tidak mengejar sorotan dan tidak terburu-buru bicara, tetapi Anda memikirkan dulu apa yang akan Anda katakan.","M":"Anda merasa nyaman di tengah keramaian maupun saat sendirian. Anda bisa memimpin percakapan, bisa juga mendengarkan — tergantung situasi dan orangnya.","H":"Bertemu orang dan mengikuti berbagai kegiatan membuat Anda bersemangat. Anda mudah berkenalan, banyak bicara, dan sering mengambil inisiatif. Terlalu lama sendirian dalam suasana sepi membuat Anda bosan. Saat mengobrol, ingatlah untuk memberi kesempatan bicara kepada orang yang lebih pendiam."},{"L":"Anda lugas dan mandiri: mengatakan apa yang Anda pikirkan, tidak segan berdebat, dan mendahulukan pekerjaan di atas perasaan orang lain. Ini membantu dalam negosiasi dan keputusan sulit, tetapi dalam hubungan bisa terkesan keras.","M":"Anda memperhatikan orang lain, tetapi juga bisa bersikeras pada pendapat Anda. Anda senang membantu, asalkan tidak merugikan diri sendiri.","H":"Anda menghargai hubungan baik dengan orang lain. Anda berempati, senang membantu, berusaha mencapai kesepakatan, dan menjaga tutur kata. Orang mudah bekerja sama dengan Anda. Risikonya, Anda mengalah pada saat seharusnya mempertahankan pendapat sendiri."},{"L":"Emosi Anda stabil: Anda tenang menghadapi tekanan, jarang cemas, dan cepat pulih. Namun, terkadang Anda bisa meremehkan risiko yang nyata atau menganggap enteng kekhawatiran orang lain.","M":"Reaksi Anda terhadap stres seperti kebanyakan orang: Anda bisa cemas atau marah, tetapi biasanya cepat kembali tenang.","H":"Saat menghadapi tekanan, Anda mudah cemas dan ragu. Anda juga perlu waktu cukup lama untuk kembali tenang. Kepekaan ini membantu Anda melihat risiko lebih awal, tetapi bisa menguras tenaga. Kenali apa yang membantu Anda pulih dan ceritakan kekhawatiran Anda kepada orang yang Anda percaya."}]},"career":{"kind":"interest","name":"Tes minat karier","labels":["Kegiatan praktis","Penelitian","Kreativitas","Membantu orang lain","Kewirausahaan","Pengorganisasian"],"max":20,"note":"Ada enam bidang minat. Skor tiap bidang adalah jumlah nilai dari lima kegiatan, masing-masing 0 hingga 4 poin. Makin tinggi skornya, makin besar minat Anda. Tes ini tidak mengukur kemampuan.","readings":["Anda suka melihat hasil nyata dari pekerjaan Anda. Carilah tugas yang memberi Anda kesempatan untuk merakit, menguji, dan menyempurnakan sesuatu dengan tangan sendiri.","Anda tertarik pada pertanyaan yang belum punya jawaban pasti. Anda mungkin menikmati pekerjaan yang menuntut Anda membandingkan fakta dan menguji berbagai kemungkinan penjelasan.","Anda senang mencari cara sendiri untuk mengungkapkan ide. Coba cari tugas yang memungkinkan Anda mengusulkan beberapa konsep, lalu mengembangkan yang terbaik menjadi karya yang utuh.","Anda senang melihat orang lain memahami sesuatu atau menguasai keterampilan baru berkat bantuan Anda. Pertimbangkan pekerjaan yang memungkinkan Anda melihat langsung tanggapan mereka.","Anda tertarik meyakinkan orang lain dan mengambil keputusan. Pertimbangkan pekerjaan yang memberi Anda banyak kesempatan untuk berdiskusi dengan mitra dan menggalang dukungan bagi ide Anda.","Anda senang menata informasi yang tersebar agar mudah dipahami. Carilah tugas yang hasilnya bergantung pada ketepatan, urutan kerja yang terencana, dan perhatian terhadap detail."]},"tp":{"kind":"pair","name":"Tes temperamen","labels":["Ekstraversi","Stabilitas emosi"],"min":1,"max":99,"percentile":true,"note":"Misalnya, skor 70 berarti sekitar 70 dari 100 orang dalam kelompok pembanding mendapat skor lebih rendah daripada Anda.","profiles":{"HH":["Sanguinis","Anda mudah menghidupkan suasana dan cepat menyesuaikan diri saat rencana berubah."],"HL":["Koleris","Anda sering mengambil kendali dan bereaksi kuat saat ada hambatan."],"LH":["Plegmatis","Anda biasanya mendengarkan dahulu dan tetap tenang saat rutinitas berubah."],"LL":["Melankolis","Anda mungkin lebih nyaman dalam kelompok kecil. Percakapan yang menegangkan bisa terus terlintas di benak Anda."],"MH":["Sanguinis / Plegmatis","Anda biasanya tetap tenang saat rencana berubah. Tergantung siapa yang bersama Anda, Anda bisa memulai percakapan atau memilih untuk mendengarkan."],"ML":["Koleris / Melankolis","Anda cepat merasakan suasana tegang. Kadang Anda ingin membicarakannya, kadang Anda perlu waktu sendiri."],"HM":["Sanguinis / Koleris","Anda mudah memulai percakapan. Reaksi Anda saat menghadapi hambatan bergantung pada seberapa penting persoalannya bagi Anda."],"LM":["Plegmatis / Melankolis","Anda biasanya mendengarkan lebih dulu. Ada perubahan yang mudah Anda terima, ada pula yang butuh waktu untuk Anda cerna."],"MM":["Tanpa tipe dominan","Tidak ada satu tipe yang dominan. Kapan Anda senang mengambil inisiatif dan kapan Anda lebih suka mengamati dulu?"]}},"at":{"kind":"pair","attachment":true,"name":"Tes gaya kelekatan","labels":["Kecemasan Hubungan","Penghindaran Intimitas"],"max":100,"note":"Peta ini mencerminkan jawaban Anda tentang satu hubungan. Jawaban Anda bisa berbeda pada waktu lain. Hasil ini tidak menunjukkan perasaan pasangan atau kecocokan Anda berdua.","profiles":{"LL":["Cenderung aman","Dalam hubungan ini, Anda biasanya berhasil menjaga rasa kedekatan, bahkan ketika masing-masing memiliki rencana sendiri. Berdasarkan jawaban, Anda cukup mudah meminta dukungan dan menerimanya."],"LM":["Kecemasan rendah, jarak sedang","Anda jarang menganggap jeda dalam komunikasi sebagai ancaman terhadap hubungan. Namun, seberapa mudah bagi Anda berbagi hal pribadi terlihat lebih jelas dari jawaban individual."],"LH":["Cenderung menghindar","Anda jarang ragu akan kekuatan hubungan. Namun, pikiran bahwa Anda harus menunjukkan seberapa besar Anda membutuhkan dukungan bisa menimbulkan rasa tidak nyaman."],"ML":["Kecemasan sedang, mudah dekat","Dari jawaban Anda, tampaknya cukup mudah bagi Anda untuk membicarakan hal pribadi dan menerima dukungan. Yang belum begitu jelas adalah seberapa yakin Anda akan perasaan pasangan terhadap Anda."],"MM":["Kedua skor berada di rentang tengah","Tidak satu pun dari kedua kecenderungan itu tampak menonjol dalam jawaban Anda. Skor di rentang tengah bisa muncul karena Anda sering memilih “Sebagian sesuai” atau karena reaksi Anda sangat berbeda dari satu situasi ke situasi lain."],"MH":["Kecemasan sedang, penghindaran tinggi","Jawaban Anda menunjukkan bahwa Anda cenderung menyimpan perasaan sendiri. Untuk melihat seberapa khawatir Anda bahwa pasangan akan menjauh, perhatikan jawaban Anda dalam setiap situasi."],"HL":["Cenderung cemas","Biasanya Anda mudah merasa dekat dengan pasangan dan menerima dukungan. Ketika pola komunikasi berubah, Anda mungkin cepat ragu apakah Anda masih sama pentingnya bagi pasangan seperti sebelumnya."],"HM":["Kecemasan tinggi, jarak sedang","Jawaban Anda menunjukkan bahwa Anda sering merasa cemas soal seberapa penting diri Anda bagi pasangan. Kesediaan Anda untuk mengungkapkan perasaan berada di tingkat sedang."],"HH":["Cenderung takut dan menghindar","Dua kecenderungan tampak dalam jawaban Anda. Anda mungkin sangat khawatir pasangan akan menjauh, tetapi juga sulit menunjukkan betapa pentingnya kedekatan bagi Anda."]}},"today":"Apa yang bisa dicoba hari ini","temperament":{"HH":["Ketegasan","AS","Sebelum menerima proyek baru, tentukan tugas yang akan Anda selesaikan lebih dahulu."],"HL":["Ketegasan","AS","Sebelum mengakhiri diskusi, tanyakan apakah ada yang punya pandangan berbeda."],"LH":["Ketegasan","AS","Kirim usulan sebelum rapat agar sempat dibahas."],"LL":["Ketegasan","AS","Minta agenda rapat dan siapkan satu hal untuk dibahas."],"MH":["Ketegasan","AS","Setelah rapat berikutnya, catat kapan Anda pertama kali berbicara, apa yang ingin Anda sampaikan, dan bagaimana pendapat Anda berubah setelah mendengarkan orang lain."],"ML":["Ketegasan","AS","Setelah rapat berikutnya, catat kapan Anda pertama kali berbicara, apa yang ingin Anda sampaikan, dan bagaimana pendapat Anda berubah setelah mendengarkan orang lain."],"HM":["Ketegasan","AS","Sebelum mengakhiri diskusi, tanyakan apakah ada yang punya pandangan berbeda."],"LM":["Ketegasan","AS","Kirim usulan sebelum rapat agar sempat dibahas."],"MM":["Ketegasan","AS","Setelah rapat berikutnya, catat kapan Anda pertama kali berbicara, apa yang ingin Anda sampaikan, dan bagaimana pendapat Anda berubah setelah mendengarkan orang lain."]},"attachment":{"LL":{"example":"Meski masih marah setelah bertengkar, Anda tetap bisa merasa dekat dengan pasangan. Mungkin itu sebabnya Anda lebih mudah menunggu sebelum melanjutkan pembicaraan.","practice":"Ingat apa yang membantu Anda berdamai sebelumnya. Sebutkan satu tindakan spesifik kepada pasangan yang ingin Anda ulangi."},"LM":{"example":"Setelah hari yang berat, Anda mungkin senang ditemani pasangan meski belum ingin bercerita. Saat itu, mana yang paling nyaman bagi Anda, mengobrol, duduk berdua dalam diam, atau menyendiri?","practice":"Lain kali, saat Anda merasa lelah setelah hari yang berat, coba sampaikan dukungan seperti apa yang paling Anda butuhkan."},"LH":{"example":"Ketika orang dekat bertanya bagaimana Anda, jawaban pertama bisa jadi 'semua baik-baik saja'. Amati, apakah Anda benar-benar ingin bersendirian dengan perasaan setelah itu.","practice":"Jika Anda ingin mendapat dukungan, coba minta satu hal kecil kepada pasangan tanpa perlu langsung menceritakan semuanya."},"ML":{"example":"Biasanya pasangan mengirim pesan yang hangat, tetapi kali ini hanya membalas “oke”. Anda mungkin bertanya-tanya apakah hubungan Anda baik-baik saja. Di saat seperti ini, kesediaan Anda untuk membicarakannya bisa membantu.","practice":"Coba mulai dengan perubahan yang Anda perhatikan, lalu ajukan satu pertanyaan terbuka. Dengan demikian pasangan Anda akan memiliki kesempatan untuk menceritakan apa yang terjadi."},"MM":{"example":"Bandingkan bagaimana Anda menjawab tentang malam berdua dan tentang jeda setelah bertengkar. Apakah sama mudahnya bagi Anda untuk berbicara tentang hal pribadi saat suasana tenang dan saat sedang bertengkar?","practice":"Ingatlah satu percakapan di mana Anda merasa mudah terbuka. Apa yang membantu—waktu, tempat, atau kata-kata pasangan? Cobalah ulangi salah satu kondisi tersebut."},"MH":{"example":"Setelah membicarakan hal pribadi, Anda mungkin ingin menyendiri. Coba tanyakan pada diri sendiri apakah Anda hanya ingin beristirahat atau juga ingin tahu bagaimana pasangan menanggapi cerita Anda.","practice":"Jika Anda membutuhkan jeda, cobalah jelaskan kapan Anda sendiri bisa kembali ke percakapan. Pilih waktu yang benar-benar cocok bagi Anda."},"HL":{"example":"Setelah bertengkar, menunggu seringkali lebih sulit daripada berbicara itu sendiri. Sebelum jelas kapan Anda akan berdamai, jeda bisa terasa seperti tanda bahwa hubungan sedang terancam.","practice":"Jika menunggu terasa berat, coba sepakati kapan Anda akan berbicara lagi. Anda bisa menentukan waktunya meski Anda berdua belum siap membahas pertengkaran tadi."},"HM":{"example":"Di pesta Anda mungkin merasa kurang perhatian dari pasangan. Pada saat seperti itu mudah tergiur spekulasi dan melewatkan pertanyaan yang lebih sederhana — apa yang sebenarnya Anda inginkan saat ini?","practice":"Tanyakan pada diri sendiri apa yang Anda inginkan saat ini. Jika Anda nyaman membicarakannya, usulkan sesuatu yang konkret kepada pasangan, misalnya berjalan-jalan sebentar berdua."},"HH":{"example":"Setelah berbicara dari hati ke hati, Anda mungkin ingin mendengar tanggapan yang hangat sekaligus ingin menyendiri. Kedua kebutuhan ini sama pentingnya dan bisa juga muncul pada waktu yang berbeda.","practice":"Saat Anda merasa aman, cobalah untuk menyebutkan keinginan Anda untuk tetap terhubung dan batas yang penting bagi Anda saat ini. Detail-detailnya bisa dibiarkan untuk nanti."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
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

const copy={"profiles":{"D":{"name":"成就者","summary":"你直奔目標、行動迅速：主動出擊，不必冗長討論就能做決定，也不畏懼阻力。掌控局面、看到可衡量的成果，對你來說很重要。"},"I":{"name":"鼓舞者","summary":"你跟初次見面的人也聊得來，能把想法說得很吸引人，讓大家想一起參與。你重視別人的肯定，喜歡和人熱絡地交換想法。繁瑣的手續和一成不變的工作很快就會讓你感到疲乏。"},"S":{"name":"守護者","summary":"你說到做到，做事有始有終，也願意支持別人、化解衝突，讓身邊的人感到安心。你重視彼此的信任，希望事先知道接下來的安排，有時間適應變化。"},"C":{"name":"分析家","summary":"你習慣先查證、分析，再依據事實和標準擬定計畫。你不喜歡倉促做決定。比起速度和表面效果，你更在意事情有沒有做對、品質好不好。"},"DI":{"name":"開拓者","summary":"你行動迅速，善於帶領大家朝目標前進，也能以魄力和熱情說服別人。匆忙做決定時，你可能會忽略細節、低估風險。"},"DC":{"name":"策略家","summary":"你重視品質，對自己和別人都有很高的要求。你思考有條理，做決定前會先確認有沒有充分的依據。你擅長處理複雜的任務，有時卻會讓人覺得冷淡或太挑剔。"},"DS":{"name":"實幹家","summary":"你認准目標就會默默堅持，把事情做到底。你希望能自己拿主意，也看重穩定的工作環境。"},"ID":{"name":"激勵者","summary":"你有衝勁，願意帶頭行動，也能用熱情感染別人，讓大家認同你的想法和目標。有時你可能會高估自己的能力，忽略細節。"},"IS":{"name":"引路人","summary":"你讓人覺得親切，善於支持別人，讓大家團結起來。你很在意彼此的關係和團隊氣氛，遇到衝突或需要對人提出嚴格要求時，可能會覺得為難。"},"IC":{"name":"演說家","summary":"你善於交際，也重視事實，能把想清楚的觀點說得很有說服力。有時你會猶豫，該順著當下的思路繼續說，還是再確認一下比較好。"},"SI":{"name":"外交家","summary":"你待人溫和友善，能讓大家彼此信任。遇到摩擦時，你善於從中協調，給團隊支持。不過，要開口拒絕別人的請求，或是堅持大家不贊成的決定，對你來說並不容易。"},"SC":{"name":"職人","summary":"你做事有條理，遵守規則，能不慌不忙地把事情做完。你喜歡穩定的環境，希望清楚知道別人對你的期望。突然的變化或催促可能讓你無所適從。"},"SD":{"name":"執行者","summary":"你很有耐心，一旦認定目標，就會沉著而堅定地把事情做完，不會花太多時間在不必要的討論上。長期和你共事的人知道你靠得住，不過有時你也會顯得固執。"},"CD":{"name":"把關者","summary":"你堅持高標準，要求自己和別人做事都要精準。你能很快發現錯誤，也敢直接指出來。你擅長處理需要專業知識的複雜任務，但有時顯得過於嚴格，讓人不太敢親近。"},"CS":{"name":"專家","summary":"你做事一向仔細，會逐一確認細節，優先採用已經證實有效的方法。你的專業能力讓人放心，但情況不明朗或變化太快時，你可能會感到吃力。"},"CI":{"name":"顧問","summary":"你能深入分析複雜的問題，也能用淺顯的話說明。你下結論時很謹慎，和人交談時卻很自在。有時你會猶豫，該再確認一次，還是先把發現告訴大家。"}},"styles":{"D":{"strengths":["你決策迅速，並勇於為決定負責","你在危機中不慌亂，在他人猶豫時果斷行動","你設定遠大目標並全力達成","你說話直截了當，毫不含糊"],"growth":["對節奏較慢或較謹慎的人缺乏耐心","傾向強勢推動決定，不願聽取其他方案","言詞強硬，容易讓人感到壓力"],"traits":["直率","果斷","結果導向","獨立自主","要求高"]},"I":{"strengths":["你很容易與人建立關係並贏得好感","你能鼓舞和激勵團隊","你常有新點子，也能從別人眼中的難題看出機會","你在困境中依然保持樂觀"],"growth":["一時興起許下的承諾，事後難以兌現","對細節和期限關注不足","往往說得多、聽得少"],"traits":["善於交際","樂觀","熱情奔放","有說服力","隨性"]},"S":{"strengths":["你做事始終如一，長期合作也讓人放心","你善於傾聽和支持他人","你做事有耐心、有條不紊","你能凝聚團隊、化解衝突"],"growth":["抗拒改變，即使是有益的改變","不容易開口拒絕別人，也很難堅持自己的立場","為了維持和諧而隱藏不同意見"],"traits":["有耐心","可靠","沉穩","關心他人","始終如一"]},"C":{"strengths":["你注重細節，能把好品質關","你判斷問題時客觀、講邏輯","你善於預判風險，提前做好計畫","你自律，能遵守約定"],"growth":["為了追求完美反覆修改，容易來不及在期限內完成","對自己和他人過於嚴苛","在分析上花太多時間，遲遲沒有行動"],"traits":["精確","善於分析","謹慎","有條理","內斂"]}},"flat":"你的風格較為均衡：沒有哪一種風格特別突出。這通常代表行為方式靈活，但有時也表示作答時不太確定。主導風格依最高分判定。","strengths":"優勢","growth":"成長空間","bf":{"kind":"traits","name":"五大人格","labels":["經驗開放性","盡責性","外向性","親和性","神經質"],"min":1,"max":99,"percentile":true,"note":"每項特質的分數都介於 1 到 99 之間，50 是中點。這個分數代表 100 人中有多少人得分比你低。分數高低沒有好壞之分，兩端各有優勢和風險。","readings":[{"L":"你做事務實，偏好清楚、實用、經過驗證的方法。看得出實際用途時，你也會對抽象的討論和實驗感興趣。碰到需要靠常識判斷、穩妥處理的事，大家都很放心交給你。","M":"你願意接受有意義的新事物，但不會一味追求新鮮感。有時你會迷上一個想法或一本書，有時也能安心沿用已經證實有效的做法，視情況而定。","H":"新點子、新書、沒去過的地方和獨特的觀點都會引起你的興趣。你很容易看出事物之間的關聯，喜歡弄清楚事物如何運作，也懂得欣賞美。工作一成不變，或是老聽到「向來都這樣做」，你很快就會覺得乏味。你希望工作時有空間嘗試新做法。"},{"L":"你做事有彈性，常跟著當下的感覺走，隨時能調整計畫，不喜歡太多限制。你擅長隨機應變，但要如期完成工作、持續處理例行事務或留意細節，可能得多花些心力。設定提醒、替自己訂幾個簡單的原則會有幫助。","M":"重要的事你會認真投入，其他事則可以彈性處理。你習慣事先規劃，也會依照實際需要調整安排。","H":"你說到做到，習慣事先規劃，做事有始有終。你很自然就能把事情安排得井然有序，大家也很信任你。不過，你有時很難放鬆下來，也不放心把事情交給別人做。看到別人做事馬虎，你可能會很生氣。"},{"L":"你會留意怎麼分配自己的精力，喜歡和少數人深入交談，也喜歡獨處。你不刻意引人注意，也不急著發言，通常會先想清楚再開口。","M":"無論是和別人在一起，還是自己一個人，你都覺得自在。你可以帶話題，也可以當聽眾，看情境和對象而定。","H":"和人互動、參加活動會讓你更有精神。你很容易認識新朋友，喜歡聊天，也常主動帶頭。一個人安靜地待久了，你容易覺得悶。聊天時，記得也讓平常話比較少的人有機會開口。"},{"L":"你有主見，說話直接，也不怕爭論。處理問題時，你會優先考慮事情本身，其次才是別人的感受。這在談判或做困難的決定時很有幫助，但有時也會讓人覺得你說話太尖銳。","M":"你在意別人，但也能堅持自己的立場。你樂於幫忙，但不會因此委屈自己。","H":"你重視人際關係，能體會別人的感受，也願意主動幫忙。你會留意說話的口氣，設法找出雙方都能接受的做法。和你共事很輕鬆，不過有時你會在該堅持立場的時候讓步。"},{"L":"你的情緒很穩定，面對壓力時能保持冷靜，很少焦慮，也能很快恢復平靜。不過，你有時可能低估實際的風險，或忽略別人的擔憂。","M":"你面對壓力的反應和多數人差不多：也會擔心、生氣，但通常很快就能恢復平衡。","H":"你對壓力很敏感，容易擔心、懷疑自己，遇到不順心的事，可能需要一段時間才能平復。這份敏感讓你能提早察覺風險，但也很耗心力。留意哪些事能讓你恢復精神，別獨自承受焦慮。"}]},"career":{"kind":"interest","name":"職業興趣測驗","labels":["動手實作","研究探索","創意表達","助人服務","創業經營","組織管理"],"max":20,"note":"六個興趣領域各有五項活動，每項計 0 到 4 分。各領域分別加總，分數越高，表示你對這類活動越感興趣。這項測驗不評估能力。","readings":["你喜歡看見自己親手做出的成果。可以留意能讓你動手組裝、測試和改良物品的工作。","你喜歡探討還沒有明確答案的問題。需要比對事實、檢驗各種說法的工作，也許會讓你感興趣。","你喜歡用自己的方式表達想法。可以留意能讓你提出幾種構想，再挑出最滿意的一種做成作品的工作。","看到別人在你的協助下弄懂一件事，或是學會一項新技能，會讓你很有成就感。可以留意能直接看到對方反應的工作。","你對說服別人和做決定感興趣。可以留意需要經常和合作夥伴溝通、爭取對方支持自己想法的工作。","你喜歡把零散的資訊整理得有條有理。可以留意需要妥善安排步驟、精確執行並留心細節的工作。"]},"tp":{"kind":"pair","name":"氣質類型測驗","labels":["外向性","情緒穩定性"],"min":1,"max":99,"percentile":true,"note":"這個數字表示，參照群體中每 100 人大約有多少人的分數比你低。","profiles":{"HH":["多血質","你很容易帶動聊天的氣氛，計畫改變時通常也能很快適應。"],"HL":["膽汁質","你常主動帶頭，遇到阻礙時反應可能比較強烈。"],"LH":["黏液質","你習慣先聽再說，即使日常作息被打亂也能保持平靜。"],"LL":["憂鬱質","你可能比較喜歡和少數幾個人相處。和人談話時如果氣氛很緊繃，事後你可能還會反覆回想當時的情景。"],"MH":["多血質 / 黏液質","計畫改變時，你通常能保持冷靜。跟不同的人相處時，你有時會主動找話題，有時則喜歡先聽對方說。"],"ML":["膽汁質 / 憂鬱質","氣氛一緊張，你很快就能察覺。有時找人聊聊會讓你舒服些，有時你需要一點時間獨處。"],"HM":["多血質 / 膽汁質","你很容易和別人聊起來。遇到突發狀況時，你的反應往往取決於這件事對你有多重要。"],"LM":["黏液質 / 憂鬱質","你習慣先聽別人怎麼說。有些變動你很快就能接受，有些則需要一點時間適應。"],"MM":["沒有主導類型","你的兩項分數都落在中間範圍。想想自己在哪些場合喜歡主動帶頭，什麼時候又比較想先觀察一下。"]}},"at":{"kind":"pair","attachment":true,"name":"依附類型測驗","labels":["對關係的焦慮","迴避親密"],"max":100,"note":"這張圖反映的是你針對這段伴侶關係所做的回答。換個時期，你的回答可能會不同。不能據此判斷伴侶的感受，也不能判斷你們是否合適。","profiles":{"LL":["較接近安全型","在這段關係裡，即使兩人各有安排，你通常也能感到彼此很親近。從你的回答來看，向伴侶尋求支持和接受對方的支持，對你來說都不太難。"],"LM":["焦慮較低，逃避程度中等","你很少把溝通中的停頓視為關係的威脅。不過，你有多容易分享個人感受，則從個別回答中更明顯。"],"LH":["較接近逃避型","你很少懷疑這段關係是否穩定。不過，一想到要讓伴侶知道自己有多需要支持，你可能就會有些不自在。"],"ML":["焦慮程度中等，容易親近他人","從你的回答來看，你比較容易談自己的心事，也能自在地接受支持。至於你有多確定伴侶在乎你，從這些回答還看不太出來。"],"MM":["兩項分數均位於中間範圍","從你的回答來看，兩種傾向都不太突出。兩項分數都落在中間範圍，可能是因為你經常選「有點像我」，也可能是因為你在不同情境下的反應差異很大。"],"MH":["焦慮程度中等，逃避較高","從回答來看，你傾向把心事放在心裡。至於你有多擔心伴侶疏遠你，可以再看看自己在不同情境下的反應。"],"HL":["較接近焦慮型","你通常很容易親近他人並接受支持。當慣常的互動改變時，你可能很快產生懷疑：你對伴侶而言，還像以前那樣重要嗎？"],"HM":["焦慮較高，逃避程度中等","回答中常可見對「自己對伴侶有多重要」的擔憂。展現內心感受的意願屬於中等程度。"],"HH":["較接近恐懼逃避型","回答中明顯看出兩種傾向。你可能因擔心伴侶疏遠而焦慮，同時卻難以表達親密對你有多重要。"]}},"today":"今天該嘗試什麼","temperament":{"HH":["自我主張","AS","答應接手新專案前，先決定手邊哪件事要優先完成。"],"HL":["自我主張","AS","結束討論前，問問大家有沒有不同的看法。"],"LH":["自我主張","AS","開會前先把提案寄給大家，讓它有機會排進議程。"],"LL":["自我主張","AS","事先索取議程，準備一個想提出的重點。"],"MH":["自我主張","AS","下次開完會，記下自己何時發言、原本想說什麼，以及聽過別人的意見後想法有何改變。"],"ML":["自我主張","AS","下次開完會，記下自己何時發言、原本想說什麼，以及聽過別人的意見後想法有何改變。"],"HM":["自我主張","AS","結束討論前，問問大家有沒有不同的看法。"],"LM":["自我主張","AS","開會前先把提案寄給大家，讓它有機會排進議程。"],"MM":["自我主張","AS","下次開完會，記下自己何時發言、原本想說什麼，以及聽過別人的意見後想法有何改變。"]},"attachment":{"LL":{"example":"吵架後，你可能還在生氣，卻依然感覺得到兩人之間的連結。或許因此，你比較能接受先停一下，晚點再談。","practice":"回想一下上次讓你和解的因素。告訴伴侶一個具體的行為，你希望下次重複。"},"LM":{"example":"你可能會喜歡伴侶在你結束艱難的一天時陪在你身邊，雖然暫時還不想談論發生的事。在這種時刻，你覺得最舒服的是對話、安靜的陪伴，還是獨自時間？","practice":"在下一個艱難的夜晚，試著說說看，目前哪種支持最適合你。"},"LH":{"example":"當親密的人問你狀況時，第一個回答可能是「一切正常」。請觀察，之後你是否真的想獨自面對情緒。","practice":"如果你希望得到伴侶的關心，可以先提出一個小小的請求，不必一下子把所有事情都說出來。"},"ML":{"example":"平常伴侶的訊息總是很暖心，這次卻只回了個「好」。你可能會想，我們之間是不是出了什麼問題？這時，你願意主動聊一聊，或許就能幫上忙。","practice":"試著從你察覺到的改變開始，然後提出一個開放式問題。這樣伴侶就有機會說明狀況。"},"MM":{"example":"回想一下，你和伴侶安靜地共度一晚時，以及吵架後先停下來冷靜時，分別是怎麼回答的？心平氣和時和爭執正激烈時，要說出自己的心事，對你來說一樣容易嗎？","practice":"回想一次你感到容易敞開心扉的對話。是什麼幫助了你——時間、地點，還是伴侶的言語？試著重現其中一個條件。"},"MH":{"example":"說出心裡話後，你可能想自己待一會兒。不妨問問自己，你只是想休息一下，還是也想知道伴侶聽完後有什麼感受？","practice":"如果你想先緩一緩，可以告訴伴侶什麼時候能再聊。選一個你真的方便的時間。"},"HL":{"example":"吵架後，等待有時比談話還難。在還不清楚何時會和好時，那段空白期可能讓人覺得關係岌岌可危。","practice":"如果等待讓你難受，可以先約好什麼時候再聊。就算你們都還沒準備好談這次爭執，也可以先把時間定下來。"},"HM":{"example":"在派對上，你可能覺得伴侶關注不足。這時容易陷入猜測，而忽略更簡單的問題——你現在究竟想要什麼？","practice":"問問自己現在想做什麼。如果你願意說出來，可以向伴侶提個具體的建議，例如兩個人一起散散步。"},"HH":{"example":"在坦誠對話後，有時既想聽見溫暖的回響，又想獨自待著。這兩種需求都值得被看見。它們可能會在不同時刻出現。","practice":"當你覺得安全時，試著說出你想保持聯繫的渴望，以及此刻對你重要的界線。細節可以留到後面再談。"}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
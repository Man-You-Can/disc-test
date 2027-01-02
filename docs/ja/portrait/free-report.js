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

const copy={"profiles":{"D":{"name":"達成者","summary":"目標に向かってまっすぐ、素早く進みます。自ら率先して動き、長い議論を経ずに決断し、反発を恐れません。状況を自分でコントロールし、目に見える成果を得ることを大切にしています。"},"I":{"name":"ムードメーカー","summary":"人とのつながりを通じて物事を動かします。すぐに打ち解け、熱意を周りに広げ、言葉と雰囲気で人を引きつけます。承認と生き生きとした交流を大切にする一方、形式的な手続きやルーティンにはすぐに疲れてしまいます。"},"S":{"name":"縁の下の力持ち","summary":"安定をつくり出す存在です。約束を守り、始めたことは最後までやり遂げ、人を支え、対立を和らげます。見通しの立つ環境、信頼関係、そして変化に慣れるための時間を大切にしています。"},"C":{"name":"アナリスト","summary":"事実と基準を拠り所にします。確認し、分析し、計画を立て、性急な決断を好みません。スピードや見栄えよりも、品質と正しさを大切にしています。"},"DI":{"name":"開拓者","summary":"推進力と人を惹きつける力が持ち味です。目標に向かって素早く動き、熱意で周りを巻き込みます。その場で決断できる一方、先を急ぐあまり、細部を見落としたり、リスクを軽く見たりすることもあります。"},"DC":{"name":"戦略家","summary":"品質を通じて成果を出すタイプです。自分にも他人にも厳しく、体系的に考え、根拠のない決断はしません。複雑な課題に強い一方、冷淡で批判的すぎると映ることもあります。"},"DS":{"name":"実務家","summary":"粘り強く、周りから頼りにされるタイプです。黙々と目標に向かって進み、始めたことは最後までやり遂げます。自分の判断で動けることと、安定した環境の両方を大切にするのが特徴です。"},"ID":{"name":"モチベーター","summary":"エネルギーと勢い。アイデアで人を惹きつけ、率先して動くことを恐れません。アイデアや目標を「売り込む」のは得意ですが、自分の力を過信し、細部を軽視してしまう恐れがあります。"},"IS":{"name":"メンター","summary":"温かさと思いやりが持ち味です。周りの人を安心させ、一人ひとりを支えながら、チームをまとめることができます。人間関係や場の雰囲気を大切にする一方、対立や厳しい要求は苦手です。"},"IC":{"name":"プレゼンター","summary":"よく練った考えを、正確に、説得力のある言葉で伝えられます。人との会話を楽しみながらも、事実を大切にします。思いついたことをすぐに話すか、慎重に確かめてから話すかで迷うこともあります。"},"SI":{"name":"調整役","summary":"穏やかで親しみやすく、周りが安心して話せる雰囲気をつくります。人と人との間に立って対立を和らげ、チームを支えます。頼みを断ったり、反対の多い決定を貫いたりするのは苦手です。"},"SC":{"name":"スペシャリスト","summary":"丁寧な仕事ぶりで、周りから頼りにされます。ルールを守り、慌てず着実に仕事を進め、最後までやり遂げます。自分に求められることが明確で、安定した環境を好みます。急な変化や強いプレッシャーには負担を感じやすいほうです。"},"SD":{"name":"実行者","summary":"粘り強さと忍耐。余計な議論に時間を費やさず、静かに、しかし確実に物事を成果へと導きます。長期にわたって頼りになる存在ですが、周りからは頑固に見えることもあります。"},"CD":{"name":"完璧主義者","summary":"高い基準を掲げ、それを貫く意志の強さがあります。自分にも周りにも正確さを求め、間違いにすぐ気づき、ためらわずに指摘します。高度な専門知識を要する課題に強い一方、厳しすぎる、近寄りがたいと思われることもあります。"},"CS":{"name":"エキスパート","summary":"正確さと一貫性。じっくりと考えて仕事に取り組み、細部を確認し、実績のある方法を用います。頼れる専門家ですが、不確実さや急な変化は苦手です。"},"CI":{"name":"コンサルタント","summary":"複雑な問題をじっくり掘り下げ、わかりやすい言葉で人に説明できます。慎重に結論を出す一方で、人と気軽に話せるのも持ち味です。もう一度確かめるか、わかったことを先に伝えるかで迷うこともあります。"}},"styles":{"D":{"strengths":["素早く決断し、その責任を自ら引き受けます","危機的な状況でも動じず、周りが迷っているときに行動できます","高い目標を掲げ、やり遂げます","曖昧さを残さず、率直に話します"],"growth":["自分より慎重な人やペースの遅い人に苛立ちを感じやすい","代替案を聞かずに、自分の決定を押し通しがち","歯に衣着せぬ物言いが、相手には圧力と受け取られることがある"],"traits":["率直","決断力がある","結果志向","自立的","要求水準が高い"]},"I":{"strengths":["誰とでもすぐに打ち解け、好感を持たれます","チームを鼓舞し、やる気を引き出します","アイデアが豊富で、他の人が問題と見るところにチャンスを見出します","困難な状況でも前向きさを失いません"],"growth":["その場の勢いで約束をし、後で守るのが難しくなることがある","細部や期限への注意が不足しがち","聞くよりも話す方が多くなりがち"],"traits":["社交的","楽観的","表現力豊か","説得力がある","思い立ったらすぐ動く"]},"S":{"strengths":["長期にわたって安心して任せられる存在です","人の話に耳を傾け、支えることができます","辛抱強く、着実に仕事を進めます","チームをまとめ、対立を和らげます"],"growth":["たとえ有益な変化であっても抵抗を感じやすい","断ることや自分の立場を主張することが苦手","波風を立てないように、反対意見を飲み込んでしまう"],"traits":["忍耐強い","頼りになる","穏やか","人への気配りがある","一貫している"]},"C":{"strengths":["細部まで注意を払い、質の高い仕事をします","論理的かつ客観的に物事を判断します","リスクを見通し、計画を立てることができます","規律正しく、決めたことを最後まで守ります"],"growth":["完璧を求めるあまり、仕上げに時間がかかって期限に遅れがち","自分にも他人にも批判的になりすぎる","分析に夢中になり、なかなか行動に移せない"],"traits":["正確","分析的","慎重","体系的","感情表現が控えめ"]}},"flat":"バランス型のプロフィールです。突出したスタイルはありません。多くの場合は行動の柔軟性を示しますが、回答に迷いがあった可能性もあります。主要スタイルは最も高い値をもとに判定しています。","strengths":"強み","growth":"成長のポイント","bf":{"kind":"traits","name":"ビッグファイブ","labels":["経験への開放性","誠実性","外向性","協調性","神経症傾向"],"min":1,"max":99,"percentile":true,"note":"各特性の得点は1〜99で表し、50がちょうど真ん中です。数字は、100人のうちあなたより得点が低い人の数を示します。得点が高い場合にも低い場合にも、それぞれ強みと気をつけたい点があります。","readings":[{"L":"実践を重んじるタイプです。実績があり、わかりやすく、役に立つものを大切にします。抽象的な議論や実験には、直接の効果が見えるときに関心が向きます。そのぶん、常識と安定が求められる場面で頼りにされます。","M":"意味があれば新しいものを受け入れますが、新しさそのものを追い求めはしません。アイデアや本に夢中になることもあれば、慣れたやり方で落ち着いて働くこともあり、状況しだいです。","H":"新しい考え方や本、初めて訪れる場所、意外なものの見方に惹かれます。物事のつながりによく気づき、仕組みを探るのが好きで、美しいものにも心を動かされます。単調な作業には飽きやすく、「昔からこうだから」という説明だけでは納得しにくいでしょう。仕事でも、自分なりに工夫したり試したりできる余地を大切にします。"},{"L":"そのときの気分に合わせて柔軟に動き、予定も気軽に変えられます。細かな決まりに縛られるのは苦手です。臨機応変に対応できる一方で、締め切りを守ったり、決まった作業を続けたり、細かな点まで気を配ったりするのに苦労することがあります。通知を設定したり、簡単なルールを自分で決めたりすると役立ちます。","M":"大切なことにはきちんと取り組み、それ以外ではほどよく肩の力を抜けます。計画は立てますが、状況に合わせて柔軟に変えられます。身の回りも必要に応じて整えます。","H":"約束を守り、計画を立て、始めたことを最後までやり遂げます。自然と段取りを整えられるので、周りから頼りにされます。その反面、肩の力を抜いて任せるのが難しく、人のいいかげんさに強くいらだつことがあります。"},{"L":"エネルギーを大切に使います。少人数の付き合い、深い会話、一人の時間を好みます。注目の的になろうとせず、急いで発言もしません。そのぶん、話す前によく考えます。","M":"人といるのも一人で過ごすのも、どちらも心地よく感じます。話の中心になることもあれば、聞き役に回ることもあり、場面と相手しだいです。","H":"人と会ったり、いろいろな活動に参加したりすると元気が出ます。初対面でもよく話し、自分から動くほうです。静かな場所で一人で過ごす時間が長引くと、退屈しがちです。自分からはあまり話さない人も発言できるよう、少し間を置くとよいでしょう。"},{"L":"率直で、人に流されません。思ったことを口にし、議論も恐れず、人の気持ちより目の前の仕事を優先します。交渉や厳しい判断の場面では役に立ちますが、人間関係ではきつい印象を与えることがあります。","M":"人に気を配りながらも、必要なときは自分の考えを通せます。喜んで手を貸しますが、自分を犠牲にするほどではありません。","H":"人との関係を大切にします。相手の気持ちに寄り添い、進んで手を貸します。きつい言い方を避け、お互いに納得できるところを探すので、周りの人は一緒に働きやすいと感じるでしょう。一方、自分の考えを通したほうがよい場面でも譲ってしまうことがあります。"},{"L":"気持ちが安定しています。プレッシャーにも落ち着いて対応し、不安になることは少なく、すぐに立ち直ります。その反面、現実のリスクや人の不安を軽く見てしまうことがあります。","M":"ストレスへの反応は多くの人と同じくらいです。心配したり腹を立てたりすることはあっても、たいていはすぐに落ち着きを取り戻します。","H":"ストレスを強く感じやすく、心配したり迷ったりすることが多いほうです。嫌なことがあると、気持ちを切り替えるのに時間がかかることもあります。敏感なぶん、リスクに早く気づけますが、気疲れもしやすいでしょう。どうすれば気持ちが落ち着くかを知っておき、不安を一人で抱え込まないことが大切です。"}]},"career":{"kind":"interest","name":"職業興味診断","labels":["ものづくり","調査・研究","創作","人を支える","企画・事業","整理・管理"],"max":20,"note":"6つの分野ごとに、5つの活動にあなたがつけた点数（各0〜4点）を合計します。合計点が高いほど、その分野への興味が強いことを示します。能力を測るテストではありません。","readings":["自分の手で作ったものが形になると、やりがいを感じるようです。組み立てて、試して、改良できる仕事に注目してみましょう。","まだ答えが一つに定まらない問いにひかれるようです。事実を比べ、仮説を確かめる仕事を楽しめるかもしれません。","自分らしい方法でアイデアを表現することに興味があるようです。いくつかの案を出し、いちばん良いものを形にできる仕事に注目してみましょう。","自分が手助けした相手が何かを理解したり、新しいことができるようになったりする姿に、やりがいを感じるようです。相手の反応を直接見られる仕事に注目してみましょう。","人を説得したり、決断を下したりすることに興味があるようです。仕事の相手とよく話し合い、自分のアイデアを提案して賛同を得る仕事に注目してみましょう。","ばらばらの情報をわかりやすく整理するのが好きなようです。正確さや手順の工夫、細やかな気配りが成果につながる仕事を探してみましょう。"]},"tp":{"kind":"pair","name":"気質診断テスト","labels":["外向性","情緒の安定性"],"min":1,"max":99,"percentile":true,"note":"この得点は、比較対象の集団で、あなたより得点が低い人が100人あたり何人いるかを示す目安です。","profiles":{"HH":["多血質","会話を盛り上げるのが得意で、予定が変わってもすぐに適応できる傾向があります。"],"HL":["胆汁質","自分から進んで行動することが多く、思うように進まないときは、強く反応することがあります。"],"LH":["粘液質","まずは相手の話に耳を傾け、予定が変わっても落ち着いて対応できるほうです。"],"LL":["憂うつ質","少人数で過ごすのを好み、気の張るやり取りをした後も、その会話を何度も思い返すことがあります。"],"MH":["多血質 / 粘液質","予定が変わっても落ち着いて対応できるほうです。相手や場面によって、自分から話しかけることもあれば、聞き役に回ることもあります。"],"ML":["胆汁質 / 憂うつ質","周りの緊張を敏感に感じ取るほうです。話すと気持ちが楽になるときもあれば、一人で考えたいときもあります。"],"HM":["多血質 / 胆汁質","自分から話しかけるのが得意なほうです。思いがけない出来事への反応は、その出来事が自分にとってどれほど重要かによって変わります。"],"LM":["粘液質 / 憂うつ質","まずは相手の話を聞くことが多いようです。予定の変更をすぐに受け入れられるときもあれば、気持ちの切り替えに時間がかかるときもあります。"],"MM":["特定の気質に偏らないタイプ","どちらの得点も中間の範囲にあり、特定の気質に偏っていません。どんな場面で自分から動き、どんな場面で様子を見ることが多いか、振り返ってみましょう。"]}},"at":{"kind":"pair","attachment":true,"name":"愛着スタイルテスト","labels":["関係への不安","親密さの回避"],"max":100,"note":"このマップは、今回振り返った一人のパートナーとの関係について、あなたがどう答えたかを示しています。時期が変われば、回答も変わることがあります。この結果から、パートナーの気持ちや二人の相性を判断することはできません。","profiles":{"LL":["安定型に近い傾向","今回振り返った関係では、お互いに別々の予定があっても、相手とのつながりを感じていられることが多いようです。回答を見ると、支えを求めることも、受け入れることも、比較的自然にできるようです。"],"LM":["不安は低め、回避は中程度","少しやりとりが途切れても、二人の関係が危ういと感じることは少ないようです。どのくらい気軽に自分のことを話せるかは、場面ごとの回答を見るとわかりやすくなります。"],"LH":["回避型に近い傾向","二人の関係が揺らぐのではないかと心配することは少ないようです。ただ、相手の支えをどれほど必要としているかを打ち明けるのは、少し気恥ずかしいかもしれません。"],"ML":["不安は中程度で、親しくなりやすい","回答を見ると、個人的なことを話したり、相手の支えを受け入れたりするのは比較的楽なようです。一方、パートナーに大切にされているとどの程度確信しているかは、回答からは一概に言えません。"],"MM":["どちらの得点も中程度","回答からは、どちらか一方の傾向が特に強いとは言えません。「やや当てはまる」を多く選んだ場合も、場面によって反応が大きく違う場合も、得点が中央の範囲に入ることがあります。"],"MH":["不安は中程度、回避は高め","回答を見ると、気持ちを胸にしまっておく傾向が強いようです。パートナーの気持ちが離れることにどれくらい不安を感じるかは、場面ごとに振り返ってみましょう。"],"HL":["不安型に近い傾向","普段は相手と親しくなったり、支えを受け入れたりしやすいようです。いつものやりとりに変化があると、今も前と同じように大切に思われているのか、すぐに気になることがあるかもしれません。"],"HM":["不安は高め、回避は中程度","回答からは、パートナーにどれくらい大切に思われているのか、たびたび不安になる様子がうかがえます。気持ちを相手に打ち明けることには、特に積極的でも消極的でもないようです。"],"HH":["恐れ・回避型に近い傾向","回答からは二つの傾向がうかがえます。パートナーの気持ちが離れることに強い不安を感じる一方で、相手との親密さが自分にとってどれほど大切か、伝えるのが難しいこともあるようです。"]}},"today":"今日試してみること","temperament":{"HH":["主張性","AS","新しい仕事を引き受ける前に、まず何を終えるか決めましょう。"],"HL":["主張性","AS","議論を終える前に、反対意見がないか聞いてみましょう。"],"LH":["主張性","AS","会議前に提案を共有し、議題に取り上げてもらいましょう。"],"LL":["主張性","AS","議題を事前に確認し、伝えたいことを一つ用意しましょう。"],"MH":["主張性","AS","次の会議が終わったら、いつ最初に発言したか、何を伝えたかったか、ほかの人の話を聞いて考えがどう変わったかを書き留めてみましょう。"],"ML":["主張性","AS","次の会議が終わったら、いつ最初に発言したか、何を伝えたかったか、ほかの人の話を聞いて考えがどう変わったかを書き留めてみましょう。"],"HM":["主張性","AS","議論を終える前に、反対意見がないか聞いてみましょう。"],"LM":["主張性","AS","会議前に提案を共有し、議題に取り上げてもらいましょう。"],"MM":["主張性","AS","次の会議が終わったら、いつ最初に発言したか、何を伝えたかったか、ほかの人の話を聞いて考えがどう変わったかを書き留めてみましょう。"]},"attachment":{"LL":{"example":"言い合いの後、まだ腹が立っていても、二人のつながりは感じられることがあります。だからこそ、少し時間を置いてから話そうと思えるのかもしれません。","practice":"前に仲直りしたとき、何が助けになりましたか？ 次も同じようにしたいことを一つ、具体的にパートナーに伝えてみましょう。"},"LM":{"example":"つらい一日の終わりに、何があったかはまだ話したくなくても、パートナーがそばにいてくれるとうれしいことがあります。そんなとき、話をするのと、黙って一緒にいるのと、一人で過ごすのとでは、どれが一番ほっとしますか？","practice":"次につらい気持ちで夜を迎えたら、今どんなふうに支えてもらえると一番助かるか、伝えてみましょう。"},"LH":{"example":"身近な人に「調子はどう？」と聞かれると、まず「大丈夫」と答えることがあるかもしれません。その後もいつも、一人で悩みを抱えていたいのか、振り返ってみましょう。","practice":"支えてほしいときは、全部を一度に話さなくても頼める小さなことを一つ選んでみましょう。"},"ML":{"example":"いつもは温かい返事が来るのに、今日は「了解」のひと言だけ。そんなときは、二人の間に何かあったのかなと気になるかもしれません。気になったことを自分から話せるのは、こんなときに役立ちます。","practice":"気づいた変化から始めて、それから一つのオープンな質問を投げかけてみてください。そうすれば、パートナーは何が起きているか話す機会を得られます。"},"MM":{"example":"二人で過ごす夜と、けんかの後に少し時間を置く場面の回答を比べてみましょう。落ち着いているときも、意見が激しくぶつかっているときも、同じくらい気軽に自分の気持ちを話せますか？","practice":"素直に気持ちを話せたときのことを一つ思い出してください。話しやすかったのは、時間帯や場所、パートナーの言葉のおかげでしょうか。そのうち一つを、次も取り入れてみましょう。"},"MH":{"example":"心の内を打ち明けた後は、少し距離を置きたくなることもあります。ひと息つきたいだけなのか、それとも、話をどう受け止めたか相手に聞いてみたい気持ちもあるのか、自分に問いかけてみましょう。","practice":"あなたが休む必要がある場合、あなたが話し合いに戻れる時間を示してみてください。本当にあなたにとって適した時間を選びましょう。"},"HL":{"example":"けんかの後は、話し合うことよりも待つことのほうがつらい場合があります。いつ仲直りできるかわからないと、話が途切れていること自体が、二人の関係が危ういしるしに思えるかもしれません。","practice":"待つのがつらければ、次に話す時間を二人で決めてみましょう。まだどちらもけんかのことを話す気になれなくても、時間だけなら決められます。"},"HM":{"example":"集まりの席で、パートナーにもう少し自分を見てほしいと感じることがあるかもしれません。そんなときは、相手の気持ちをあれこれ想像するうちに、自分は今どうしたいのかを考えそびれがちです。","practice":"今、どうしたいのかを自分に問いかけてみましょう。無理なく話せそうなら、二人で少し散歩するなど、具体的なことを相手に提案してみてください。"},"HH":{"example":"心の内を打ち明けた後、温かい言葉をかけてほしい気持ちと、一人になりたい気持ちが同時に湧くことがあります。どちらも大切な気持ちです。別々のタイミングで湧いてくることもあります。","practice":"安心して話せるときに、相手とつながっていたい気持ちと、今はここまでにしたいという気持ちの両方を伝えてみましょう。詳しい話は後で大丈夫です。"}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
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

const copy={"profiles":{"D":{"name":"成就者","summary":"你直奔目标、行动迅速：主动出击，不经冗长讨论就做决定，也不畏惧阻力。掌控局面、看到可衡量的成果对你很重要。"},"I":{"name":"鼓舞者","summary":"你很容易和人聊起来，能把想法讲得生动，让大家也愿意一起做。你看重别人的认可，喜欢热烈的交流。繁琐的手续和重复的工作很快就会让你感到厌倦。"},"S":{"name":"守护者","summary":"你说到做到，做事有始有终，也愿意支持别人、化解矛盾，让身边的人感到踏实。你看重彼此间的信任，希望提前知道接下来的安排，有时间适应变化。"},"C":{"name":"分析家","summary":"你做事有依据，习惯先核实情况、分析事实，再按标准制定计划。你不喜欢仓促做决定。比起速度和表面效果，你更在意做得对不对、质量好不好。"},"DI":{"name":"开拓者","summary":"你行动迅速，善于带动大家朝目标前进，也能用魄力和热情说服别人。匆忙做决定时，你可能会忽略细节，低估风险。"},"DC":{"name":"战略家","summary":"你靠高标准做出好成绩，对自己和别人要求都高。你考虑问题有条理，做决定前会先确认依据是否充分。你擅长处理复杂任务，有时却会给人冷淡或过于挑剔的印象。"},"DS":{"name":"实干家","summary":"你认准目标就会默默坚持，把事情做到底。你希望能自己拿主意，也看重稳定的工作环境。"},"ID":{"name":"激励者","summary":"你有冲劲，愿意带头行动，也善于用热情感染别人，让大家认同你的想法和目标。有时你可能会高估自己的能力，忽略细节。"},"IS":{"name":"引路人","summary":"你让人觉得亲切，善于支持别人，让大家团结起来。你很在意彼此的关系和团队气氛，遇到冲突或需要对人提出严格要求时，可能会觉得为难。"},"IC":{"name":"演说家","summary":"你善于跟人打交道，也重视事实。经过深思熟虑的观点，你能讲得既准确又有说服力。有时你会犹豫，是顺着当下的思路说下去，还是谨慎些，想清楚再开口。"},"SI":{"name":"外交家","summary":"你待人平和友善，能让大家彼此信任。遇到摩擦时，你善于从中调解，给团队提供支持。不过，要开口拒绝别人，或是在大家反对时坚持自己的决定，对你来说并不容易。"},"SC":{"name":"匠人","summary":"你做事有条理，遵守规则，能不慌不忙地把事情做完。你喜欢稳定的环境，希望清楚知道别人对你的期望。突然的变化或催促可能让你无所适从。"},"SD":{"name":"执行者","summary":"你有耐心，认准目标就会沉下心来把事情做完，很少在不必要的讨论上耗费精力。跟你长期共事的人知道你靠得住，不过有时你也会显得固执。"},"CD":{"name":"把关人","summary":"你坚持高标准，要求自己和别人都把事情做准确。你能很快发现错误，也敢于指出来。你擅长处理专业性强的复杂任务，但有时会显得过于严厉，让人不太敢接近。"},"CS":{"name":"专家","summary":"你做事一向仔细，会逐一核对细节，优先采用经过验证的方法。你的专业能力让人放心，但情况不明朗或变化太快时，你可能会感到吃力。"},"CI":{"name":"顾问","summary":"你能深入分析复杂的问题，也能用通俗的话给别人讲明白。你下结论很慎重，跟人交流却很自然。有时你会犹豫，是再核实一遍，还是先把发现告诉大家。"}},"styles":{"D":{"strengths":["你决策迅速，并勇于为决定负责","你在危机中不慌乱，在他人犹豫时果断行动","你设定远大目标并全力达成","你说话直截了当，毫不含糊"],"growth":["对节奏较慢或较谨慎的人缺乏耐心","倾向于强行推动决定，不愿听取其他方案","言辞生硬，容易让人感到压力"],"traits":["直率","果断","结果导向","独立自主","要求高"]},"I":{"strengths":["你很容易与人建立联系并赢得好感","你能鼓舞和激励团队","你点子多，也能从别人眼中的难题里发现机会","你在困境中依然保持乐观"],"growth":["一时兴起许下的承诺，事后难以兑现","对细节和期限关注不足","倾向于说得多、听得少"],"traits":["善于交际","乐观","热情奔放","有说服力","随性"]},"S":{"strengths":["你做事始终如一，长期合作也让人放心","你善于倾听和支持他人","你工作耐心、有条不紊","你能凝聚团队、化解冲突"],"growth":["抗拒变化，即使是有益的变化","很难开口拒绝别人，也不容易坚持自己的立场","为了维持和气而隐藏不同意见"],"traits":["有耐心","可靠","沉稳","关心他人","始终如一"]},"C":{"strengths":["你注重细节，能把好质量关","你判断问题时客观、讲逻辑","你善于预判风险，提前做好计划","你自律，能遵守约定"],"growth":["为了追求完美反复修改，容易耽误交付","对自己和他人过于苛刻","在分析上花太多时间，迟迟没有行动"],"traits":["精确","善于分析","谨慎","有条理","内敛"]}},"flat":"你的风格较为均衡：没有哪一种风格特别突出。这通常意味着行为方式灵活，但有时也说明作答时不太确定。主导风格按最高分确定。","strengths":"优势","growth":"成长空间","bf":{"kind":"traits","name":"大五人格","labels":["开放性","尽责性","外向性","宜人性","神经质"],"min":1,"max":99,"percentile":true,"note":"每项特质的分数都在 1 到 99 之间，50 是中点。分数表示 100 人中有多少人得分比你低。分数高低没有好坏之分，两端各有各的优势和风险。","readings":[{"L":"你做事很务实，偏爱简单明了、经得起检验又能派上用场的方法。看得出实际用途时，你也会对抽象的讨论和新的尝试感兴趣。遇到需要凭常识判断、稳妥处理的事，大家很愿意交给你。","M":"你乐于接受有意义的新事物，但不会一味求新。你可能会沉浸在一个想法或一本书里，也能根据实际情况，踏踏实实地按成熟的办法做事。","H":"新想法、新书、没去过的地方和独特的观点都能引起你的兴趣。你善于发现事物之间的联系，喜欢弄清事情的来龙去脉，也懂得欣赏美。工作一成不变，或是总听到“向来如此”这样的回答，你很快就会觉得乏味。你希望在工作中有机会尝试新方法。"},{"L":"你做事灵活，常跟着当下的感觉走，愿意随时调整计划，不喜欢太多条条框框。你善于随机应变，但要按时完成任务、坚持做例行工作、兼顾细节，可能得多花些心思。设置提醒、给自己定几条简单的规则会有帮助。","M":"重要的事你会认真对待，其他事则可以灵活处理。你习惯做计划，也会根据实际需要调整安排。","H":"你信守承诺，习惯提前计划，做事有始有终。你很自然地就能把事情安排得井井有条，大家也信得过你。不过，你有时很难放松下来，也不放心把事交给别人做。遇到别人马虎大意，你可能会很恼火。"},{"L":"你会留意怎么分配自己的精力，更喜欢和少数人深入交谈，也喜欢独处。你不刻意引人注意，也不急着发言，通常会想清楚再开口。","M":"热闹的场合和独处的时光你都能享受。你可以主导谈话，也可以安静倾听，看场合和对象而定。","H":"和人交流、参加活动会让你充满活力。你很容易结识新朋友，喜欢聊天，也常常主动带头。一个人安静地待久了，你容易觉得闷。聊天时，记得也给平时话不多的人留些发言的机会。"},{"L":"你有主见，说话直率，不怕争论。处理问题时，你会优先考虑事情本身，其次才是别人的感受。这在谈判或做艰难决定时很有用，但有时也会让人觉得你说话太冲。","M":"你在意别人，但也能坚持自己的主张。你乐于助人，但不会委屈自己。","H":"你看重人际关系，能体谅别人的感受，也乐于帮忙。你会尽量把话说得委婉，寻找彼此都能接受的办法。和你共事很轻松，不过有时你会在该坚持立场的时候让步。"},{"L":"你情绪稳定，能从容应对压力，很少焦虑，遇到挫折也能很快缓过来。不过，你有时会低估实际风险，或是忽略别人的担忧。","M":"你对压力的反应和大多数人一样：会担心、会生气，但通常很快就能恢复平静。","H":"你对压力很敏感，容易担心、怀疑自己，遇到不顺心的事可能要很久才能缓过来。这份敏感能帮你及早发现风险，但也很耗精力。留意哪些事能帮你恢复状态，别把焦虑都憋在心里。"}]},"career":{"kind":"interest","name":"职业兴趣测试","labels":["动手实践","研究探索","创意表达","帮助他人","创业经营","组织管理"],"max":20,"note":"六个兴趣方向各包含五项活动，每项计 0 到 4 分。各方向分别计算总分，得分越高，说明你对这类活动越感兴趣。测试不评估能力。","readings":["你喜欢看到自己亲手做出的成果。可以留意那些能让你动手组装、测试和改进物品的工作。","你喜欢探究还没有明确答案的问题。需要比对事实、检验不同解释的工作，也许会让你感兴趣。","你喜欢用自己的方式表达想法。可以留意那些能让你提出多种方案，再把最满意的方案做成作品的工作。","看到别人因为你的帮助弄懂了一个问题，或是学会了一项新技能，你会觉得很有成就感。可以留意那些能直接看到对方反应的工作。","你喜欢说服别人，也喜欢做决定。可以留意那些经常需要和合作伙伴沟通、争取他们支持自己想法的工作。","你喜欢把零散的信息整理得井井有条。可以留意那些需要合理安排步骤、准确操作并留心细节的工作。"]},"tp":{"kind":"pair","name":"气质类型测试","labels":["外向性","情绪稳定性"],"min":1,"max":99,"percentile":true,"note":"这个数字表示，在参照群体中，每100人大约有多少人的得分比你低。","profiles":{"HH":["多血质","你容易带动谈话气氛，计划改变时通常也能很快适应。"],"HL":["胆汁质","你常主动带头，遇到阻碍时反应可能比较强烈。"],"LH":["黏液质","你通常先听后说，即使日常安排被打乱也比较沉稳。"],"LL":["抑郁质","你可能更喜欢和少数几个人相处。经历一场气氛紧张的谈话后，你可能还会反复回想当时的情景。"],"MH":["多血质 / 黏液质","计划改变时，你通常能保持冷静。跟不同的人相处时，你有时会主动开启话题，有时更愿意先听一听。"],"ML":["胆汁质 / 抑郁质","气氛一紧张，你很快就能察觉。有时你想找人聊一聊，有时更想自己静一静。"],"HM":["多血质 / 胆汁质","你很容易和别人聊起来。遇到意外时，反应有多强往往取决于这件事对你有多重要。"],"LM":["黏液质 / 抑郁质","你习惯先听别人说。有些变化你很快就能接受，有些则需要多花点时间来适应。"],"MM":["没有主导类型","你的两项分数都在中间范围。想想自己在哪些场合喜欢主动带头，什么时候更愿意先看看情况。"]}},"at":{"kind":"pair","attachment":true,"name":"依恋类型测试","labels":["关系焦虑","回避亲密"],"max":100,"note":"这张图反映的是你针对一段关系所作的回答。换个时期，你的回答可能会不同。不能据此判断伴侣的感受，也不能判断你们是否合适。","profiles":{"LL":["更接近安全型","在这段关系里，即使两人各有安排，你通常也能感到彼此很亲近。从你的回答看，向伴侣寻求支持和接受对方的支持，对你来说都不太难。"],"LM":["焦虑较低，回避程度中等","你很少把交流中的停顿视为对关系的威胁。至于你有多容易分享个人感受，这可以从单独的回答中看出。"],"LH":["更接近回避型","你很少怀疑这段关系是否稳定。不过，一想到要让伴侣知道自己有多需要支持，你可能就会有些不自在。"],"ML":["焦虑程度中等，容易亲近他人","从你的回答看，你比较容易谈起自己的心事，也愿意接受支持。至于你有多确信伴侣在乎你，从这些回答中还看不太出来。"],"MM":["两项得分均处于中等范围","从你的回答看，两种倾向都不太突出。两项得分都落在中间范围，可能是因为你经常选“有点像我”，也可能是因为你在不同情境下的反应差别很大。"],"MH":["焦虑程度中等，回避较高","从回答看，你倾向于把心事留在心里。至于你有多担心伴侣疏远你，可以再看看自己在不同情境下的反应。"],"HL":["更接近焦虑型","你通常很容易亲近并接受支持。当熟悉的交流模式改变时，你可能会很快产生怀疑，伴侣是否还像以前那样重视你。"],"HM":["焦虑较高，回避程度中等","从回答看，你常常担心自己在伴侣心里有多重要。你向对方表达内心感受的意愿处于中等水平。"],"HH":["更接近恐惧回避型","从你的回答看，有两种倾向同时存在。你可能很担心伴侣会疏远你，却又很难让对方知道，彼此的亲近对你有多重要。"]}},"today":"今天尝试什么","temperament":{"HH":["自我主张","AS","答应接手新项目前，先说清楚要完成手头的哪件事。"],"HL":["自我主张","AS","结束讨论前，问问大家有没有不同的看法。"],"LH":["自我主张","AS","会前把提议发给大家，方便开会时一起讨论。"],"LL":["自我主张","AS","提前要一份会议议程，想好一个准备在会上提出的要点。"],"MH":["自我主张","AS","下次开会后，记下自己何时发言、原本想说什么，以及听过别人意见后想法有何变化。"],"ML":["自我主张","AS","下次开会后，记下自己何时发言、原本想说什么，以及听过别人意见后想法有何变化。"],"HM":["自我主张","AS","结束讨论前，问问大家有没有不同的看法。"],"LM":["自我主张","AS","会前把提议发给大家，方便开会时一起讨论。"],"MM":["自我主张","AS","下次开会后，记下自己何时发言、原本想说什么，以及听过别人意见后想法有何变化。"]},"attachment":{"LL":{"example":"争吵之后，你仍然可能生气，但同时也会觉得你们依然在一起。也许这就是为什么你更容易让谈话停下来。","practice":"回想一下，上次你们是如何和解的。请告诉伴侣一个具体的行为，你希望下次能重复一次。"},"LM":{"example":"你或许喜欢伴侣在你经历困难的一天后陪在身边，尽管你暂时不想讲述发生的事。在这种时刻，你最喜欢什么——交谈、安静的陪伴，还是独自一人的时间？","practice":"在下一个艰难的夜晚，试着说出哪种支持现在最适合你。"},"LH":{"example":"当亲密的人问你好不好时，第一个回答可能是“一切都好”。观察一下，之后你是否真的想独自面对情绪。","practice":"如果你希望得到伴侣的关心，可以先提一个小请求，不必一下子把所有事情都说出来。"},"ML":{"example":"平时伴侣的消息总是很暖心，这次却只回了个“好”。你可能会想，我们之间是不是出了什么问题？这时，你愿意主动聊一聊，可能就能帮上忙。","practice":"试着从你注意到的变化开始，然后问一个开放性问题。这样伴侣就有机会讲述正在发生的事。"},"MM":{"example":"比较一下，你在谈论“二人世界”和“争吵后的沉默”时是如何回答的。在平静时刻和在激烈分歧时，你谈论私事的难易程度一样吗？","practice":"回想一次你感到容易敞开心扉的谈话。是什么帮助了你——时间、地点还是伴侣的话语？试着重现其中一个条件。"},"MH":{"example":"说出心里话后，你可能想自己待一会儿。不妨问问自己，你是只想歇一歇，还是也想知道伴侣听完后有什么感受？","practice":"如果你需要暂停，试着说明你什么时候能自己回到谈话中来。选择一个真正适合你的时间。"},"HL":{"example":"吵架后，等待往往比谈话本身更难熬。在不知道何时能和解时，这段空白期可能会让人觉得关系岌岌可危。","practice":"如果等待让你难受，可以先约好什么时候再聊。即使你们都还没准备好谈这次争吵，也可以先把时间定下来。"},"HM":{"example":"在聚会上，你可能会感到缺乏伴侣的关注。在这种时刻，很容易陷入猜测，而忽略了更直接的问题——此刻你真正想要的是什么？","practice":"问问自己现在想做什么。如果你愿意说出来，可以向伴侣提个具体的建议，比如两个人一起走走。"},"HH":{"example":"在坦诚交谈后，有时既想听到温暖的回应，又想独处。这两种需求都值得被重视。它们会在不同的时刻出现。","practice":"当你感到安全时，试着说出你想保持联系的愿望，以及此刻对你重要的界限。细节可以留到以后再说。"}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
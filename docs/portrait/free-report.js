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

const copy={"profiles":{"D":{"name":"Achiever","summary":"Once you know what you want to achieve, you move quickly. You take the initiative, make decisions without lengthy debate and don’t mind pushback. You like to stay in control and see measurable results."},"I":{"name":"Enthusiast","summary":"You get things done through people: you make connections easily, get others fired up and win them over with words and energy. You need recognition and lively conversation, and formalities and routine wear you out fast."},"S":{"name":"Anchor","summary":"You bring stability: you keep your word, finish what you start, support people and smooth over conflicts. You value predictability, trust and time to get used to change."},"C":{"name":"Analyst","summary":"You rely on facts and standards: you check, analyze and plan, and you dislike rushed decisions. Quality and getting it right matter more to you than speed or making an impression."},"DI":{"name":"Pioneer","summary":"Your drive and charm help you move quickly toward a goal and bring others along. You make decisions on the fly and win people over with your enthusiasm. In the rush, you may overlook details or take risks too quickly."},"DC":{"name":"Strategist","summary":"You set high standards for yourself and others. You look at how the pieces fit together and want sound reasons for a decision. You handle complex work well, though others may find you distant or overly critical."},"DS":{"name":"Doer","summary":"You work steadily toward a goal and finish what you start without making a fuss. You value the freedom to decide how to work and the reassurance of knowing what to expect."},"ID":{"name":"Motivator","summary":"Your enthusiasm is contagious, and you’re quick to take the lead. You find it easy to get people behind an idea or a goal. You may take on too much and underestimate the time the details will take."},"IS":{"name":"Mentor","summary":"Your warmth puts people at ease. You know how to support them and bring them together. You care about relationships and how the group feels, so you may find it hard to face conflict or make tough demands."},"IC":{"name":"Presenter","summary":"You put your ideas across clearly and back them up with facts. You enjoy talking to people and pay attention to detail. At times, you may hesitate between speaking off the cuff and checking your facts first."},"SI":{"name":"Diplomat","summary":"Calm and friendliness: you create an atmosphere of trust, smooth things over and support the team. Saying no and defending an unpopular decision are hard for you."},"SC":{"name":"Specialist","summary":"Reliability and accuracy: you work methodically, follow the rules and see things through without rushing. You value stability and clear expectations, and you struggle with sudden change and pressure."},"SD":{"name":"Implementer","summary":"Persistence and patience: you calmly but firmly push things through to the end without getting bogged down in needless discussion. You’re reliable over the long haul, though others may see you as stubborn."},"CD":{"name":"Perfectionist","summary":"You set high standards for yourself and others, spot mistakes quickly and speak up about them. You excel at complex tasks that call for specialist knowledge, though others may find you too strict or hard to approach."},"CS":{"name":"Expert","summary":"Precision and consistency: you work thoughtfully, check the details and rely on proven methods. You’re a dependable specialist, though uncertainty and rapid change are hard for you."},"CI":{"name":"Consultant","summary":"Analysis and connection: you can get to the bottom of a question and explain it to others in plain terms. It’s a rare mix of caution in your conclusions and ease with people. Sometimes the inner tug-of-war between “check it” and “share it” gets in the way."}},"styles":{"D":{"strengths":["You make decisions quickly and take responsibility for them","You keep your head in a crisis and act when others hesitate","You set ambitious goals and achieve them","You speak plainly, without ambiguity"],"growth":["Impatience with people who work more slowly or carefully","A tendency to push decisions through without hearing other options","Bluntness that others experience as pressure"],"traits":["Direct","Decisive","Results-driven","Independent","Demanding"]},"I":{"strengths":["You connect with people easily and win them over","You inspire and motivate the team","You come up with ideas and see opportunities where others see problems","You stay optimistic in difficult situations"],"growth":["Promises made in the heat of the moment that are hard to keep later","Not enough attention to details and deadlines","A tendency to talk more than listen"],"traits":["Sociable","Optimistic","Expressive","Persuasive","Spontaneous"]},"S":{"strengths":["People can count on you over the long haul","You listen well and support others","You work patiently and methodically","You bring the team together and defuse conflicts"],"growth":["Resistance to change, even change for the better","Difficulty saying no and standing your ground","Staying quiet when you disagree to keep the peace"],"traits":["Patient","Reliable","Calm","Attentive to people","Consistent"]},"C":{"strengths":["High-quality work and attention to detail","Logical, objective judgment","The ability to think through risks and plan ahead","Self-discipline and a commitment to doing what you’ve agreed to"],"growth":["Missing deadlines because you want everything to be perfect","Being too critical of yourself and others","Retreating into analysis instead of acting"],"traits":["Precise","Analytical","Cautious","Systematic","Reserved"]}},"flat":"Your profile is balanced: no one style stands out. This usually points to flexible behavior, though sometimes it reflects uncertainty in the answers. Your primary style is the one with the highest score.","strengths":"Strengths","growth":"Growth areas","bf":{"kind":"traits","name":"Big Five","labels":["Openness to experience","Conscientiousness","Extraversion","Agreeableness","Neuroticism"],"min":1,"max":99,"percentile":true,"note":"Each trait gets a number from 1 to 99: how many people out of 100 score lower than you. 50 is exactly in the middle. A high score isn’t better than a low one. Each end of the scale has its own strengths and its own risks.","readings":[{"L":"You’re a practical person: you value what’s proven, clear and useful. Abstract reasoning and experiments interest you when they lead to something concrete. And people can count on you where common sense and stability matter.","M":"You’re open to new things when they make sense, but you don’t chase novelty for its own sake. You might get absorbed in an idea or a book, or calmly stick with a proven approach, depending on the situation.","H":"You’re curious about new things: ideas, books, places, unusual points of view. You easily spot connections, like to figure out how things work and value beauty. Routine and “that’s how it’s done” wear you out quickly, so at work you need room to explore."},{"L":"You adapt easily, change plans to suit your mood and dislike rigid rules. That makes it easier to improvise, though deadlines, routine tasks and details can be a challenge. Reminders and simple rules like “I’ll check my calendar after breakfast” can help.","M":"You get organized when the stakes are high and leave yourself more flexibility when they’re low. You make plans but adjust them as needed.","H":"You keep your word, plan ahead and finish what you start. Order comes naturally to you, and people rely on you. The flip side: it’s hard to relax and let go of control, and other people’s carelessness can really get to you."},{"L":"You conserve your energy: you prefer a small circle, deep conversations and time on your own. You don’t seek the spotlight or rush to speak up, but you think before you talk.","M":"You’re comfortable both in company and on your own. You can lead a conversation or listen, depending on the situation and the people.","H":"People and events energize you: you meet people easily, talk a lot and take the initiative. Long stretches of quiet and solitude get old fast. It’s worth giving quieter people a chance to speak, too."},{"L":"You’re independent and speak your mind, even when others disagree. When opinions differ, your priority is usually to solve the problem, even if it means some friction. That can help in negotiations and tough decisions, though some people may find your directness a little harsh.","M":"You pay attention to people, but you can also hold your ground. You help willingly, though not at your own expense.","H":"People and relationships matter to you: you empathize, help out, look for agreement and avoid harshness. You’re easy to work with. The risk is giving in where you should stand your ground."},{"L":"You’re emotionally steady: you handle pressure calmly, rarely worry and recover quickly. You may sometimes underestimate a risk or miss how strongly it affects someone else.","M":"You react to stress like most people do: you can worry or get angry, but you usually regain your balance quickly.","H":"You feel stress keenly: you worry, doubt yourself and take a while to bounce back from setbacks. This sensitivity helps you spot risks early, but it drains your energy. It helps to know what restores you and not to face anxiety alone."}]},"career":{"kind":"interest","name":"Career interests test","labels":["Practical work","Research","Creativity","Helping others","Entrepreneurship","Organization"],"max":20,"note":"For each of six interest areas we add up your ratings for five activities, from 0 to 4 each. A higher total suggests more interest. The test doesn’t measure ability.","readings":["You enjoy seeing tangible results. Look for tasks where you can build, test, and improve something by hand.","You're drawn to questions with no clear answer. You might enjoy work that involves comparing facts and evaluating explanations.","You're interested in finding your own way to express an idea. Look for tasks where you can offer multiple options and refine the best one into a finished product.","It's important to you to see how someone else gains understanding or masters a new skill through your involvement. Pay attention to working with live feedback.","You're interested in persuading people and making decisions. Look at roles involving frequent communication with partners and promoting your ideas.","You enjoy turning scattered information into a clear system. Look for tasks where precision, thoughtful order, and attention to detail determine the overall outcome."]},"tp":{"kind":"pair","name":"Temperament test","labels":["Extraversion","Emotional stability"],"min":1,"max":99,"percentile":true,"note":"Your score shows roughly how many people out of 100 in the reference group would score lower than you.","profiles":{"HH":["Sanguine","You often bring others into the conversation and adapt quickly when plans change."],"HL":["Choleric","You tend to take the lead and react strongly when something gets in the way."],"LH":["Phlegmatic","You often listen before speaking and stay steady when routines change."],"LL":["Melancholic","You may feel most comfortable in a small group and still feel tense long after a difficult conversation."],"MH":["Sanguine / Phlegmatic","You tend to stay calm when plans change. Whether you take the lead or listen first often depends on who’s with you."],"ML":["Choleric / Melancholic","You’re quick to pick up on tension. Sometimes it helps to talk things through, and sometimes you need time to yourself."],"HM":["Sanguine / Choleric","You enjoy getting people talking. How strongly you react to a setback depends on what’s at stake."],"LM":["Phlegmatic / Melancholic","You often prefer to listen first. Some surprises barely bother you, while others take time to process."],"MM":["No dominant type","No single type stands out. Think about when you enjoy taking the lead and when you prefer to step back."]}},"at":{"kind":"pair","attachment":true,"name":"Attachment style test","labels":["Relationship anxiety","Avoidance of intimacy"],"max":100,"note":"This map reflects your answers about one relationship. Your answers may change over time. The results can’t tell you how your partner feels or whether you’re compatible.","profiles":{"LL":["Closer to secure attachment","In this relationship, you usually feel close to your partner even when you each have your own plans. Your answers suggest that asking for support and accepting it both come fairly easily to you."],"LM":["Low anxiety, moderate distance","You rarely perceive a pause in communication as a threat to the relationship. How easily you share personal things is better shown by individual answers."],"LH":["Closer to avoidant attachment","You rarely doubt the strength of the relationship. However, the thought of having to show how much you need support can feel awkward."],"ML":["Moderate anxiety, comfort with closeness","Your answers suggest you find it fairly easy to talk about personal matters and accept support. It’s less clear how confident you are about the way your partner feels about you."],"MM":["Both scores in the middle range","Neither of the two tendencies in the answers clearly dominates. Average scores could result from many \"somewhat\" responses or from very different reactions to different events."],"MH":["Moderate anxiety, high avoidance","You seem to prefer keeping your feelings to yourself. To see when you worry about your partner pulling away, look at your answers to individual situations."],"HL":["Closer to anxious attachment","You usually find it easy to get close and accept support. When familiar communication changes, you may quickly doubt whether you are still as important to your partner as before."],"HM":["High anxiety, moderate distance","Answers often reflect worry about how important you are to your partner. Willingness to share your feelings is moderate."],"HH":["Closer to fearful-avoidant attachment","Two tendencies are immediately visible in the answers. You can be very worried about your partner pulling away, and at the same time, it's hard for you to show how much closeness means to you."]}},"today":"What to try today","temperament":{"HH":["Assertiveness","AS","Before taking on a new project, name one task you’ll finish first."],"HL":["Assertiveness","AS","Before wrapping up a discussion, ask whether anyone has concerns."],"LH":["Assertiveness","AS","Send your proposal before the meeting so everyone has time to consider it."],"LL":["Assertiveness","AS","Ask for the agenda and prepare one point you want to make."],"MH":["Assertiveness","AS","After your next meeting, jot down when you first spoke up and what you wanted to say. Did listening to others change your mind?"],"ML":["Assertiveness","AS","After your next meeting, jot down when you first spoke up and what you wanted to say. Did listening to others change your mind?"],"HM":["Assertiveness","AS","Before wrapping up a discussion, ask whether anyone has concerns."],"LM":["Assertiveness","AS","Send your proposal before the meeting so everyone has time to consider it."],"MM":["Assertiveness","AS","After your next meeting, jot down when you first spoke up and what you wanted to say. Did listening to others change your mind?"]},"attachment":{"LL":{"example":"After an argument, you may still feel angry without doubting that the two of you are close. That may make it easier to wait a little before picking up the conversation again.","practice":"Think back to what helped you make up last time. Tell your partner one thing you’d like the two of you to do again."},"LM":{"example":"You might enjoy having your partner nearby after a tough day, even if you don't want to talk about what happened yet. What would be most pleasant in such a moment—a conversation, quiet companionship, or time alone?","practice":"The next time you’ve had a hard day, try telling your partner what kind of support would help you most that evening."},"LH":{"example":"When someone close to you asks how you’re doing, your first answer might be “I’m fine.” Notice whether you always want to deal with your feelings on your own after saying that.","practice":"If you’d like some support, ask for one small thing that doesn’t require you to explain everything at once."},"ML":{"example":"When a usual warm message is replaced by a short \"okay,\" you might wonder if everything is fine between you. Here, your willingness to talk about it could help.","practice":"Try starting with a change you noticed, then ask one open question. This gives your partner a chance to explain what's happening."},"MM":{"example":"Compare how you answered about spending time together and about the pause after an argument. Is it equally easy for you to talk about personal matters in a calm moment and during a heated disagreement?","practice":"Recall one conversation where it was easy for you to open up. What exactly helped—time, place, or your partner's words? Try to recreate one of these conditions."},"MH":{"example":"After opening up, you may feel like taking a step back. Ask yourself whether you just need a break or would also like to know how your partner felt about what you shared.","practice":"If you need a pause, try to specify when you will be able to return to the conversation. Choose a time that truly works for you."},"HL":{"example":"After an argument, waiting can sometimes be harder than the conversation itself. While it's unclear when you'll make up, the silence can feel like a sign that the relationship is at risk.","practice":"If waiting is hard, try agreeing on a time to talk again. You can pick a time even if neither of you is ready to discuss the argument yet."},"HM":{"example":"At a party, you might feel your partner isn't paying enough attention. In such moments, it's easy to get lost in guesses and miss the simpler question: what exactly do you want right now?","practice":"Try naming one specific need to yourself. If you feel comfortable, suggest a small step that could satisfy it."},"HH":{"example":"After an honest conversation, you sometimes want both a warm response and some alone time. Both needs deserve attention. They can arise at different moments.","practice":"When you feel safe, try naming the desire to stay in touch and the boundary that matters to you right now. Details can wait."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}
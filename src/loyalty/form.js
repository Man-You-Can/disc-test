'use strict';
function loyEscape(v){return String(v??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]);}
function loyForm(t,kind,form,model,preview){
 const E=loyEscape,k=t[kind],scores=Array.from({length:11},(_,i)=>i);
 const codes=kind==='customer'?['quality','price','speed','service','ease','support','other']:['manager','pay','growth','load','team','conditions','recognition','other'];
 const radio=(name,i,label,selected,required=false)=>`<label><input type="radio" name="${name}" value="${i}" ${selected===i?'checked':''} ${required?'required':''}><span>${E(label)}</span></label>`;
 const follow=k.followUp[model.score<=6?'low':model.score<=8?'middle':'high'];
 return `<div class="lo-form"><h2>${E(form.brand)}</h2>${form.intro?'<p>'+E(form.intro)+'</p>':''}
 <fieldset><legend>${k.question}</legend>
 <div class="lo-scale" dir="ltr">${scores.map(i=>radio('score',i,i,model.score,true)).join('')}</div>
 <div class="lo-ends" dir="ltr"><b dir="auto">0 · ${t.scale.min}</b><b dir="auto">10 · ${t.scale.max}</b></div></fieldset>
 <div id="lo-more" ${model.score==null?'hidden':''}>
 <fieldset><legend>${t.reasons}</legend><p>${t.maxThree}</p>
 <div class="lo-choices">${k.topics.map((v,i)=>`<label><input type="checkbox" name="reason" value="${codes[i]}" ${model.reasons?.includes(codes[i])?'checked':''}>${E(v)}</label>`).join('')}</div></fieldset>
 ${form.comments?`<label><b id="lo-follow" aria-live="polite">${follow}</b><small>${t.context?.[kind+'Hint']||t.commentHint}</small>
 <textarea name="comment" rows="3" maxlength="1000" dir="auto">${E(model.comment)}</textarea></label>`:''}
 ${(form.extra||[]).map((x,i)=>`<fieldset><legend>${E(x.question)}</legend>
 <div class="${x.scale?'lo-scale lo-five':'lo-options'}" dir="${x.scale?'ltr':t.dir}">${(x.scale?[1,2,3,4,5]:x.options).map((label,j)=>radio('ex'+i,j,label,model.extra?.[i])).join('')}</div>
 ${x.scale?'<div dir="ltr" class="lo-ends"><span>'+E(x.options[0])+'</span><span>'+E(x.options[1])+'</span></div>':''}</fieldset>`).join('')}
 </div>${preview?'<p>'+(t.context?.previewHint||t.sample)+'</p>':''}</div>`;
}
function loySync(el,model,t,kind){
 const score=el.querySelector('[name=score]:checked');
 if(score){
   model.score=Number(score.value);
   el.querySelector('#lo-more').hidden=false;
   const f=el.querySelector('#lo-follow');
   if(f)f.textContent=t[kind].followUp[model.score<=6?'low':model.score<=8?'middle':'high'];
 }
 model.comment=el.querySelector('[name=comment]')?.value||'';
 model.reasons=Array.from(el.querySelectorAll('[name=reason]:checked'),x=>x.value);
 for(const x of el.querySelectorAll('[name=reason]'))x.disabled=!x.checked&&model.reasons.length>=3;
 model.extra=[0,1,2].map(i=>el.querySelector('[name=ex'+i+']:checked')).map(x=>x?Number(x.value):null);
}

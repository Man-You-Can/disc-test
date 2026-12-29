   const hills='<svg class="snow" aria-hidden="true" viewBox="0 0 280 128" preserveAspectRatio="xMaxYMax slice">'+
     '<circle cx="209" cy="50" r="44" fill="#ffeed2" opacity=".6"/><circle cx="209" cy="50" r="33" fill="#ffe2a2"/><circle cx="209" cy="50" r="26" fill="#ffcd69"/>'+
     '<g fill="#fff" opacity=".89"><path d="M194 53q3-6 10-5q9-15 21-4q2-9 13-9q15 0 16 11q12-1 16 7Z"/><path d="M66 51q2-7 12-6q4-11 13-8q5-11 17-8q6 2 7 11q10-2 14 5q13 0 15 6Z"/></g>'+
     '<path d="M3 109 78 66 103 80 159 50 193 71 216 55 255 90 280 58V128H0Z" fill="#a2c3e8"/>'+
     '<path d="M43 120 108 69 121 65 155 26 164 30 180 56 195 62 234 110V128H43Z" fill="#6395d3"/>'+
     '<path d="M155 26 164 30 180 56 195 62 234 110 190 96 165 66 157 61 147 74Z" fill="#3c65a5"/>'+
     '<path d="M109 69 121 65 155 26 164 30 180 56 195 62 183 63 169 56 164 60 155 42 150 57 143 53 130 69 131 62Z" fill="#f3fbff"/>'+
     '<path d="M155 26V9" stroke="#304367" stroke-width="2"/><path d="M156 9Q164 6 169 10T183 11L178 15 182 18Q174 20 168 17T156 17Z" fill="#fa6647"/>'+
     '<path d="M0 128 67 86 98 88 122 73 160 94 204 91 257 66 280 70V128Z" fill="#3f8f94"/>'+
     '<path d="M93 128Q196 118 225 91L280 76V128Z" fill="#256875"/>'+
     Array.from({length:22},(_,i)=>'<path transform="translate('+(98+9*i)+' '+(121-1.6*i)+') scale('+(0.53+(i%5)*.11)+')" d="M0 0 -7 0 -3-9 -6-9 -2-18 -4-18 0-30 4-18 2-18 6-9 3-9 7 0Z" fill="'+(i%3?'#285873':'#234872')+'"/>').join('')+
     '<path d="M0 128 120 107 164 112 202 108 280 88V128Z" fill="#1e4669"/><path d="M204 128Q232 105 280 99V128Z" fill="#18375b"/>'+
     '<path d="M90 18q4-2 8 3q2-5 7-5m-34 11q5-1 8 3q2-5 6-5" fill="none" stroke="#4b7399" stroke-linecap="round" stroke-width="1.7"/></svg>';
// Inside mountPortrait. Keep drafts and names in memory only.
const S=T.settings;
const fullName=s=>s?[s.first,s.last].filter(Boolean).join(' '):'';
const langNames={ru:'Русский',en:'English',de:'Deutsch',es:'Español',fr:'Français',pt:'Português',pl:'Polski',tr:'Türkçe',id:'Bahasa Indonesia',ja:'日本語',zh:'简体中文','zh-hant':'繁體中文',ar:'العربية'};
const originalTitle=document.title;
function focusSettings(){
 const link=root.querySelector('#preferences-title,.open-settings');
 const target=link?.getClientRects().length?link:root.querySelector('.sm-trail')?.shadowRoot?.querySelector('nav [data-a="settings"]');
 target?.focus({preventScroll:true});
}
function settingsEntry(){
 const s=account.preferences;
 const link=document.createElement('a');
 link.href='#settings';link.className='open-settings';
 link.innerHTML=portraitAvatar(s?.avatar||'letters',s||{first:'',last:''})+'<span>'+esc(S.title)+'</span>';
 root.querySelector('#auth-slot').replaceWith(link);
}
function openSettings(){
 const s=account.preferences;
 if(!s){msg(T.offline,true);return}
 viewKind='';
 document.title=S.title+' · Selfmio';
 const mail=['tips','news','offers'];
 const languages=Object.entries(langNames).map(([k,v])=>'<option value="'+k+'" lang="'+k+'"'+(s.language===k?' selected':'')+'>'+v+'</option>').join('');
 const choices=Object.keys(creatures).map((id,i)=>{
   const label=esc(S.animals.split(',')[i]);
   return '<label class="avatar-choice" title="'+label+'"><input type="radio" name="avatar" value="'+id+'" aria-label="'+label+'"'+(id===s.avatar?' checked':'')+'><span class="crop">'+portraitAvatar(id,s)+'</span><i>'+icon('check',12)+'</i></label>';
 }).join('');
 const fields=['first','last'].map(key=>'<label>'+esc(S[key])+'<input autocomplete="'+(key==='first'?'given-name':'family-name')+'" type="text" name="'+key+'" value="'+esc(s[key])+'" placeholder="'+esc(S.optional)+'" maxlength="60" dir="auto"></label>').join('');
 const priorities=Object.entries(topics).map(([id,[name,,pic]])=>'<button type="button" class="pref-focus" data-choice="'+id+'" aria-pressed="'+(s.focus===id)+'">'+icon(pic,17)+esc(name)+'</button>').join('');
 const toggles=mail.map(k=>'<label class="mail-option"><span class="pref-label"><strong>'+esc(S[k])+'</strong><small>'+esc(S[k+'Hint'])+'</small></span><input type="checkbox" name="'+k+'" role="switch"'+(s[k]?' checked':'')+' aria-label="'+esc(S[k])+'"><span aria-hidden="true" class="knob"></span></label>').join('');
 const opts=(arr,v)=>arr.map(([k,label])=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(label)+'</option>').join('');
 const tests=Object.entries(S.tests);
 const pick=s.kind||account.rows.find(x=>Object.hasOwn(S.tests,x.kind))?.kind||'disc';
 const intervals=[[0,S.none],[3,S.m3],[6,S.m6],[12,S.m12]];
 root.innerHTML=`<header class="pref-header"><a class="profile-back" href="#home">${icon('right',17)}${esc(T.title)}</a><span aria-hidden="true">/</span><h1 id="preferences-title" tabindex="-1">${esc(S.title)}</h1></header>
  <form id="preferences" class="ym-hide-content ym-disable-keys" autocomplete="off">
  <section class="panel identity" aria-label="${esc(S.title)}">
   <div class="id-head">${hills}<div class="badge-art"></div><div class="id-text"><h2 dir="auto"></h2><small>${icon('lock',14)}${address(account.email)}</small></div></div>
   <div class="id-content">
    <fieldset><legend>${esc(S.avatar)}</legend><div class="avatar-list">${choices}</div></fieldset>
    <div class="names">${fields}</div><small class="privacy-note">${esc(S.identity)}</small>
    <div class="pref-interest"><h2 id="my-priority">${esc(S.interests)}</h2><div class="priorities" role="group" aria-labelledby="my-priority">${priorities}</div><p class="recommendation" aria-live="polite"></p></div>
   </div>
  </section>
  <section class="panel emails" aria-labelledby="mail-title"><h2 id="mail-title">${esc(S.mail)}</h2>
   <div class="mail-list">${toggles}</div>
   <div class="mail-bottom"><label class="language-choice">${esc(S.language)}<select name="language" dir="auto">${languages}</select></label>
    <button type="button" class="link unsubscribe"></button>
    <div class="service-info">${icon('info',17)}<small>${esc(S.service)}</small></div>
   </div>
  </section>
  <section class="panel retake"><h2>${esc(S.reminder)}</h2>
   <label class="language-choice">${esc(S.delay)}<select name="months">${opts(intervals,s.months)}</select></label>
   <label class="language-choice" id="retake-test">${esc(S.choose)}<select name="kind">${opts(tests,pick)}</select></label>
   <small id="reminder-date" aria-live="polite"></small>
  </section>
  <section class="panel sessions"><h2>${esc(S.sessions)}</h2><div id="device-list" aria-live="polite"></div>
   <div class="session-actions"><button type="button" class="link" id="end-others" hidden>${esc(S.end)}</button><span id="sign-out"></span></div>
  </section>
  <div class="pref-actions"><small><span id="terms">${esc(S.terms)} </span>${consentLink(T.consentTitle)}</small><a class="cancel-pref" href="#home">${esc(S.cancel)}</a><button type="submit">${esc(S.save)}</button></div>
  </form>`;
 const form=root.querySelector('#preferences'),inputs=form.elements,find=k=>inputs.namedItem(k);
 form.querySelector('#sign-out').append(auth);
 const end=form.querySelector('#end-others'),list=form.querySelector('#device-list');
 function showDevices(r){
   if(!form.isConnected)return;
   list.innerHTML=r.devices.map(d=>'<div class="device"><span>'+esc((d.current?S.current:S.other)+(d.device?' · '+d.device:''))+'</span><small>'+esc(S.since)+' · <bdi>'+esc(new Date(d.since).toLocaleString(T.locale,{dateStyle:'short',timeStyle:'short'}))+'</bdi></small></div>').join('');
   end.hidden=r.devices.length<2;
 }
 api('devices').then(showDevices).catch(e=>{if(form.isConnected)list.textContent=T.offline});
 end.onclick=()=>run(async()=>{
   if(!confirm(S.end+'?'))return;
   const r=await api('signout-others');
   showDevices(r);msg(S.ended);
 });
 let focus=s.focus,undo=null;
 const readForm=()=>({
   first:find('first').value.trim().normalize('NFC'),last:find('last').value.trim().normalize('NFC'),
   avatar:find('avatar').value,focus,language:find('language').value,version:s.version,
   months:Number(find('months').value),kind:find('months').value==='0'?'':find('kind').value,
   ...Object.fromEntries(mail.map(k=>[k,find(k).checked]))
 });
 function preview(){
   const values=readForm();
   form.classList.toggle('has-changes',Object.keys(values).some(key=>s[key]!==values[key]));
   form.querySelector('.badge-art').innerHTML=portraitAvatar(values.avatar,values);
   form.querySelector('.id-text h2').textContent=fullName(values)||T.title;
   form.querySelector('input[value="letters"]+.crop').innerHTML=portraitAvatar('letters',values);
   const active=mail.some(k=>values[k])||!!values.months;
   const master=form.querySelector('.unsubscribe');
   master.disabled=!active&&!undo;
   master.textContent=active?S.stop:undo?S.undo:S.off;
   form.querySelector('#terms').hidden=!active;
   form.querySelector('#retake-test').hidden=!values.months;
   const due=form.querySelector('#reminder-date');
   due.hidden=!values.months;
   if(values.months){
     const dt=new Date(),day=dt.getDate();
     dt.setDate(1);dt.setMonth(dt.getMonth()+values.months+1);dt.setDate(0);dt.setDate(Math.min(day,dt.getDate()));
     due.textContent=date(values.months===s.months&&s.kind===values.kind?s.due:+dt);
   }
   for(const el of form.querySelectorAll('.pref-focus'))el.setAttribute('aria-pressed',el.dataset.choice===focus);
   const recommended=focus&&portraitRoute(M,account.rows,focus).next;
   const hint=form.querySelector('.recommendation');
   hint.hidden=!focus;
   hint.innerHTML=icon('flag',16)+'<span>'+esc(recommended?T.next+' · '+M.titles[recommended]:T.summit)+'</span>';
 }
 form.addEventListener('input',e=>{if(e.target.type==='checkbox'||e.target.name==='months')undo=null;preview()});
 form.addEventListener('change',preview);
 form.querySelector('.unsubscribe').onclick=()=>{
   if(undo){for(const k of mail)find(k).checked=undo[k];find('months').value=undo.months;undo=null}
   else{undo=readForm();for(const k of mail)find(k).checked=false;find('months').value=0}
   preview();
 };
 for(const btn of form.querySelectorAll('.pref-focus'))btn.onclick=()=>{focus=focus===btn.dataset.choice?'':btn.dataset.choice;preview()};
 form.onsubmit=e=>{
   e.preventDefault();
   run(async()=>{
     const preferences=readForm();
     const save=form.querySelector('button[type=submit]');
     msg('');save.disabled=true;
     try{
       const r=await api('settings',{preferences});
       if(!account)return;
       account.preferences=r.preferences;
       topic=r.preferences.focus||'career';
       if(form.isConnected){history.replaceState(null,'',location.pathname);render();window.scrollTo(0,0);msg(S.saved);focusSettings()}
       notifyTabs();
     }finally{save.disabled=false}
   });
 };
 preview();
}

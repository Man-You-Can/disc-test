'use strict';
// Общая форма запроса бланков. При возврате из письма ключ живёт в
// защищённом от аналитики фрагменте (#t, см. common.js) и в теле POST, но не в DOM.
function initPaper(c) {
  const el = id => document.getElementById(id);
  const form = el('pmForm'), file = el('pmFile'), status = el('pmStatus'), send = el('pmSend');
  const message = (text,kind) => {
    status.textContent = text;
    status.className = 'small sendstatus ym-hide-content ' + kind;
    status.hidden = !text;
  };
  const track = name => { try { if (window.discTrack) window.discTrack(name); } catch {} };
  const post = (path, body) => fetch(c.endpoint+path, {method:'POST',cache:'no-store',credentials:'omit',
    referrerPolicy:'no-referrer',body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
  let link;
  function openLink(){
    const match = /^#t=([01])\.([\w-]{43})$/.exec(pageHash());
    if (!match) return;
    link = match[2];
    form.hidden = true;
    file.hidden = false;
    el('pmGet').textContent = match[1]==='1' ? c.confirm : c.download;
    el('pmSkip').hidden = match[1]!=='1';
    message('','');
  }
  openLink();
  window.addEventListener('hashchange',openLink);
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if (send.disabled || !form.reportValidity()) return;
    const to=el('pmEm').value.trim(), role=el('pmRole').value, subscribe=el('pmNl').checked;
    if (!role || !el('pmPd').checked) return;
    send.disabled=true;
    message(c.sending,'muted');
    try {
      const r=await post('',{action:'paperMail',token:c.token,product:c.product,lang:c.lang,to,role,
        consent:true,consentV:c.version,subscribe,...(subscribe&&c.newsletterEdition?{newsletterEdition:c.newsletterEdition}:{})});
      const j=await r.json();
      if(!r.ok||!j.ok) throw Error();
      message(c.sent.replace('{email}',()=>to),'ok');
      track(c.prefix+'paper-mail');
      form.reset();
    } catch { message(c.failed,'err'); }
    finally { send.disabled=false; }
  });
  async function get(confirm){
    if (!link || el('pmGet').disabled) return;
    const btn=el('pmGet'), skip=el('pmSkip');
    btn.disabled=skip.disabled=true;
    message('','');
    try {
      const r=await post('paper/download',{product:c.product,lang:c.lang,key:link,confirm});
      if(r.status===404){
        file.hidden=true; form.hidden=false; dropHash();
        message(c.expired,'err'); return;
      }
      if (!r.ok || !/^application\/pdf\b/.test(r.headers.get('Content-Type')||'')) throw Error();
      const url=URL.createObjectURL(await r.blob()), a=document.createElement('a');
      a.download=c.name; a.href=url; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      track(c.prefix+'paper-pdf');
      btn.textContent=c.download;
      skip.hidden=true;
      document.dispatchEvent(new Event('paper-downloaded'));
    } catch { message(c.failed,'err'); }
    finally { btn.disabled=skip.disabled=false; }
  }
  el('pmGet').addEventListener('click',()=>get(!el('pmSkip').hidden));
  el('pmSkip').addEventListener('click',()=>get(false));
}

const css = `
.paper-form{margin:18px 0;max-width:640px;min-width:0;scroll-margin-top:16px}
.paper-form form:not([hidden]),.paper-form #pmFile:not([hidden]){display:grid;gap:14px}
.paper-form [hidden]{display:none!important}
.paper-form .small{margin:0;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
.paper-form .pm-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(204px,100%),1fr));gap:12px}
.pm-fields label{min-width:0;display:grid;gap:6px;color:var(--ink);font-weight:600;font-size:14px}
.pm-fields input,.pm-fields select{box-sizing:border-box;min-width:0;width:100%;height:46px;padding:8px 12px;border:1px solid var(--line);border-radius:9px;background:var(--paper);color:var(--ink);font:inherit;font-weight:400;font-size:16px}
.paper-form .check{font-size:14px;line-height:1.45}
.paper-form .btn{width:fit-content;max-width:100%;min-height:44px;white-space:normal;text-align:center;overflow-wrap:anywhere}
.paper-form .sendstatus:not([hidden]){margin-top:12px}
.paper-form .pm-meta{font-size:13px;margin:9px 0 0}
.paper-form #pmSkip{justify-self:start;text-align:start;white-space:normal}
@media(max-width:480px){.paper-form .btn{width:100%}}
`;
function render({L,product,esc,pd,meta,endpoint,token,version}){
  const mail=L.content.paper.mail;
  const { merge, wording } = require('./temperament/copy');
  const m=product==='temperament'?merge(mail,L.content.temperament.paper.requestForm):mail;
  const download=(product==='temperament' && wording(L).download)||L.ui['pages.pdf.download'];
  const [stem,prefix] = {disc:['disc',''],bigfive:['big-five','bf-'],temperament:['temperament','tp-'],career:['career','career-'],attachment:['attachment','attachment-']}[product];
  const options=Object.entries(m.roles).map(([v,label])=>`<option value="${v}">${esc(label)}</option>`).join('');
  const html=`<div id="paper-request" class="paper-form no-print">
    <form id="pmForm" class="ym-hide-content" method="post">
      <p class="small">${esc(m.lead)}</p>
      <div class="pm-fields">
        <label>${esc(m.emailLabel)}<input class="ym-disable-keys" id="pmEm" type="email" inputmode="email" autocomplete="email" dir="ltr" maxlength="120" pattern=".+@.+[.].{2,}" required></label>
        <label>${esc(m.role)}<select class="ym-disable-keys" id="pmRole" required><option value="" selected disabled>${esc(m.choose)}</option>${options}</select></label>
      </div>
      <label class="check"><input type="checkbox" required id="pmPd"><span>${pd}</span></label>
      <label class="check"><input type="checkbox" id="pmNl"><span>${esc(m.newsletter)}</span></label>
      <button class="btn" type="submit" id="pmSend">${esc(m.button)}</button>
    </form>
    <div id="pmFile" hidden><button class="btn" type="button" id="pmGet">${esc(download)}</button><button type="button" class="link" id="pmSkip" hidden>${esc(m.skip)}</button></div>
    <p class="small muted pm-meta">${esc(meta)}</p>
    <p class="small sendstatus ym-hide-content" id="pmStatus" role="status" aria-live="polite" hidden></p>
  </div>`;
  const c={product,lang:L.lang,endpoint,token,version,prefix,name:stem+'-test-'+L.lang+'.pdf',
    newsletterEdition:product==='temperament'?require('./temperament/copy').newsletterEdition:undefined,
    download,confirm:m.confirm,expired:m.expired,sending:m.sending,sent:m.sent,failed:m.failed};
  return {html,css,js:'('+initPaper.toString()+')('+JSON.stringify(c).replace(/</g,'\\u003c')+');\n'};
}
module.exports={render};

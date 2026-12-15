// Сборка передаёт только переводы текущей страницы и адрес API.
(function (endpoint, strings) {
  'use strict';
  // Записываем случайный секрет при покупке. Его нет ни в URL, ни в письмах.
  window.discReportProof=function(create) {
    try {
      var name='disc.report.browser', value=localStorage.getItem(name);
      if (value && /^[a-f0-9]{48}$/.test(value)) return value;
      if (create) {
        value=Array.from(crypto.getRandomValues(new Uint8Array(24)),function(n){return ('0'+n.toString(16)).slice(-2);}).join('');
        localStorage.setItem(name,value);
        return value;
      }
    } catch (_) {}
    return '';
  };
  var warnings, notes = new WeakMap();
  function domainOf(el) {
    var parts = el.value.trim().toLowerCase().split('@');
    return parts.length === 2 && parts[0] && parts[1].indexOf('.') > 0 ? parts[1] : '';
  }
  function check(event) {
    var field = event.target;
    if (!field.matches || !field.matches('input[type=email],input[autocomplete=email],input[inputmode=email]')) return;
    var domain = domainOf(field), note = notes.get(field);
    if (note) { note.hidden = true; note.style.display='none'; }
    if (!domain || !window.crypto || !window.crypto.subtle || !window.TextEncoder) return;
    // Проверяем локально. Адрес и домен не попадают в запрос.
    if (!warnings) warnings = fetch(endpoint+'/mail-warnings',{credentials:'omit',referrerPolicy:'no-referrer'})
      .then(function(r){return r.json();}).then(function(j){return j.hashes || [];})
      .catch(function(){warnings=null;return [];});
    Promise.all([warnings,window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(domain))]).then(function(values) {
      if (!field.isConnected || domainOf(field)!==domain) return;
      var hex = Array.from(new Uint8Array(values[1]),function(n){return ('0'+n.toString(16)).slice(-2);}).join('');
      if (values[0].indexOf(hex)<0) return;
      note = notes.get(field);
      if (!note) {
        note=document.createElement('span');
        note.setAttribute('role','status');
        note.style.cssText='display:block;flex-basis:100%;grid-column:1/-1;font-size:14px;line-height:1.45;margin:6px 0;padding:9px 12px;border-radius:8px;color:#704200;background:#fff2cf;white-space:normal';
        field.insertAdjacentElement('afterend',note);
        notes.set(field,note);
      }
      note.textContent=strings.warning;
      note.hidden=false;
      note.style.display='block';
    }).catch(function(){});
  }
  ['input','change','focusin'].forEach(function(type){document.addEventListener(type,check,true);});
  window.discReportAction=function(anchor,info,order,key,recheck) {
    if (!anchor || !info || !info.ok || !key || (info.status!=='paid' && !info.reportReady)) return;
    var box=anchor._reportBox;
    if (!box) {
      box=document.createElement('div');
      box.style.margin='12px 0';
      box.innerHTML='<button type="button" class="btn" style="white-space:normal;height:auto"></button><p class="small" role="status" hidden></p>';
      anchor.insertAdjacentElement('afterend',box);
      anchor._reportBox=box;
    }
    var button=box.firstChild, error=box.lastChild;
    button.textContent=info.reportReady ? strings.download : strings.check;
    button.onclick=function(){
      error.hidden=true;
      if (!info.reportReady) {
        button.disabled=true;
        recheck();
        setTimeout(function(){button.disabled=false;},4000);
        return;
      }
      button.disabled=true;
      fetch(endpoint+'/report',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
        body:JSON.stringify({order:order,key:key,proof:window.discReportProof()})})
        .then(function(r){
          if(!r.ok || !/^application\/pdf\b/i.test(r.headers.get('Content-Type') || '')) throw Error();
          return r.blob();
        }).then(function(blob){
          var a=document.createElement('a'), url=URL.createObjectURL(blob);
          a.href=url; a.download='DISC-Report.pdf'; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function(){URL.revokeObjectURL(url);},60000);
        }).catch(function(){error.textContent=strings.unavailable;error.hidden=false;})
        .then(function(){button.disabled=false;});
    };
  };
})("https://api.disc-test.org/pay",{"warning":"E-Mails an diese Domain kommen oft nicht an. Wenn möglich, gib eine andere Adresse an. Du kannst auch mit dieser fortfahren.","download":"Bericht als PDF herunterladen","check":"Prüfen, ob das PDF bereit ist","unavailable":"Die Datei ist derzeit nicht verfügbar. Bitte versuche es später erneut."});

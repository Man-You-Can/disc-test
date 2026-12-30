  {
   const todo=pending.filter(k=>k!=='tp'),owned=account?.owned;
   const time=todo.reduce((n,k)=>n+(k==='bf'&&canResume(p)?9:durations[k]),0);
   const labels=/*__ACCOUNT_TEXT__*/;
   const hint=owned?T.owned:complete?(account?labels.savedAll:T.saveLogin):
     todo.some(awaiting)?T.found:count?labels.left.replace('{n}',time):labels.catalog;
   const parts={progress:full.querySelector('.sm-progress').outerHTML,hint:esc(hint),
     line:full.querySelector('.line')?.outerHTML||'',
     action:owned?full.querySelector('a[href="#reports"]').outerHTML:full.querySelector('[data-do]')?.outerHTML||'',
     note:esc(owned?T.retention:account?T.creditRule:labels.credit)};
   full.classList.add('pfAccount');
   full.innerHTML=/*__ACCOUNT_OFFER__*/.replace(/\{\{(\w+)\}\}/g,(_,key)=>parts[key]);
  }

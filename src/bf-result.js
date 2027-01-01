// Каркас страницы DISC, данные Big Five. Все числа на графике и в тексте — процентили.
function bfResultView(T, traits, sc, advice, tier, date){
  const R=T.result, V=R.view, U=T.ui, title=V.headlines[advice.key] || R.title;
  const keys=traits.map(t=>t[0]), icon=situationIcon;
  const name=k=>T.traits[k].name, label=k=>T.aspects[k].name;
  const farthest=values=>Object.keys(values).sort((a,b)=>Math.abs(values[b]-50)-Math.abs(values[a]-50));
  const series=[keys.map(k=>sc.tr[k]), ...[0,1].map(i=>traits.map(t=>sc.asp[t[1][i]]))];
  const x=i=>10+20*i;
  const color=k=>'var(--bf-'+k+')';
  const score=(k,v)=>'<bdi>'+esc(k)+'&nbsp;<strong>'+v+'</strong></bdi>';
  const badge=keys.map(k=>'<i style="background:'+color(k)+';height:'+sc.tr[k]+'%"></i>').join('');
  const tip=/^[CN]/.test(advice.key)||advice.key==='social'?advice.load:
    /^O/.test(advice.key)||advice.key==='explore'?advice.interview:advice.space;
  const header='<header class="bf-profile sit-profile"><div><div class="rhead">'+
    '<span class="badge bf-emblem" aria-hidden="true">'+badge+'</span><div class="rtitle">'+
    '<div class="eyebrow">'+esc(R.eyebrow)+'</div><h1 tabindex="-1" id="bfTitle">'+esc(title)+'</h1></div></div>'+
    '<p class="lead">'+esc(advice.intro)+'</p><p class="result-tip">'+esc(tip.advice)+'</p></div></header>';

  function graph(){
    const grid=[0,25,50,75,100].map(v=>'<div class="gridline'+(v===50?' v12':'')+'" style="top:'+(100-v)+'%"><span>'+v+'</span></div>').join('');
    const lines=[2,1,0].map(n=>{
      const points=series[n].map((v,i)=>x(i)+','+(100-v)).join(' ');
      return '<div class="series l'+n+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="'+points+'"/></svg>'+
        series[n].map((v,i)=>{
          const k=keys[i], text=n?label(traits[i][1][n-1]):name(k);
          return '<i title="'+esc(text)+' · '+v+'" style="left:'+x(i)+'%;top:'+(100-v)+'%;--col:'+color(k)+'"></i>';
        }).join('')+'</div>';
    }).join('');
    const letters=keys.map((k,i)=>'<div class="letter" style="left:'+x(i)+'%;color:'+color(k)+'">'+k+'</div>').join('');
    const legend=V.series.map((s,n)=>'<button type="button" class="switch l'+n+'" aria-pressed="true"><i></i>'+esc(s)+'</button>').join('');
    const scales=keys.map(k=>'<div class="score bf-srow" style="--col:'+color(k)+';--v:'+sc.tr[k]+'%"><span>'+k+'</span><div>'+
      esc(name(k))+'</div><strong dir="ltr">'+sc.tr[k]+'</strong><i></i></div>').join('');
    const notable=farthest(sc.asp).filter(k=>tier(sc.asp[k])!=='mid').slice(0,3).map(k=>'<span>'+score(label(k),sc.asp[k])+'</span>').join('');
    return '<div class="dr" id="resultProfile"><section class="profile card bf-sum"><div class="chart">'+
      '<div class="head"><h2 class="label">'+esc(R.title)+'</h2><button class="hint no-print" id="bfGraph" type="button" aria-haspopup="dialog">'+icon('info')+esc(U.how)+'</button></div>'+
      '<div dir="ltr" class="plot" aria-hidden="true">'+grid+lines+letters+'</div><div class="switches">'+legend+'</div></div>'+
      '<div class="scales"><h2 class="label">'+esc(R.summary)+'</h2>'+scales+'</div>'+
      (notable?'<div class="qualities"><h2 class="label">'+esc(V.notable)+'</h2><div>'+notable+'</div></div>':'')+
      '<p class="bf-scale-note">'+esc(R.scaleCap)+'</p></section></div>';
  }

  function meaning(){
    const pair=farthest(sc.tr).slice(0,2).map(k=>score(name(k),sc.tr[k])).join(' · ');
    return '<div class="dr no-print"><section class="meaning card"><div class="copy"><h2>'+esc(U.heading)+'</h2>'+
      '<p>'+pair+(['ja','zh','zh-hant'].includes(T.lang)?'。':'. ')+esc(U.question)+'</p></div><div class="points"><h3>'+esc(U.inside)+'</h3><ul>'+
      V.points.map(p=>'<li>'+icon('check')+'<span>'+esc(p)+'</span></li>').join('')+'</ul></div></section></div>';
  }

  function highlights(){
    const items=traits.map(([k,aspects])=>'<section><h3>'+esc(name(k))+'</h3><ul>'+
      aspects.map(a=>'<li><strong>'+esc(label(a))+'</strong> · '+esc(T.aspects[a][tier(sc.asp[a])])+'</li>').join('')+'</ul></section>').join('');
    return '<div class="card bf-highlights no-print">'+items+'<section><h3>'+esc(R.title)+'</h3><p>'+
      esc(R.lead)+'</p></section></div>';
  }

  function recommendations(){
    function card(path,kind,symbol,title,copy,button){
      return '<a class="rec '+kind+'" href="'+path+'"'+(kind==='big-five'?' data-goal="bf-disc"':'')+'>'+
        '<span class="recicon">'+icon(symbol)+'</span><h3>'+esc(title)+'</h3><p>'+esc(copy)+'</p>'+
        '<span class="reclink"><span>'+esc(button)+'</span>'+icon('right')+'</span></a>';
    }
    return '<div class="dr no-print"><section class="nextsteps related"><h2>'+esc(U.related)+'</h2><div class="recgrid" id="bfRelated">'+
      card('../','big-five','five',U.discName,V.disc,R.disc.button)+
      (U.kit?card('facilitator-kit/','business','team',U.kit.h1,U.kit.text,U.kit.more):'')+'</div></section></div>';
  }

  const text=[R.eyebrow+' · '+title,date,'', ...keys.map(k=>name(k)+' — '+sc.tr[k]),'',R.scaleCap].join('\n');
  const save='<section class="share no-print" id="bfSave"><h2>'+esc(U.save)+'</h2><p class="small">'+esc(V.note)+'</p>'+
    '<div class="actions"><button type="button" class="btn secondary" id="bfShare">'+icon('share')+esc(navigator.share?U.share:U.copy)+'</button>'+
    '<button type="button" class="btn secondary" id="bfEmail">'+icon('mail')+esc(V.mail)+'</button>'+
    '<button type="button" class="btn secondary" id="bfPrint">'+'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM16 11h2"/></svg>'+esc(V.print)+'</button></div>'+
    '<p role="status" id="bfStatus"></p><textarea hidden readonly dir="auto" aria-label="'+esc(R.title)+'"></textarea></section>';

  function bind(app){
    const profile=app.querySelector('#resultProfile');
    profile.querySelectorAll('.switch').forEach((button,n)=>{
      button.onclick=()=>{
        const on=button.getAttribute('aria-pressed')==='true';
        if(on && profile.querySelectorAll('.switch[aria-pressed=true]').length===1) return;
        button.setAttribute('aria-pressed',String(!on));
        profile.querySelector('.series.l'+n).hidden=on;
      };
    });
    app.querySelector('#bfGraph').onclick=()=>{
      const rows=traits.map(([k,aspects])=>'<div><b style="color:'+color(k)+'">'+k+'</b> '+score(name(k),sc.tr[k])+
        '<div>'+aspects.map((a,i)=>esc(V.series[i+1])+' · '+score(label(a),sc.asp[a])).join('<br>')+'</div></div>').join('');
      resultDialog(profile,{editions:{close:U.close}},'bfGraphHelp',U.how,'<p>'+esc(V.graphHelp)+'</p><p>'+esc(R.lead)+'</p><div class="bf-graph-key">'+rows+'</div>');
    };
    const status=app.querySelector('#bfStatus');
    // В URL страницы и разметку не помещаем ни код BF1, ни текст письма.
    app.querySelector('#bfEmail').onclick=()=>{
      location.href='mailto:?subject='+encodeURIComponent(R.eyebrow)+'&body='+encodeURIComponent(text.replace(/\n/g,'\r\n'));
    };
    app.querySelector('#bfPrint').onclick=()=>{try{window.print();}catch(e){status.textContent=U.printNA;}};
    app.querySelector('#bfShare').onclick=async()=>{
      if(navigator.share){
        try{await navigator.share({title:R.eyebrow,text});return;}catch(e){if(e.name==='AbortError')return;}
      }
      try{await navigator.clipboard.writeText(text);status.textContent=U.copied;}
      catch(e){
        const field=app.querySelector('#bfSave textarea');
        field.hidden=false;field.value=text;field.focus();field.select();status.textContent=U.manual;
      }
    };
  }
  return {profile:header+graph(),meaning,highlights:highlights(),end:recommendations()+save,bind};
}

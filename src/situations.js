// Result screen. The printable report and admin view keep the full breakdown in template.html.
function situationIcon(key){
  var paths={
    share:'m8 10.5 7.6-4.1M8 13.5l7.6 4.1M8.45 12a2.85 2.85 0 1 1-5.7 0 2.85 2.85 0 1 1 5.7 0M20.85 5a2.85 2.85 0 1 1-5.7 0 2.85 2.85 0 1 1 5.7 0M20.85 19a2.85 2.85 0 1 1-5.7 0 2.85 2.85 0 1 1 5.7 0',
    mail:'M5 5h14q2.5 0 2.5 2.5v9Q21.5 19 19 19H5q-2.5 0-2.5-2.5v-9Q2.5 5 5 5Zm-2 2 9 6.5L21 7',
    right:'M5 12h14M13 6l6 6-6 6',chev:'m9 6 6 6-6 6',check:'m4 12 5 5L20 6',
    info:'M12 16v-5M12 7.5h.02M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
    close:'m6 6 12 12M6 18 18 6',open:'M3 3h7M3 3v7M14 3h7v7M21 14v7h-7M3 14v7h7',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    pair:'M7.5 15 3 18V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2zM20 9a2 2 0 0 1 1 2v10l-4-3h-6',
    five:'m12 2 10 7.3L18.2 21H5.8L2 9.3ZM12 5.7l5.8 5-2 7.1L8.3 16 6 10.5Z',
    team:'M15.3 7.5a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0M6 20v-1a6 5.4 0 0 1 12 0v1M5.2 5.5a3 3 0 0 0 0 5.7M18.8 5.5a3 3 0 0 1 0 5.7M1.5 19v-1.6a4 4 0 0 1 2.8-3.8M22.5 19v-1.6a4 4 0 0 0-2.8-3.8'
  };
  return '<svg class="icon dr-'+key+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}

function resultScales(sc){
  return '<div class="scales"><h2 class="label">'+t('report.statsTitle')+'</h2>'+KEYS.map(function(k){
    var v=pct(sc.net[k])+'%';
    return '<div class="score" style="--col:'+colorVar(k)+';--v:'+v+'"><span>'+k+'</span><div>'+esc(L.keys[k])+'</div><strong dir="ltr">'+v+'</strong><i></i></div>';
  }).join('')+'</div>';
}

function resultProfile(T,sc,st,cls){
  var labels=[t('report.legendNet'),t('report.legendMost'),t('report.legendLeast')];
  var values=[
    function(k){return (sc.net[k]+24)/2;},
    function(k){return sc.most[k];},
    function(k){return 24-sc.least[k];}
  ];
  function x(i){return 12.5+25*i;}
  function y(v){return (24-v)*100/24;}
  var plot='<div class="plot" role="img" dir="ltr" aria-label="'+esc(t('report.graphAria')+'. '+KEYS.map(function(k){return L.keys[k]+' '+pct(sc.net[k])+'%';}).join(', '))+'">';
  for(var v=0;v<=24;v+=6) plot+='<div class="gridline v'+v+'" style="top:'+y(v)+'%"><span>'+v+'</span></div>';
  [2,1,0].forEach(function(n){
    var points=KEYS.map(function(k,i){return x(i)+','+y(values[n](k));});
    plot+='<div class="series l'+n+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="'+points.join(' ')+'" vector-effect="non-scaling-stroke"/></svg>'+
      KEYS.map(function(k,i){return '<i style="left:'+x(i)+'%;top:'+y(values[n](k))+'%;--col:'+colorVar(k)+'"></i>';}).join('')+'</div>';
  });
  plot+=KEYS.map(function(k,i){
    return '<div class="letter" style="left:'+x(i)+'%;color:'+colorVar(k)+'">'+k+'<span>'+pct(sc.net[k])+'%</span></div>';
  }).join('')+'</div>';
  var legend=labels.map(function(title,i){
    return '<button type="button" aria-pressed="true" class="switch l'+i+'" aria-label="'+esc(title)+'"><i></i><span>'+esc(title)+'</span><b>'+esc(i?title:T.display.net)+'</b></button>';
  }).join('');
  return '<div class="dr no-print" id="resultProfile"><section class="profile card"><div class="chart">'+
    '<div class="head"><h2 class="label">'+t('report.graphTitle')+'</h2><button class="hint" id="sitGraph" type="button" aria-haspopup="dialog">'+situationIcon('info')+esc(T.display.how)+'</button></div>'+
    plot+'<div class="switches">'+legend+'</div></div>'+resultScales(sc)+
    '<div class="qualities"><h2 class="label">'+t('report.traits')+'</h2><div>'+st.traits.map(function(s){return '<span>'+esc(s)+'</span>';}).join('')+'</div></div>'+
    (cls.s?'<div class="substyle" style="--ks:'+colorVar(cls.s)+'"><b>'+t('report.secondary',{k:cls.s,name:esc(L.keys[cls.s])})+'</b> '+t('report.secondaryAddon',{addon:esc(L.addon[cls.s])})+'</div>':'')+
    '</section></div>';
}

function resultSummary(D,sc){
  var keys=KEYS.slice().sort(function(a,b){return sc.net[b]-sc.net[a];});
  var scores=keys.map(function(k){return pct(sc.net[k]);});
  function value(i){return '<strong dir="ltr">'+scores[i]+'%</strong>';}
  if(scores[0]>scores[1] && scores[1]===scores[2] && scores[2]>scores[3]){
    var fields={a:esc(L.keys[keys[0]]),b:esc(L.keys[keys[1]]),c:esc(L.keys[keys[2]]),x:value(0),y:value(1)};
    return esc(D.equal).replace(/\{([abcxy])\}/g,function(_,k){return fields[k];});
  }
  return keys.map(function(k,i){return esc(L.keys[k])+'&nbsp;'+value(i);}).join(' · ')+'.';
}

function situationHTML(T,PB,sc,cls){
  var D=T.display, benefits=[D.others,D.risk[cls.flat?'flat':cls.p],D.energy];
  return '<section id="extOffer" class="no-print" aria-labelledby="meaningTitle"><div class="dr">'+
    '<div class="meaning card"><div class="copy"><h2 id="meaningTitle">'+esc(D.heading)+'</h2>'+
    '<p>'+resultSummary(D,sc)+' '+esc(D.question)+'</p></div>'+
    '<div class="points"><h3>'+esc(D.inside)+'</h3><ul>'+benefits.map(function(b){
      return '<li>'+situationIcon('check')+'<span>'+esc(b)+'</span></li>';
    }).join('')+'</ul></div></div></div>'+editionOffer(T,PB)+'</section>';
}

function resultRecommendations(T,base){
  var D=T.display;
  function link(path,icon,title){
    return '<a class="rec '+path+'" href="'+base+path+'/"><span class="recicon">'+situationIcon(icon)+'</span><h3>'+esc(title)+'</h3>'+
      '<p>'+esc(D[icon])+'</p><span class="reclink"><span>'+esc(D[icon+'Go'])+'</span>'+situationIcon('right')+'</span></a>';
  }
  return '<div class="dr no-print"><section class="nextsteps related" aria-labelledby="moreTitle"><h2 id="moreTitle">'+esc(D.related)+'</h2><div class="recgrid">'+
    (L.content.pair?link('pair','pair',L.content.pair.result.eyebrow):'')+link('big-five','five','Big Five')+link('business','team',D.teamTitle)+'</div></section></div>';
}

function bindSituations(box,T,pf,form){
  var profile=$('#resultProfile');
  $('#shareOpen').insertAdjacentHTML('afterbegin',situationIcon('share'));
  if($('#mailOpen')) $('#mailOpen').insertAdjacentHTML('afterbegin',situationIcon('mail'));
  profile.querySelectorAll('.switch').forEach(function(button,i){
    button.onclick=function(){
      var on=button.getAttribute('aria-pressed')==='true';
      if(on && profile.querySelectorAll('.switch[aria-pressed=true]').length===1) return;
      button.setAttribute('aria-pressed',String(!on));
      profile.querySelector('.series.l'+i).hidden=on;
    };
  });
  $('#sitGraph').onclick=function(){
    resultDialog(profile,T,'graphHelp',T.display.how,profile.querySelector('.scales').outerHTML+'<p>'+t('report.howto')+'</p>');
  };

  var offer = box.querySelector('.sit-offer'), buy = offer.querySelector('.get'), code = box.querySelector('.sit-code');
  bindEditions(offer,T,pf);
  if(window.IntersectionObserver){
    var visibility = new IntersectionObserver(function(entries){
      if(!entries[0].isIntersecting || entries[0].intersectionRatio < .9) return;
      visibility.disconnect();
      payTrack('situation-price-view');
    }, {threshold:.9});
    visibility.observe(buy);
  }
  form.id = 'sitCheckout';
  form.hidden = true;
  var close = document.createElement('button');
  close.className = 'link sit-close';
  close.type = 'button';
  close.textContent = T.close;
  form.insertBefore(close, form.firstChild);
  var opener = buy;
  function openForm(button){
    opener = button;
    offer.hidden = true;
    form.hidden = false;
    if(code) code.hidden = true;
    buy.setAttribute('aria-expanded','true');
    var toggle = form.querySelector('.xcodelink');
    if(toggle && !toggle.hidden && (toggle.getAttribute('aria-expanded') === 'true') !== (button === code)) toggle.click();
    if(button === buy){
      payTrack('ext-click');
      payTrack('situation-buy', {topic:'direct', edition:pf.forms[0].edition});
      close.focus({preventScroll:true});
    }
    form.scrollIntoView({block:'start'});
  }
  buy.addEventListener('click', function(){ openForm(buy); });
  if(code) code.addEventListener('click', function(){ openForm(code); });
  close.addEventListener('click', function(){
    var codeLink = form.querySelector('.xcodelink');
    if(pf.busy || (codeLink && codeLink.hidden)) return;
    if(code) code.hidden = false;
    offer.hidden = false;
    form.hidden = true;
    buy.setAttribute('aria-expanded','false');
    opener.focus();
  });
}

// Result screen. The printable report and admin view keep the full breakdown in template.html.
function situationIcon(key){
  var paths={
    share:'m8 10.5 7.6-4.1M8 13.5l7.6 4.1M8.45 12a2.85 2.85 0 1 1-5.7 0 2.85 2.85 0 1 1 5.7 0M20.85 5a2.85 2.85 0 1 1-5.7 0 2.85 2.85 0 1 1 5.7 0M20.85 19a2.85 2.85 0 1 1-5.7 0 2.85 2.85 0 1 1 5.7 0',
    mail:'M5 5h14q2.5 0 2.5 2.5v9Q21.5 19 19 19H5q-2.5 0-2.5-2.5v-9Q2.5 5 5 5Zm-2 2 9 6.5L21 7',
    upRight:'M5 19 19 5M6 5h13v13',right:'M5 12h14M13 6l6 6-6 6',chev:'m9 6 6 6-6 6',check:'m4 12 5 5L20 6',
    info:'M12 16v-5M12 7.5h.02M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
    close:'m6 6 12 12M6 18 18 6',open:'M3 3h7M3 3v7M14 3h7v7M21 14v7h-7M3 14v7h7',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    pair:'M7.5 15 3 18V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2zM20 9a2 2 0 0 1 1 2v10l-4-3h-6',
    five:'m12 2 10 7.3L18.2 21H5.8L2 9.3ZM12 5.7l5.8 5-2 7.1L8.3 16 6 10.5Z',
    team:'M15.3 7.5a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0M6 20v-1a6 5.4 0 0 1 12 0v1M5.2 5.5a3 3 0 0 0 0 5.7M18.8 5.5a3 3 0 0 1 0 5.7M1.5 19v-1.6a4 4 0 0 1 2.8-3.8M22.5 19v-1.6a4 4 0 0 0-2.8-3.8'
  };
  return '<svg class="icon dr-'+key+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}

function resultProfile(T,sc,st,cls){
  var secondary=(cls.s?'<div class="substyle" style="--ks:'+colorVar(cls.s)+'"><b>'+t('report.secondary',{k:cls.s,name:esc(L.keys[cls.s])})+'</b> '+t('report.secondaryAddon',{addon:esc(L.addon[cls.s])})+'</div>':'');
  return discProfile(sc,st.traits,{keys:L.keys,display:T.display,t:t,esc:esc,info:situationIcon('info'),secondary:secondary});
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
  bindDiscLines(profile);
  $('#sitGraph').onclick=function(){
    resultDialog(profile,T,'graphHelp',T.display.how,profile.querySelector('.scales').outerHTML+'<p>'+t('report.howto')+'</p>');
  };

  var buy = box.querySelector('.get');
  bindEditionCheckout(box,T,pf,form,function(){
    payTrack('ext-click');
    payTrack('situation-buy', {topic:'direct', edition:pf.forms[0].edition});
  });
  if(window.IntersectionObserver){
    var visibility = new IntersectionObserver(function(entries){
      if(!entries[0].isIntersecting || entries[0].intersectionRatio < .9) return;
      visibility.disconnect();
      payTrack('situation-price-view');
    }, {threshold:.9});
    visibility.observe(buy);
  }
}

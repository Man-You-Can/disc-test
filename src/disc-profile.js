// The test and the account use the same chart. A saved net score alone
// cannot identify the original most and least answers.
function discProfile(sc,traits,{keys,display,t,esc,info,secondary=''}){
  var KEYS=['D','I','S','C'];
  function pct(n){ return Math.round((n+24)/48*100); }
  function colorVar(k){ return 'var(--'+k.toLowerCase()+')'; }
  function resultScales(sc){
    return '<div class="scales"><h2 class="label">'+t('report.statsTitle')+'</h2>'+KEYS.map(function(k){
      var v=pct(sc.net[k])+'%';
      return '<div class="score" style="--col:'+colorVar(k)+';--v:'+v+'"><span>'+k+'</span><div>'+esc(keys[k])+'</div><strong dir="ltr">'+v+'</strong><i></i></div>';
    }).join('')+'</div>';
  }
  var labels=[t('report.legendNet'),t('report.legendMost'),t('report.legendLeast')];
  var values=[
    function(k){return (sc.net[k]+24)/2;},
    function(k){return sc.most[k];},
    function(k){return 24-sc.least[k];}
  ];
  function x(i){return 12.5+25*i;}
  function y(v){return (24-v)*100/24;}
  var plot='<div class="plot" role="img" dir="ltr" aria-label="'+esc(t('report.graphAria')+'. '+KEYS.map(function(k){return keys[k]+' '+pct(sc.net[k])+'%';}).join(', '))+'">';
  for(var v=0;v<=24;v+=6) plot+='<div class="gridline v'+v+'" style="top:'+y(v)+'%"><span>'+v+'</span></div>';
  [2,1,0].forEach(function(n){
    if(n && !sc.most) return;
    var points=KEYS.map(function(k,i){return x(i)+','+y(values[n](k));});
    plot+='<div class="series l'+n+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="'+points.join(' ')+'" vector-effect="non-scaling-stroke"/></svg>'+
      KEYS.map(function(k,i){return '<i style="left:'+x(i)+'%;top:'+y(values[n](k))+'%;--col:'+colorVar(k)+'"></i>';}).join('')+'</div>';
  });
  plot+=KEYS.map(function(k,i){
    return '<div class="letter" style="left:'+x(i)+'%;color:'+colorVar(k)+'">'+k+'<span>'+pct(sc.net[k])+'%</span></div>';
  }).join('')+'</div>';
  var legend=labels.map(function(title,i){
    if(!sc.most) return i?'':'<span class="switch l0"><i></i>'+esc(title)+'</span>';
    return '<button type="button" aria-pressed="true" class="switch l'+i+'" aria-label="'+esc(title)+'"><i></i><span>'+esc(title)+'</span><b>'+esc(i?title:display.net)+'</b></button>';
  }).join('');
  return '<div class="dr no-print" id="resultProfile"><section class="profile card"><div class="chart">'+
    '<div class="head"><h2 class="label">'+t('report.graphTitle')+'</h2><button class="hint" id="sitGraph" type="button" aria-haspopup="dialog">'+info+esc(display.how)+'</button></div>'+
    plot+'<div class="switches">'+legend+'</div></div>'+resultScales(sc)+
    (traits.length?'<div class="qualities"><h2 class="label">'+t('report.traits')+'</h2><div>'+traits.map(function(s){return '<span>'+esc(s)+'</span>';}).join('')+'</div></div>':'')+
    secondary+'</section></div>';
}

function bindDiscLines(profile){
  profile.querySelectorAll('button.switch').forEach(function(button,i){
    button.onclick=function(){
      var on=button.getAttribute('aria-pressed')==='true';
      if(on && profile.querySelectorAll('.switch[aria-pressed=true]').length===1) return;
      button.setAttribute('aria-pressed',String(!on));
      profile.querySelector('.series.l'+i).hidden=on;
    };
  });
}

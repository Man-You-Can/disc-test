// Один расчёт профиля для результата теста, карточки на главной и страницы расширенного отчёта.
function score(r){
  var most={D:0,I:0,S:0,C:0}, least={D:0,I:0,S:0,C:0}, net={};
  for(var i=0;i<24;i++){ most[BLOCK_KEYS[i][r.m[i]]]++; least[BLOCK_KEYS[i][r.l[i]]]++; }
  KEYS.forEach(function(k){ net[k]=most[k]-least[k]; });
  return {most:most, least:least, net:net};
}
function classify(sc){
  var ord = KEYS.slice().sort(function(a,b){ return sc.net[b]-sc.net[a]; });
  var p=ord[0], s=ord[1];
  var sec = sc.net[s]>0 && sc.net[s] >= Math.max(3, Math.round(sc.net[p]*0.4));
  return {p:p, s:sec?s:null, key:p+(sec?s:''), flat: sc.net[p]<=2};
}
function reportExcerptHTML(key){
  var text = REPORT_EXCERPTS.profiles[key];
  if(!text) return '';
  return '<aside class="report-excerpt no-print"><strong>'+esc(REPORT_EXCERPTS.heading)+'</strong><p>'+esc(text)+'</p></aside>';
}

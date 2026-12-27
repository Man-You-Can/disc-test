// Only known help IDs, never the typed search, message, address or order number.
function helpEvent(event,id){
  try{
    if(localStorage.getItem('disc.nostat')==='1'||!window.ym||!window.DISC_ANALYTICS?.ym)return;
    const params={Help:{[event]:id||'index'}};
    window.ym(window.DISC_ANALYTICS.ym,'params',params);
    window.discTrack?.('help-'+event,params);
  }catch{}
}

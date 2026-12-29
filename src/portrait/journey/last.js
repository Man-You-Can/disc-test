if(h==='#last'){
    const r=lsGet('disc.last');
    const valid=a=>Array.isArray(a)&&a.length===24&&a.every(i=>Number.isInteger(i)&&i>=0&&i<4);
    if(r&&valid(r.m)&&valid(r.l)&&r.m.every((v,i)=>v!==r.l[i])&&Number.isFinite(Date.parse(r.t))){
      renderReport(r,{own:true,viaLink:true});return true;
    }
  }

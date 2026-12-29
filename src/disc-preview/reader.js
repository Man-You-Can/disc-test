// All profiles in one locale file: never send the profile, scores or result URL to fetch a preview.
var discPages = (function(config){
  var arm=__PREVIEW_ARM__;
  function assignment(at){return Number.isSafeInteger(at) && at>=config.from?arm(at):null;}
  var ui=config.ui, packs=Object.create(null), keys=['D','I','S','C'];
  function load(url){
    if(packs[url]) return packs[url];
    var request=new AbortController(), timer=setTimeout(function(){request.abort();},12000);
    packs[url]=fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:request.signal}).then(function(response){
      if(!response.ok) throw Error('Preview unavailable');
      return response.json();
    }).then(function(data){
      if(!data.shared || !data.profiles) throw Error('Incomplete preview');
      return data;
    }).catch(function(err){delete packs[url]; throw err;}).finally(function(){clearTimeout(timer);});
    return packs[url];
  }
  function fmt(str,args){return str.replace(/\{(\w+)\}/g,function(_,k){return args[k];});}
  function pct(n){return Math.round((n+24)/48*100);}
  function level(n){return n<=20?'vlow':n<=40?'low':n<=60?'mid':n<=80?'high':'vhigh';}
  function assemble(data,sc,cls){
    var p=data.profiles[cls.key], b=data.shared, net=sc.net;
    var order=keys.slice().sort(function(x,y){return net[y]-net[x];});
    var a=order[0], s=order[1], ap=pct(net[a]), sp=pct(net[s]);
    var low=p.cases[order[3]] || Object.values(p.cases)[0];
    // Older saved results can have net scores only. Do not infer the two counts.
    var html=!sc.most||!sc.least?'':'<p class="dp-legend">'+b.tiles_intro+'</p><div class="dp-tiles">'+order.map(function(k){
      return '<div><b class="dp-'+k+'">'+k+'</b><span>'+b.tile_most+' <strong>'+sc.most[k]+'</strong></span>'+
        '<span>'+b.tile_least+' <strong>'+sc.least[k]+'</strong></span><small>'+b.tile[k][level(pct(net[k]))]+'</small></div>';
    }).join('')+'</div>';
    var note=cls.flat?b.flat:ap<=70?fmt(cls.s?b.moderate_pair:b.moderate,{k:a,s:s}):'';
    if(note) html+='<p class="dp-note">'+note+'</p>';
    var gap=net[a]===net[s]?'equal':net[a]-net[s]<=2?'close':net[s]===Math.max(3,Math.round(net[a]*.4))?'edge':'mid';
    html+=p.intro.replace(/<!--notflat-->([\s\S]*?)<!--\/notflat-->/g,cls.flat?'':'$1')
      .replace('%%pure_flat_tail%%',cls.flat?b.pure_flat_tail:'')
      .replace('%%pure_second%%',fmt(b.pure_second[sp>60?'gt60':sp>50?(cls.flat && b.pure_second.flat_gt50?'flat_gt50':'gt50'):'le50'],{k:s,name:b.styles[s].name,pct:sp}))
      .replace('%%pair_second%%',fmt(b.pair_second[gap],{a:a,b:s,a_pct:ap,b_pct:sp,a_name:b.styles[a].name,b_name:b.styles[s].name}));
    order.slice(0,2).forEach(function(k){
      var v=pct(net[k]);
      html+='<p><b>'+fmt(b.scale_head,{k:k,pct:v,name:b.styles[k].name,en:b.styles[k].en})+'</b> '+b.scale[k][level(v)]+'</p>';
    });
    return [html,low[0],p.first+low[1],p.stress].map(function(page){
      return page.replace(/class="(card|blind|sub|lab)"/g,'class="dp-$1"');
    });
  }
  function assembleBrief(data,sc,cls,titles){
    var p=data.profiles[cls.key], b=data.shared, net=sc.net[cls.p], band=level(pct(net));
    var lead=net<=2?'<p>'+b.flat+'</p>':band==='vhigh' && p.lead?p.lead:b.scale[cls.p][band];
    return [lead+p.pair].concat(p.pages).map(function(page,i){
      return '<h2>'+esc(titles[i])+'</h2>'+page+'<p class="dp-note">'+esc(i===3 && p.more?p.more:b.more[i])+'</p>';
    });
  }
  function icon(path){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  }
  function button(cls,text,label){
    return '<button type="button" class="dp-'+cls+'"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+text+'</button>';
  }
  function attach(box,sc,cls,e,group,product,at){
    var variant=assignment(at)||'A', brief=variant==='B';
    var meta=config.meta[cls.key];
    var readOnly=group===null;
    if(!meta || (!readOnly && !group.forms[0])) return;
    var loc=meta.loc, titles=[fmt(ui.meaning,{n:pct(sc.net[cls.p]),k:cls.p})].concat(meta.titles,meta.scenario);
    var root=box.querySelector('.dp-preview'), pages;
    function current(){return !readOnly && group.forms[0].edition==='premium'?1:0;}
    function refresh(){
      if(!root) return;
      root.querySelectorAll('.dp-cards button>span+span>small').forEach(function(tag,i){
        var label=pageNum(i===3?1:current(),i)+(i===3?' · '+e.premium:'');
        if(tag.textContent!==label) tag.textContent=label;
      });
    }
    var article=product?group.forms[0].form:box;
    function pageNum(ed,i){ return fmt(ui.page,{n:loc[ed][i+1]}); }
    function fetchPages(){
      return load(brief?config.briefUrl:config.url).then(function(data){
        if(!pages) pages=brief?assembleBrief(data,sc,cls,titles):assemble(data,sc,cls);
        return pages;
      });
    }
    function price(ed){
      return article.querySelectorAll(product?'.edition-form bdi':'.plan .rates bdi')[ed];
    }
    function select(ed){
      if(group.busy) return;
      var radio=article.querySelector((product?'.edition-form':'.plan')+' input[value='+(ed?'premium':'standard')+']');
      if(!radio.checked) radio.click();
      var target=product?radio:box.querySelector('.sit-offer').hidden?box.querySelector('.sit-checkout input:not([type=hidden])'):box.querySelector('.get');
      if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'center'});}
    }
    function render(ed,index){
      var count=ed?4:3, paper=false, zoom=false, d=document.createElement('dialog');
      var title=meta.name+' · '+(ed?e.premium:e.standard);
      d.className='dp-reader ym-hide-content no-print';
      d.setAttribute('data-nosnippet','');
      d.setAttribute('aria-label',title);
      d.innerHTML='<div class="dp-top"><div><strong>'+esc(title)+'</strong><span>'+esc(ui.note)+'</span></div>'+
        '<div class="dp-mode">'+button('text',esc(ui.text))+button('pdf',esc(ui.pdf))+'</div>'+
        button('close',icon('m6 6 12 12M6 18 18 6'),e.close)+'</div>'+
        '<div class="dp-mid"><div class="dp-index">'+titles.slice(0,count).map(function(t,i){
          return button('tab','<small>'+esc(pageNum(ed,i))+'</small><span>'+esc(t)+'</span>',pageNum(ed,i)+' · '+t);
        }).join('')+'</div><div class="dp-view" tabindex="0" role="region"></div></div>'+
        '<div class="dp-bottom">'+button('prev',icon('M15 5l-7 7 7 7'),e.prev)+
        '<bdi aria-live="polite"></bdi>'+button('next',icon('M9 5l7 7-7 7'),e.next)+
        (readOnly?'':button('pick',esc(ui.choose)+'&nbsp;· <bdi></bdi>'))+'</div>';
      var q=function(x){return d.querySelector(x);}, view=q('.dp-view'), tabs=d.querySelectorAll('.dp-tab');
      var priceText=price(ed), pick=q('.dp-pick');
      function update(){pick.querySelector('bdi').textContent=priceText.textContent;pick.disabled=group.busy || !priceText.textContent;}
      var prices;
      if(pick){
        prices=new MutationObserver(update);
        prices.observe(priceText,{childList:true,subtree:true,characterData:true});
        update();
      }
      function fit(){
        var mode=q('.dp-mode');
        d.style.setProperty('--dp-tabs',mode.offsetTop+'px');
        d.classList.toggle('dp-tight',mode.offsetWidth+count*38+38>d.clientWidth);
        var sheet=q('.dp-sheet');
        if(!sheet || !paper || !d.open) return;
        var size=16;
        sheet.style.fontSize=size+'px';
        while(sheet.scrollHeight>1075 && size>9){size-=.5;sheet.style.fontSize=size+'px';}
        var h=Math.max(1075,sheet.scrollHeight), scale=zoom?1:Math.min(1,(view.clientWidth-24)/760,(view.clientHeight-24)/h);
        scale=Math.max(.12,scale);
        sheet.style.transform='scale('+scale+')';
        sheet.parentNode.style.width=(760*scale)+'px';
        sheet.parentNode.style.height=(h*scale)+'px';
        sheet.parentNode.classList.toggle('dp-zoom',zoom);
      }
      var sizes=window.ResizeObserver?new ResizeObserver(fit):null;
      if(sizes) sizes.observe(view);
      function draw(i){
        index=(i+count)%count;
        zoom=false;
        q('.dp-text').setAttribute('aria-pressed',String(!paper));
        q('.dp-pdf').setAttribute('aria-pressed',String(paper));
        tabs.forEach(function(el,k){el.setAttribute('aria-current',k===index?'page':'false');});
        q('.dp-bottom bdi').textContent=(index+1)+' / '+count;
        view.setAttribute('aria-label',titles[index]);
        if(!pages) return;
        var head='<div class="dp-running"><span>Selfmio &nbsp; / &nbsp; DISC · '+esc(meta.name)+'</span><b>'+esc(pageNum(ed,index))+'</b></div>';
        var content=head+(!brief && (index===0 || index===3)?'<h2>'+esc(index===3?ui.stress:titles[index])+'</h2>':'')+pages[index];
        view.classList.toggle('dp-paper',paper);
        view.innerHTML=paper?'<div class="dp-frame"><div class="dp-sheet dp-copy">'+content+'</div></div>':'<div class="dp-copy">'+content+'</div>';
        fit();
        view.scrollTop=view.scrollLeft=0;
      }
      function start(){
        view.textContent='…';
        view.setAttribute('aria-busy','true');
        fetchPages().then(function(){
          view.removeAttribute('aria-busy');
          if(d.open) draw(index);
        }).catch(function(){
          view.removeAttribute('aria-busy');
          view.innerHTML=button('retry',esc(ui.retry));
          q('.dp-retry').onclick=start;
        });
      }
      q('.dp-close').onclick=function(){d.close();};
      if(pick) pick.onclick=function(){if(!group.busy){d.close();select(ed);}};
      q('.dp-prev').onclick=function(){draw(index-1);};
      q('.dp-next').onclick=function(){draw(index+1);};
      q('.dp-text').onclick=function(){paper=false;draw(index);};
      q('.dp-pdf').onclick=function(){paper=true;draw(index);};
      tabs.forEach(function(tab,i){tab.onclick=function(){draw(i);};});
      var rtl=document.documentElement.dir==='rtl'?-1:1, startTouch, skip=0;
      view.addEventListener('touchstart',function(ev){startTouch=ev.touches.length===1?ev.touches[0]:null;},{passive:true});
      view.addEventListener('touchend',function(ev){
        if(!startTouch || zoom) return;
        var end=ev.changedTouches[0], dx=end.clientX-startTouch.clientX, dy=end.clientY-startTouch.clientY;
        if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.6){
          skip=Date.now()+400;draw(index+(dx<0?rtl:-rtl));
        }
      },{passive:true});
      view.onclick=function(ev){
        if(!ev.target.closest('.dp-frame') || Date.now()<skip) return;
        zoom=!zoom;fit();view.scrollTop=view.scrollLeft=0;
      };
      d.onkeydown=function(ev){
        ev.stopPropagation();
        if(ev.key==='ArrowRight' || ev.key==='ArrowLeft'){
          ev.preventDefault();draw(index+(ev.key==='ArrowRight'?rtl:-rtl));
        }else if(paper && ev.target===view && (ev.key==='Enter'||ev.key===' ')){
          ev.preventDefault();zoom=!zoom;fit();
        }
      };
      d.onclick=function(ev){
        if(ev.target!==d) return;
        var r=d.getBoundingClientRect();
        if(ev.clientX<r.left || ev.clientX>r.right || ev.clientY<r.top || ev.clientY>r.bottom) d.close();
      };
      d.onclose=function(){if(sizes) sizes.disconnect();if(prices) prices.disconnect();d.remove();};
      document.body.appendChild(d);
      d.showModal();
      view.focus({preventScroll:true});
      draw(index);fit();
      if(!pages) start();
      if(document.fonts) document.fonts.ready.then(fit);
      if(window.discTrack) window.discTrack('ext-page-sample');
    }
    if(root){
      root.dataset.previewArm=variant;
      root.classList.add('ym-hide-content');
      root.setAttribute('data-nosnippet','');
      root.innerHTML='<h2 id="meaningTitle">'+esc(ui.title)+'</h2><p>'+esc(brief?config.hint:ui.hint)+'</p><div class="dp-cards">'+
        titles.map(function(t,i){
          return '<button type="button" aria-haspopup="dialog"><span class="dp-leaf" aria-hidden="true"></span>'+
            '<span><small></small>'+esc(t)+'</span>'+
            icon('M5 19 19 5M6 5h13v13')+'</button>';
        }).join('')+'</div>';
      if(!readOnly) group.forms[0].refreshPreview=refresh;
      refresh();
      root.querySelectorAll('button').forEach(function(el,i){
        el.onclick=function(){render(i===3?1:current(),i);};
      });
      // Text thumbnails use the same local data as the reader, without loading sample PDFs.
      function leaves(){
        fetchPages().then(function(){
          root.querySelectorAll('.dp-leaf').forEach(function(leaf,i){
            leaf.innerHTML='<span class="dp-copy"><span class="dp-running">Selfmio · DISC &nbsp; / &nbsp; '+esc(meta.name)+'</span>'+pages[i]+'</span>';
          });
        }).catch(function(){ /* keep the captions and allow retry on click */ });
      }
      leaves();
    }
    if(!product&&!readOnly){
      e.sampleLength=e.sampleLength.map(function(value,i){return value.replace(/\d+/,loc[i][0]);});
      box.querySelectorAll('.plan .count .page-estimate').forEach(function(node,i){
        node.textContent=node.textContent.replace(/\d+/,loc[i][0]);
      });
    }
  }
  function report(group,e){
    var sample=document.getElementById('sample'), grid=document.querySelector('.xsample');
    if(!sample || !grid || !discPages.pending) return;
    var intro=sample.nextElementSibling;
    if(intro && intro.tagName==='P') intro.remove();
    grid.remove();
    var container=document.createElement('section');
    container.id='sample';
    container.className='dp-preview dp-product no-print';
    sample.replaceWith(container);
    attach(document,discPages.pending.sc,discPages.pending.cls,e,group,true,discPages.pending.at);
  }
  return {attach:attach,report:report,assignment:assignment};
})(__DISC_PAGES_CONFIG__);

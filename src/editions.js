// The approximate length describes the full report. Only the viewer counts sample pages.
function editionVolume(e,key){
  var basic=key==='standard';
  return esc(basic?e.small:e.large).replace(/ /g,'&nbsp;')+' <span class="divide" aria-hidden="true">·</span> '+
    '<span class="page-estimate">≈&nbsp;'+esc(e.sampleLength[basic?0:1]).replace(/ /g,'&nbsp;')+'</span>';
}

// The same two editions and checkout serve the saved result and the result screen.
function homeEditionHTML(card,T,pay){
  var bf=!!card.resultHref, profile=bf?'bfLastProfile':'lastProfile';
  var open=esc(card.open)+situationIcon('upRight');
  return '<section id="'+(bf?'bfLastOffer':'lastOffer')+'" class="home-offer" aria-labelledby="'+profile+'">'+
    '<div class="home-profile">'+card.badge+
    '<div class="home-identity"><div class="home-date">'+esc(card.label)+'</div><h2 id="'+profile+'">'+esc(card.name)+'</h2></div>'+
    (bf?'<a id="bfShowLast" class="link home-open" href="'+esc(card.resultHref)+'">'+open+'</a>':
        '<button id="showLast" type="button" class="link home-open">'+open+'</button>')+'</div>'+
    '<p class="home-pitch">'+esc(card.pitch)+'</p>'+
    editionOffer(T,{pay:pay},true,bf?'bf-':'')+'</section>';
}

function editionOffer(T,PB,home,prefix){
  // Both saved results can be on the same page. Keep radio groups and ARIA references independent.
  prefix=prefix || '';
  var e=T.editions, D=T.display;
  function text(long,short){
    if(long===short) return esc(long);
    return '<span class="long">'+esc(long)+'</span><span class="short">'+esc(short)+'</span>';
  }
  function card(key){
    var basic=key==='standard', start=basic?0:3;
    var sheets=[basic?3:4,2,key].map(function(n){
      return '<img src="'+e.path+n+'-s.webp" loading="lazy" alt="">';
    }).join('');
    return '<article class="plan '+key+'">'+(basic?'<span class="best" id="'+prefix+'best">'+esc(e.recommended)+'</span>':'')+
      '<label class="select '+(basic?'basic':'more')+'"><span class="heading">'+
      '<input type="radio" name="'+(prefix?'bfEdition':'discEdition')+'" aria-label="'+esc(e[key+'Name'])+'" aria-describedby="'+(basic?prefix+'best ':'')+prefix+key+'-count" value="'+key+'"'+(basic?' checked':'')+'>'+
      '<svg class="radio" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="9" stroke="currentColor" fill="none" stroke-width="1.6"/><circle class="dot" cx="10" cy="10" r="5" fill="currentColor"/></svg>'+
      '<strong>'+esc(e[key])+'</strong></span><span class="count" id="'+prefix+key+'-count">'+editionVolume(e,key)+'</span>'+
      '<span class="rates"><b><bdi>'+(basic?'':esc(e.priceText))+'</bdi></b>'+(basic?'<s class="report-regular" hidden></s>':'')+'</span>'+
      '<span class="detail">'+(basic?'<span class="overview">'+esc(D.overview)+'</span><span class="report-discount" hidden></span>':text(e.includes,D.includes))+'</span>'+
      '<span class="features">'+e.items.slice(start,start+3).map(function(item,i){
        return '<span>'+(basic?situationIcon('check'):'<i aria-hidden="true">+</i>')+text(item,D.compact[i+start])+'</span>';
      }).join('')+'</span></label>'+
      '<button class="samples" type="button" data-sample="'+key+'" aria-haspopup="dialog" aria-label="'+esc(D.excerpt+' · '+e[key+'Name'])+'">'+
      '<span class="sheets">'+sheets+'</span><span class="look">'+situationIcon('eye')+'<span>'+(home?esc(D.excerptShort):text(D.excerpt,D.excerptShort))+'</span></span></button></article>';
  }
  return '<div class="sit-offer dr" id="'+prefix+'choice"><div class="offers" role="radiogroup" aria-label="'+esc(e.choose)+'">'+card('standard')+card('premium')+'</div>'+
    '<div class="sit-buy"><button type="button" class="primary get" aria-controls="'+prefix+'sitCheckout" aria-expanded="false"><span aria-live="polite"></span>'+situationIcon('right')+'</button></div>'+
    '<div class="footnote"><span>'+(home?esc(D.delivery):text(T.delivery,D.delivery))+'</span><i>·</i><span>'+esc(T.payment)+'</span></div>'+
    '<div class="under"><button type="button" class="compare seeAll" aria-haspopup="dialog">'+esc(e.compare)+'</button>'+
    (PB.pay.code?'<button type="button" class="compare sit-code">'+esc(PB.pay.code.link)+'</button>':'')+'</div></div>';
}

function resultDialog(parent,T,id,title,body){
  var d=document.createElement('dialog');
  d.id=id;
  d.setAttribute('aria-label',title);
  d.innerHTML='<div class="dhead"><h2>'+esc(title)+'</h2><button class="exit" type="button" aria-label="'+esc(T.editions.close)+'">'+situationIcon('close')+'</button></div>'+body;
  d.querySelector('.exit').onclick=function(){d.close();};
  d.onclick=function(ev){
    if(ev.target!==d) return;
    var r=d.getBoundingClientRect();
    if(ev.clientX<r.left || ev.clientX>r.right || ev.clientY<r.top || ev.clientY>r.bottom) d.close();
  };
  d.onclose=function(){d.remove();};
  parent.appendChild(d);
  d.showModal();
  return d;
}

function viewFragments(offer,T,key){
  var e=T.editions, D=T.display, premium=key==='premium';
  var pages=[key,2,3].concat(premium?[4]:[]), index=0;
  var captions=T.captions.slice();
  if(e.sampleName) captions[0]=e[key+'Name'];
  var total=e.sampleLength[premium?1:0].match(/\d+/)[0];
  var d=resultDialog(offer,T,'sample',e[key+'Name'],
    '<div class="sub"><span>'+esc(e.sampleName || D.preview.replace('{name}',L.profiles.I.name))+'</span>'+
    '<span class="previewExtent">'+esc(D.visible.replace('{shown}',pages.length).replace('{total}',total))+'</span></div>'+
    '<div class="pager" dir="ltr"><button type="button" aria-label="'+esc(e.prev)+'">'+situationIcon('chev')+'</button>'+
    '<div class="thumbnails">'+pages.map(function(n,i){
      return '<button type="button" aria-label="'+esc(captions[i])+'"><img src="'+e.path+n+'-s.webp" alt=""></button>';
    }).join('')+'</div><button type="button" aria-label="'+esc(e.next)+'">'+situationIcon('chev')+'</button></div>'+
    '<div class="fragmentTitle" aria-live="polite"></div><div class="viewer"><img alt="" draggable="false"></div>'+
    '<button type="button" class="zoomBtn">'+situationIcon('open')+'<span></span></button>');
  var viewer=d.querySelector('.viewer'), picture=viewer.querySelector('img'), zoomBtn=d.querySelector('.zoomBtn');
  var thumbs=d.querySelectorAll('.thumbnails button'), arrows=d.querySelectorAll('.pager>button');
  function zoom(on){
    viewer.classList.toggle('zoom',on);
    viewer.scrollTop=viewer.scrollLeft=0;
    zoomBtn.querySelector('span').textContent=on?D.fit:D.zoom;
  }
  function draw(i){
    index=(i+pages.length)%pages.length;
    zoom(false);
    picture.src=e.path+pages[index]+'.webp';
    picture.alt=captions[index];
    d.querySelector('.fragmentTitle').textContent=picture.alt;
    thumbs.forEach(function(el,k){el.setAttribute('aria-current',k===index?'page':'false');});
  }
  thumbs.forEach(function(el,i){el.onclick=function(){draw(i);};});
  arrows[0].onclick=function(){draw(index-1);};
  arrows[1].onclick=function(){draw(index+1);};
  d.onkeydown=function(ev){
    if(ev.key!=='ArrowLeft' && ev.key!=='ArrowRight') return;
    ev.preventDefault();
    draw(index+(ev.key==='ArrowRight'?1:-1));
  };
  var start=null,skipUntil=0;
  viewer.addEventListener('touchstart',function(ev){start=ev.touches.length===1?ev.touches[0]:null;},{passive:true});
  viewer.addEventListener('touchend',function(ev){
    if(!start || viewer.classList.contains('zoom')) return;
    var end=ev.changedTouches[0], dx=end.clientX-start.clientX, dy=end.clientY-start.clientY;
    if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.5){
      skipUntil=Date.now()+400;
      draw(index+(dx<0?1:-1));
    }
  },{passive:true});
  zoomBtn.onclick=function(){zoom(!viewer.classList.contains('zoom'));};
  picture.onclick=function(){if(Date.now()>skipUntil) zoomBtn.click();};
  draw(0);
}


function bindEditions(offer,T,group,onPrice){
  var e=T.editions, f=group.forms[0], price=offer.querySelector('.basic bdi'), old=offer.querySelector('.report-regular');
  var note=offer.querySelector('.report-discount'), action=offer.querySelector('.get span');
  var name=document.createElement('h3');
  name.className='edition-name';
  f.form.prepend(name);
  function write(node,value){ if(node.textContent!==value) node.textContent=value; }
  // The standard card must continue to follow live prices and expiry even with Premium selected.
  f.editionPrice=function(html,on,regular,minutes){
    var tmp=document.createElement('span');
    tmp.innerHTML=html;
    var prior=tmp.querySelector('.xold'), amount=(tmp.querySelector('.xnew')||tmp).textContent;
    var saved=Math.round(regular*100)-Math.round(f.price*100);
    write(price,amount);
    old.hidden=!prior;
    if(prior) write(old,prior.lastChild.textContent);
    note.hidden=!on;
    offer.querySelector('.overview').hidden=on;
    var compared=offer.querySelector('[data-pick=standard] bdi');
    if(compared) write(compared,amount);
    if(on) write(note,f.saleMode?f.dealS.textContent:T.priceNote.replace('{saving}',discNum(saved/100)).replace('{period}',reportPeriod(T,minutes).replace(/ /g,'\u00a0')));
    var premium=f.edition==='premium';
    if(premium){ amount=e.priceText; f.price=e.price; f.until=0; }
    write(action,T.buy.replace('{amount}',function(){return amount.replace(/ /g,'\u00a0');}));
    if(onPrice && offer.isConnected) onPrice(e[f.edition+'Name']+' · '+amount);
    return premium?'<span class="xnew">'+esc(amount)+'</span>':html;
  };
  function select(){
    f.edition=offer.querySelector('input:checked').value;
    name.innerHTML=esc(e[f.edition+'Name'])+' · '+editionVolume(e,f.edition);
    group.paint();
  }
  offer.addEventListener('change',select);
  select();
  offer.querySelectorAll('.samples').forEach(function(button){
    button.onclick=function(){viewFragments(offer,T,button.dataset.sample);};
  });
  offer.querySelector('.seeAll').onclick=function(){
    var d=resultDialog(offer,T,'compare',e.compare,
      '<div class="columns"><span></span><strong>'+esc(e.standard)+'</strong><strong>'+esc(e.premium)+'</strong></div>'+
      '<ul>'+e.sections.map(function(section,i){
        return '<li><span>'+esc(section)+'</span>'+(i<8?situationIcon('check'):'<span class="dash">—</span>')+situationIcon('check')+'</li>';
      }).join('')+(e.num?'<li><span></span><b>'+esc(e.num[0])+'</b><b>'+esc(e.num[1])+'</b></li>':'')+'</ul><div class="buttons">'+['standard','premium'].map(function(key){
        return '<button type="button" data-pick="'+key+'" aria-pressed="'+(key===f.edition)+'">'+esc(e[key])+'<bdi>'+esc(key==='standard'?price.textContent:e.priceText)+'</bdi></button>';
      }).join('')+'</div>');
    d.querySelectorAll('[data-pick]').forEach(function(b){
      b.onclick=function(){
        offer.querySelector('input[value="'+b.dataset.pick+'"]').checked=true;
        select();
        d.close();
        offer.querySelector('.get').focus();
      };
    });
  };
}

function bindHomeEditions(box,T,pf,form){
  var buy=box.querySelector('.get'), barText='';
  if(new URLSearchParams(location.search).get('edition')==='premium'){
    box.querySelector('input[value=premium]').checked=true;
  }
  bindEditionCheckout(box,T,pf,form,null,function(text){
    barText=text;
    if(window.discXbar) window.discXbar.text(text);
  });
  // Не перекрываем карточки и форму второй кнопкой. Напоминание появляется после прокрутки блока.
  if(window.IntersectionObserver && window.discXbar){
    var observer=new IntersectionObserver(function(entries){
      if(!box.isConnected){ observer.disconnect(); return; }
      var entry=entries[entries.length-1];
      xbar({show:!entry.isIntersecting && entry.boundingClientRect.bottom<=0,go:function(){
        if(form.hidden) buy.click();
        else form.scrollIntoView({block:'center'});
        var email=form.querySelector('input[type=email]');
        if(email) email.focus({preventScroll:true});
      }});
      window.discXbar.text(barText);
    });
    observer.observe(document.getElementById('bfLastOffer') || box);
  }
}

function bindEditionCheckout(box,T,pf,form,onBuy,onPrice){
  var offer=box.querySelector('.sit-offer'), buy=offer.querySelector('.get'), code=offer.querySelector('.sit-code');
  bindEditions(offer,T,pf,onPrice);
  form.id = buy.getAttribute('aria-controls');
  form.classList.add('sit-checkout');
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
      if(onBuy) onBuy();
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

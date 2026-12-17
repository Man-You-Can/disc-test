// The example is a sample participant. Page counts vary by language and profile.
function editionOffer(T, PB){
  var e=T.editions;
  function sheets(key){
    return '<span class="pages" aria-hidden="true">'+(key==='standard'?[3,key]:[4,3,key]).map(function(n){
      return '<img src="'+e.path+n+'-s.webp" loading="lazy" alt="">';
    }).join('')+'</span>';
  }
  function card(key){
    var basic=key==='standard';
    return '<label class="version '+(basic?'basic':'more')+'">'+
      (basic?'<span class="reco">'+esc(e.recommended)+'</span>':'')+
      '<span class="versionTop"><input type="radio" name="discEdition" value="'+key+'"'+(basic?' checked':'')+'><span class="versionTitle">'+esc(e[key])+'</span></span>'+
      '<span class="size">'+esc(basic?e.small:e.large)+'</span>'+
      '<span class="priceRow">'+(basic?'<bdi></bdi><s class="report-regular" hidden></s>':'<bdi>'+esc(e.priceText)+'</bdi>')+'</span>'+
      (basic?'<span class="little report-discount" hidden></span>':'<span class="little">'+esc(e.includes)+'</span>')+
      sheets(key)+'<span class="detailsList">'+e.items.slice(basic?0:3,basic?3:6).map(function(item,i){
        if(!e.compact) return '<span>'+esc(item)+'</span>';
        return '<span><span class="long">'+esc(item)+'</span><span class="short">'+esc(e.compact[i+(basic?0:3)])+'</span></span>';
      }).join('')+'</span></label>';
  }
  return '<section class="sit-offer" id="choice" aria-labelledby="pickTitle">'+
    '<div class="pickTop"><h2 id="pickTitle">'+esc(e.choose)+'</h2><button class="link seeAll" type="button" aria-haspopup="dialog">'+esc(e.compare)+'</button></div>'+
    '<div class="options" role="radiogroup" aria-labelledby="pickTitle">'+card('standard')+card('premium')+'</div>'+
    '<div class="sit-buy"><button type="button" class="btn get" aria-controls="sitCheckout" aria-expanded="false"><span aria-live="polite"></span>'+situationIcon('forward')+'</button></div>'+
    '<div class="once">'+esc(T.delivery)+' <i>·</i> '+esc(T.payment)+'</div>'+
    '<div class="pickLinks"><button type="button" class="link samples" aria-haspopup="dialog">'+esc(e.sample)+'</button>'+
    (PB.pay.code?'<button type="button" class="link sit-code">'+esc(PB.pay.code.link)+'</button>':'')+'</div></section>';
}

function bindEditions(offer,T,group){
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
    if(on) write(note,f.saleMode?f.dealS.textContent:T.priceNote.replace('{saving}',discNum(saved/100)).replace('{period}',reportPeriod(T,minutes).replace(/ /g,'\u00a0')));
    var premium=f.edition==='premium';
    if(premium){ amount=e.priceText; f.price=e.price; f.until=0; }
    write(action,T.buy.replace('{amount}',function(){return amount.replace(/ /g,'\u00a0');}));
    return premium?'<span class="xnew">'+esc(amount)+'</span>':html;
  };
  function select(){
    f.edition=offer.querySelector('input:checked').value;
    write(name,e[f.edition+'Name']+' · '+(f.edition==='standard'?e.small:e.large));
    group.paint();
  }
  offer.addEventListener('change',select);
  select();
  function open(sample){
    var d=document.createElement('dialog'), premium=f.edition==='premium';
    var title=sample?e[f.edition+'Name']+' · '+e.sampleLength[premium?1:0]:e.compare;
    d.className='edition-dialog';
    d.setAttribute('aria-label',title);
    d.innerHTML='<div class="dhead"><h2>'+esc(title)+'</h2><button class="exit" type="button" aria-label="'+esc(e.close)+'">×</button></div><div class="dbody"></div>';
    var b=d.querySelector('.dbody');
    if(sample){
      var pages=[f.edition,2,3].concat(premium?[4]:[]), index=0;
      b.innerHTML='<p>'+esc(e.sampleCaption)+'</p><img class="slide" alt="'+esc(e.sample)+'"><div class="pager">'+
        '<button type="button" class="btn secondary" aria-label="'+esc(e.prev)+'">←</button><span aria-live="polite"></span>'+
        '<button type="button" class="btn secondary" aria-label="'+esc(e.next)+'">→</button></div>';
      function show(delta){
        index=(index+delta+pages.length)%pages.length;
        b.querySelector('img').src=e.path+pages[index]+'.webp';
        b.querySelector('.pager span').textContent=(index+1)+' / '+pages.length;
      }
      var buttons=b.querySelectorAll('button');
      buttons[0].onclick=function(){show(-1);};
      buttons[1].onclick=function(){show(1);};
      d.onkeydown=function(ev){if(ev.key==='ArrowRight'||ev.key==='ArrowLeft')show(ev.key==='ArrowRight'?1:-1);};
      show(0);
    }else{
      b.innerHTML=['standard','premium'].map(function(key,i){
        return '<div class="sumrow"><span>'+esc(e[key])+'</span><bdi class="cost">'+esc(i?e.priceText:price.textContent)+'</bdi></div>'+
          (i?'<p>'+esc(e.includes)+'</p>':'')+'<ol start="'+(i?9:1)+'">'+e.sections.slice(i?8:0,i?13:8).map(function(s){return '<li>'+esc(s)+'</li>';}).join('')+'</ol>';
      }).join('');
    }
    d.querySelector('.exit').onclick=function(){d.close();};
    d.addEventListener('click',function(ev){if(ev.target===d)d.close();});
    d.addEventListener('close',function(){d.remove();});
    offer.appendChild(d);
    d.showModal();
  }
  offer.querySelector('.seeAll').onclick=function(){open(false);};
  offer.querySelector('.samples').onclick=function(){open(true);};
}

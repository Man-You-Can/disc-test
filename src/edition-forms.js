// The two forms on /extended-report/ share the selected edition, just like the email field.
function editionForms(group, c){
  var e=c.editions, esc=c.esc;
  initReportBar(group,c);
  // The original links explicitly advertised all 13 sections at the old price.
  var query=new URLSearchParams(location.search);
  if(document.querySelector('.edition-facts') && query.get('v')!=='2' && /^(mail|pdf|nl|sale2?)$/.test(query.get('src')||'') && resultFromUrl()){
    document.querySelectorAll('.edition-detail').forEach(function(node){node.hidden=true;});
    document.querySelector('.edition-facts').textContent=e.standardName+' · '+e.large;
    document.getElementById('editionCompare').hidden=true;
    document.getElementById('legacyCompare').hidden=false;
    var cover=document.querySelector('.xsample a');
    if(cover){
      cover.href=cover.href.replace('-i-premium.', '-i-1.');
      var img=cover.querySelector('img');
      img.src=img.src.replace('-i-premium-', '-i-1-');
    }
    return;
  }
  var displayedPrice, priceNodes=document.querySelectorAll('[data-report-price]');
  var selected = query.get('edition') === 'premium' ? 'premium' : 'standard';
  group.forms.forEach(function(f){
    var box=document.createElement('fieldset');
    box.className='edition-form';
    box.innerHTML='<legend>'+esc(e.choose)+'</legend>'+['standard','premium'].map(function(key,index){
      var items=(e.compact||e.items).slice(index*3,index*3+3).join(' · ');
      return '<label><input type="radio" name="edition" value="'+key+'"'+(key===selected?' checked':'')+'>'+
        '<span><strong>'+esc(e[key])+'</strong> · '+esc(index?e.large:e.small)+'</span>'+
        '<bdi>'+esc(index?e.priceText:'')+'</bdi><small>'+esc(index?e.includes+' + '+items:items)+'</small></label>';
    }).join('');
    f.form.prepend(box);
    f.edition=selected;
    f.editionPrice=function(html){
      if(displayedPrice!==html){
        displayedPrice=html;
        priceNodes.forEach(function(el){ el.innerHTML=html; });
      }
      var tmp=document.createElement('span');
      tmp.innerHTML=html;
      var amount=(tmp.querySelector('.xnew')||tmp).textContent, line=box.querySelector('bdi');
      if(line.textContent!==amount) line.textContent=amount;
      if(f.edition==='standard') return html;
      f.price=e.price;
      f.until=0;
      return '<span class="xnew">'+esc(e.priceText)+'</span>';
    };
    box.addEventListener('change',function(ev){
      group.forms.forEach(function(other){
        other.edition=ev.target.value;
        if(other.refreshPreview) other.refreshPreview();
        other.form.querySelector('input[value="'+other.edition+'"]').checked=true;
        other.st.hidden=true;
      });
      group.paint();
    });
  });
  group.paint();
  if(typeof discPages!=='undefined' && discPages.pending) discPages.report(group,e);
}

// Only /extended-report/ loads this script. Keep the bar hidden until both
// checkout sections have reported their initial visibility.
function initReportBar(group,c){
  var last=c.lsGet('disc.last'), first=group.forms[0];
  if(!last || !last.t || !last.m || !last.l || !first || !window.IntersectionObserver) return;
  function dismissed(){
    try{ return sessionStorage.getItem('disc.xbar')==='off'; }catch(e){ return false; }
  }
  function bought(){ return !!(c.lsGet('disc.pay') || {}).done; }
  if(dismissed() || bought()) return;
  var bar=document.createElement('div');
  bar.className='xbar no-print';
  bar.id='extBar';
  bar.innerHTML='<button type="button" class="btn" id="extBarGo"></button>'+
    '<button type="button" class="xbar-x" id="extBarX" aria-label="'+c.esc(c.barClose)+'" title="'+c.esc(c.barClose)+'">×</button>';
  var go=bar.firstChild;
  document.body.appendChild(bar);
  group.updateBar=function(){
    // Read the rendered amount so discounts, legacy links and both editions agree with checkout.
    var price=first.form.querySelector('.price .xnew') || first.form.querySelector('.price');
    var name=first.edition==='premium' ? c.editions.premiumName : c.editions.standardName;
    var label=price ? name+' · '+price.textContent : name;
    if(go.textContent!==label) go.textContent=label;
  };
  group.updateBar();
  var sections=group.forms.map(function(f){ return f.form.closest('.xbuy'); });
  var visible=new Set(sections);
  function sync(){
    var show=visible.size===0 && !dismissed() && !bought();
    bar.classList.toggle('show',show);
    document.body.classList.toggle('has-xbar',show);
  }
  var observer=new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    });
    sync();
  });
  sections.forEach(function(section){ observer.observe(section); });
  window.addEventListener('pageshow',sync);
  window.addEventListener('storage',sync);
  group.hideBar=function(){
    group.updateBar=null;
    observer.disconnect();
    window.removeEventListener('pageshow',sync);
    window.removeEventListener('storage',sync);
    document.body.classList.remove('has-xbar');
    bar.remove();
  };
  bar.lastChild.addEventListener('click',function(){
    try{ sessionStorage.setItem('disc.xbar','off'); }catch(e){}
    group.hideBar();
  });
  go.addEventListener('click',function(){
    payTrack('ext-bar');
    first.input.scrollIntoView({behavior:'smooth',block:'center'});
    first.input.focus({preventScroll:true});
  });
}

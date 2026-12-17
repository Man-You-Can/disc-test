// The two forms on /extended-report/ share the selected edition, just like the email field.
function editionForms(group, e, esc){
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
      if(!e.sampleName && window.discXbar && f.form.isConnected){
        window.discXbar.text(f.edition==='premium' ? e.premiumName+' · '+e.priceText : e.standardName+' · '+amount);
      }
      if(f.edition==='standard') return html;
      f.price=e.price;
      f.until=0;
      return '<span class="xnew">'+esc(e.priceText)+'</span>';
    };
    box.addEventListener('change',function(ev){
      group.forms.forEach(function(other){
        other.edition=ev.target.value;
        other.form.querySelector('input[value="'+other.edition+'"]').checked=true;
        other.st.hidden=true;
      });
      group.paint();
    });
  });
  group.paint();
}

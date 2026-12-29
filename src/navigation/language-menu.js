  /* выпадающий список языков */
  (function(){
    var box=$('#langSel'), btn=$('#langBtn'), menu=$('#langMenu');
    if(!box||!btn||!menu) return;
    var items=[].slice.call(menu.querySelectorAll('a[data-lang]'));
    function open(){
      items.forEach(function(a){ a.href=langHref(a.getAttribute('data-lang')); });
      menu.hidden=false; btn.setAttribute('aria-expanded','true');
      var cur=menu.querySelector('a[aria-selected="true"]')||items[0]; try{ cur.focus({preventScroll:true}); }catch(e){ cur.focus(); }
    }
    function close(focusBtn){ if(menu.hidden) return; menu.hidden=true; btn.setAttribute('aria-expanded','false'); if(focusBtn) btn.focus(); }
    btn.addEventListener('click', function(){ menu.hidden ? open() : close(false); });
    btn.addEventListener('keydown', function(e){ if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); open(); } });
    menu.addEventListener('keydown', function(e){
      var i=items.indexOf(document.activeElement), n=items.length;
      if(e.key==='Escape'){ e.preventDefault(); close(true); }
      else if(e.key==='ArrowDown'){ e.preventDefault(); items[(i+1)%n].focus(); }
      else if(e.key==='ArrowUp'){ e.preventDefault(); items[(i-1+n)%n].focus(); }
      else if(e.key==='Home'){ e.preventDefault(); items[0].focus(); }
      else if(e.key==='End'){ e.preventDefault(); items[n-1].focus(); }
      else if(e.key==='Tab'){ close(false); }
    });
    document.addEventListener('click', function(e){ if(!box.contains(e.target)) close(false); });
  })();

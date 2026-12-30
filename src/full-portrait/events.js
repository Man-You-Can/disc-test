function toggle(open){el('menu').setAttribute('aria-expanded',String(open));el('links').classList.toggle('open',open)}
document.addEventListener('click',e=>{
 const hit=e.target.closest('button,a');
 if(hit===el('menu')){toggle(!el('links').classList.contains('open'));return}
 toggle(false);
 if(!hit)return;
 if(hit.matches('a[href^="#"]')){e.preventDefault();const node=el(hit.getAttribute("href").slice(1));if(node===document.body)window.scrollTo(0,0);else if(node)window.scrollTo({top:Math.max(0,node.getBoundingClientRect().top+window.scrollY-document.querySelector(".header").offsetHeight-6)}) ;return}
 const d=hit.dataset;
 if('sample' in d){showPage(Number(d.sample))}
 else if('scene' in d){scene(Number(d.scene));el('inside').scrollIntoView()}
 else if('close' in d)hit.closest('dialog').close();

});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el('links').classList.contains('open')){toggle(false);el('menu').focus()}});
reader.addEventListener('click',e=>{
 const box=reader;
 if(e.target!==box)return;
 let r=box.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()
});
scene(0);

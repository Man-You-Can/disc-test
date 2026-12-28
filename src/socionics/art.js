'use strict';
module.exports='<svg class="sc-art" viewBox="0 0 174 174" aria-hidden="true">'+Array.from({length:16},(_,i)=>{
 const x=6+42*(i%4),y=6+42*Math.floor(i/4),fill=['#1b786d','#d89749','#6c64ba','#4397ab'][(i%4+Math.floor(i/4))%4];
 return '<g transform="translate('+x+' '+y+') rotate('+(90*((i+Math.floor(i/4)*2)%4))+' 17 17)" fill="'+fill+'"><path d="M1 1h32v10a22 22 0 0 1-22 22H1z" opacity="'+(i%3===0?'.48':'1')+'"/><circle cx="10" cy="10" r="5" fill="#fff" opacity=".85"/></g>';
}).join('')+'</svg>';

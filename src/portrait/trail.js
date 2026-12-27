'use strict';
function portraitTrail(T,esc){
const routeIcon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const icons={
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  job:'<rect x="2.5" y="7" width="19" height="13.5" rx="2.4"/><path d="M8 7V5a1.8 1.8 0 0 1 2-1.8h4A1.8 1.8 0 0 1 16 5v2M3 12.5c5 2 13 2 18 0M12 13v3"/>',
  heart:'<path d="M12 20 4.2 12.4C-1 6.7 6.4.8 11 5.4l1 1.1 1-1.1c4.6-4.6 12 1.3 6.8 7Z"/>',
  disc:'<path d="M5 19v-8m5 8V4m5 15v-5m5 5V7" stroke-width="2.6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  replay:'<path d="M4.6 8a8.6 8.6 0 1 1-1 6M4 3v5.5h5.5"/><path d="M10 9v6l5-3z" fill="currentColor" stroke-width="1"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="2.4"/>',
  history:'<path d="M3 11a9 9 0 1 1 2.4 7M3 4v7h6M12 7v5l3 2"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h6"/>',
  folder:'<path d="M2 7V5a1 1 0 0 1 1-1h6l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zm0 3h20"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  spark:'<path d="m10 3 1.6 5.2a5 5 0 0 0 3.2 3.2L20 13l-5.2 1.6a5 5 0 0 0-3.2 3.2L10 23l-1.6-5.2a5 5 0 0 0-3.2-3.2L1 13l5.2-1.6a5 5 0 0 0 2.2-3.2zm9-2v6m-3-3h6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>',
  lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>',
  flag:'<path d="M5 22V4c6-5 9 4 16 0v11c-8 3-10-5-16 0"/>'
};
const flight=(x,y,s=1,c='#133f41')=>`<path transform="translate(${x} ${y}) rotate(-8) scale(${s})" fill="none" stroke="${c}" stroke-linecap="round" stroke-width="1.8" d="M-11 -4Q-4 -5 0 1Q3 -6 11 -7"/>`;
function forest(x,n,step,y,slope,size,color){
 return '<g fill="'+color+'">'+Array.from({length:n},(_,i)=>{
   const h=size*(.35+.65*Math.pow(Math.sin(i*17.213+4.4),2)),py=y+slope*i;
   return `<path transform="translate(${x+i*step} ${py}) scale(${h/40})" d="M0-40 -5-22 -2-23 -7-14 -4-15 -9-4 -1-6 -1 3 1 3 1-6 9-4 4-15 7-14 2-23 5-22Z"/>`
 }).join('')+'</g>';
}
// Coordinates are in the same local units as the mountain artwork.
// Each cubic ends at the next section of the portrait.
const stops=[[70,228],[155,207],[245,181],[189,138],[293,114],[348,56]];
const turns=[
 [101,224,99,199],
 [184,213,284,213],
 [218,158,135,166],
 [212,118,269,133],
 [347,91,271,89]
];
const trailPart=i=>'M'+stops[i]+' C'+turns[i]+' '+stops[i+1];
const trailLine='M'+stops[0]+turns.map((t,i)=>' C'+t+' '+stops[i+1]).join('');
function peaks(){
 return `<defs>
 <linearGradient id="ridge" x1="0" x2=".24" y1="0" y2="1"><stop stop-color="#81aaf4"/><stop offset="1" stop-color="#3562ba"/></linearGradient>
 <linearGradient id="valley" x2="0" y2="1"><stop stop-color="#658ecf"/><stop offset="1" stop-color="#3359a2"/></linearGradient>
 <linearGradient id="green" x2=".85" y2=".6"><stop stop-color="#4086a9"/><stop offset="1" stop-color="#295892"/></linearGradient>
 <linearGradient id="sunset" x2=".4" y2="1"><stop stop-color="#ffc16a"/><stop offset="1" stop-color="#ffe4a0"/></linearGradient>
 <path id="frontHill" d="M-5 174 53 162 89 148 127 138 144 128 165 130 222 100 243 104 279 81 301 88 336 56 359 56 388 79 401 82 465 133V272H-5Z"/>
 <clipPath id="slope"><use href="#frontHill"/></clipPath>
 </defs>
 <circle cx="356" cy="69" r="52" fill="url(#sunset)"/><circle cx="356" cy="69" r="59" stroke="#f8be5b" fill="none" stroke-width="1"/>
 <g fill="#fff" opacity=".77">
 <path d="M78 53q3-5 15-5c2-13 22-13 26-4q11-3 15 5 10 0 16 4Z"/>
 <path d="M239 67q3-5 17-6c2-10 15-10 18-3q10-2 14 5l13 4Z"/>
 <path d="M390 48q8-6 15-5c2-9 13-9 16-2q8-2 10 4l13 3Z"/></g>
 ${flight(175,46,.7,'#325078')}${flight(196,33,.52,'#325078')}${flight(203,54,.43,'#325078')}
 <g transform="translate(40 43)"><circle r="17" stroke="#6288af" fill="none" opacity=".53"/>
 <path d="M0 -23 4 -4 23 0 4 4 0 23 -4 4 -23 0 -4 -4Z" fill="#6990b7"/>
 <path d="M0 -23V0L-4 -4Z M0 0H23L4 4ZM0 0V23L4 4ZM0 0H-23L-4 -4Z" fill="#fff"/>
 <path d="M0 -23 4 -4 0 0Z" fill="#e86a45"/><circle r="2" fill="#224573"/>
 <text y="-26" font-size="10" text-anchor="middle" fill="#375884" font-weight="600">${T.lang==="ru"?"С":"N"}</text></g>
 <path d="M0 94 27 76 52 96 87 70 107 85 121 77 165 108 220 65 235 74 246 68 275 90 315 70 381 115 423 69 456 92V242H0Z" fill="#b3cff5"/>
 <path d="M0 92 40 122 73 94 91 103 146 63 162 78 175 82 202 108 244 91 266 106 284 92 324 110 385 97 412 111 464 75V240H0Z" fill="#87aee6"/>
 <path d="M146 63 175 82 205 112 153 94 127 115 132 89Z" fill="#6693da"/>
 <path d="M112 88 146 63 162 78 175 82 188 95 161 85 157 89 145 77 132 89 133 81Z" fill="#f1f8ff"/>
 <path d="M0 128 24 113 69 126 86 119 133 143 182 114 218 136 334 99 377 112 406 102 460 75V251H0Z" fill="#6593d9"/>
 <path d="M10 151H206L146 189 15 180Z" fill="#a6e2fc"/>
 <path d="M31 159H106M44 155H77M18 164H64" stroke="#e5f6ff" stroke-width="1.8" stroke-linecap="round"/>
 <path d="M0 123Q41 140 91 169L0 189Z" fill="#4776bc"/>
 ${forest(0,17,5,129,2.4,22,'#4776bc')}
 <use href="#frontHill" fill="url(#ridge)"/>
 <g clip-path="url(#slope)">
 <path d="M354 46 341 69 360 73 343 113 396 99 367 136 454 164V64Z" fill="#4169b5"/>
 <path d="M391 82 409 101 380 94 436 136 456 110Z" fill="#34579d"/>
 <path d="M247 110 292 86 327 94 302 101 288 125 227 131Z" fill="#8bbaf0"/>
 <path d="M-5 189 213 155 260 155 352 115 400 139 454 109V260H-5Z" fill="url(#valley)"/>
 <path d="M-7 183Q69 134 234 193Q320 224 392 172L454 244V267H-5Z" fill="url(#green)"/>
 <g fill="none" stroke="#d4e5ff" stroke-width=".8" opacity=".26">
 ${Array.from({length:16},(_,i)=>`<path transform="translate(${-2*i} ${i*8})" d="M-8 146C65 127 118 160 177 121S249 142 336 64Q348 52 384 66T509 149"/>`).join('')}
 </g>
 </g>
 <path d="M303 87 336 56H359L388 79 401 82 416 94 382 84 370 87 359 76 345 86 342 73 320 88 324 80Z" fill="#f6fbff"/>
 <path d="M345 86 354 65 370 87 361 70 382 84 373 68 389 80 359 56Z" fill="#cbe0fc"/>
 <path d="M359 56V13" stroke="#1b3570" stroke-width="2.6" stroke-linecap="round"/>
 <path fill="#fa593a" d="M360 14C374 8 383 23 401 21L387 29 394 35C381 35 374 23 360 29Z"/>
 <path d="M359 14Q373 8 386 20 372 16 359 21Z" fill="#ff8758"/>
 <circle cx="359" cy="12" r="2.3" fill="#17386c"/>
 <g fill="#2b5593"><path d="M462 116Q396 118 357 156T270 218L457 223Z"/></g>
 ${forest(342,23,5.6,172,-2.5,35,'#2b5593')}
 <path fill="#224681" d="M-2 159Q60 170 110 196L52 204 0 210ZM264 217 356 174 376 170 438 124 466 115V270H276Z"/>
 ${forest(0,17,5,167,1.8,46,'#224681')}${forest(305,24,7,203,-3.3,36,'#224681')}
 <path d="M-4 203 44 185 116 218 214 252 299 211 353 214 458 146V273H-5Z" fill="#163976"/>
 ${forest(296,17,11,220,-4.2,62,'#163976')}
 <path d="M-6 220Q42 198 88 232T229 248Q293 229 372 215T470 178V273H-8Z" fill="#0f2a59"/>
 ${forest(3,6,6,224,-.3,65,'#0f2a59')}${forest(117,11,10,261,-.1,28,'#0f2a59')}${forest(318,15,10,232,-2.6,72,'#0f2a59')}
 <g transform="translate(28 197)"><path d="M1 14 15 1 32 14V27H1Z" fill="#f8cd7b"/><path d="M16 4H36L47 14V27H28V14Z" fill="#a6603c"/>
 <path d="M5 8V0H10V9" fill="#7e4c40"/><path fill="#f15d33" d="M-3 15 14 -1H36L50 15H27L14 3 2 15Z"/>
 <path d="M0 15 14 1 28 15H50" stroke="#ff9764" stroke-width="2" fill="none"/>
 <path d="M8 16h8v11H8ZM20 16h5v5h-5Z" fill="#183766"/><path d="M33 16h4v6h-4Zm7 0h4v6h-4Z" fill="#ffdf88"/></g>`;
}
function hiker(){
 return `<g class="walker" pointer-events="none">
 <ellipse cx="0" cy="0" rx="14" ry="4" fill="#132c58" opacity=".35"/>
 <g class="stride" stroke-linecap="round" stroke-linejoin="round">
 <g class="back-leg"><path d="M1-19 -5-10 -9-4" stroke="#162a4e" stroke-width="6" fill="none"/><path d="M-9-5 -12-1 -5-1" stroke="#101d32" stroke-width="4" fill="none"/></g>
 <g class="front-leg"><path d="M1-18 7-13 7-3" stroke="#1e375c" stroke-width="6.3" fill="none"/><path d="M6-4 7-1 13-1" stroke="#111e36" stroke-width="4" fill="none"/></g>
 <g class="torso">
 <path d="M0-36 -5-21 7-17 10-31Z" stroke="#632d29" stroke-width="2"/>
 <path d="M-5-33 Q3-40 9-33L9-17Q3-14-6-18Z" fill="#ff6732" stroke="#923326" stroke-width="1.3"/>
 <path d="M-4-31 Q-2-34 4-33L2-18 -6-19Z" fill="#dc3f22"/>
 <rect x="-14" y="-35" width="13" height="19" rx="4" transform="rotate(10 -8 -25)" fill="#ffb331" stroke="#273459" stroke-width="1.6"/>
 <rect x="-14" y="-37" width="15" height="6" rx="2.5" transform="rotate(10 -8 -25)" fill="#384669" stroke="#16264c" stroke-width="1.2"/>
 <path d="M-12-24 -5-23 -6-19 -13-20Z" fill="#ee742f"/><path d="M-7-31 -8-27" stroke="#694128" stroke-width="2"/>
 <path d="M-1-42Q0-48 8-46Q13-45 12-40L14-38 12-37Q12-33 9-33L3-34Z" fill="#ffcf97" stroke="#542f2a" stroke-width="1.1"/>
 <path d="M-2-42Q-3-35 5-35L6-41Z" fill="#362640"/><circle cx="10.1" cy="-40" r=".95" fill="#2b2442"/>
 <path d="M-2-42Q-1-51 8-49 14-48 13-42Z" fill="#fb5c32" stroke="#9e312b" stroke-width="1.2"/>
 <path d="M-2-42 14-42" stroke="#ac3526" stroke-width="3.3"/><circle cx="5" cy="-50" r="2.8" fill="#ff792f"/>
 <path d="M-2-34 9-33" stroke="#f9bd40" stroke-width="3"/>
 <g class="pole"><path d="M18-32 14-1" stroke="#152641" stroke-width="1.9"/><path d="M17-32 17-27" stroke="#192745" stroke-width="3.5"/>
 <path d="M4-30 9-23 16-27" fill="none" stroke="#9a392a" stroke-width="7"/><path d="M4-30 9-23 16-27" fill="none" stroke="#ff7336" stroke-width="5"/><circle cx="17" cy="-28" r="3" fill="#192c50"/></g>
 </g></g></g>`
}
function mountainMap(path,n,link){
 const label=T.filled.replace('{n}',n);
 return `<div class="map" role="group" dir="ltr" aria-label="${esc(label)}">
 <svg viewBox="0 0 450 258" class="mountains" aria-hidden="true">
 ${peaks()}
 <g fill="none" stroke-linecap="round" stroke-linejoin="round">
 <path d="${trailLine}" stroke="#193678" stroke-opacity=".44" stroke-width="7"/>
 <path d="${trailLine}" stroke="#fff" stroke-width="3.8" stroke-dasharray="3.4 7"/>
 ${turns.map((_,i)=>`<path class="trail-segment" d="${trailPart(i)}" stroke="#ffd057" stroke-width="4.8" opacity="${i<n?1:0}"/>`).join('')}
 </g>
 <circle fill="#ffcf54" stroke="#fff" stroke-width="2" cx="70" cy="228" r="5"/>
 ${hiker()}</svg>
 ${path.map((k,i)=>{
  const [x,y]=stops[i+1];
  const desc=esc((i+1)+'. '+T.titles[k]+' · '+(i<n?T.myTests:T.take));
  return `<a href="${link(k)}" class="waypoint" aria-label="${desc}" title="${desc}" style="left:${100*x/450}%;top:${100*y/258}%"><span>${routeIcon('check',15)}<b>${i+1}</b></span></a>`;
 }).join('')}
 </div>`;
}
let trailFrame=0;
function locateWalker(map,stage){
 const legs=map.querySelectorAll('.trail-segment');
 const stop=Math.floor(stage),index=Math.min(4,stop),part=stage-index;
 const line=legs[index], length=line.getTotalLength(), distance=length*part;
 const {x,y}=line.getPointAtLength(distance);
 const walking=part>0&&part<1;
 const face=walking?Math.sign(line.getPointAtLength(Math.min(length,distance+2)).x-line.getPointAtLength(Math.max(0,distance-2)).x)||1:1;
 const swing=walking?Math.sin(stage*Math.PI*10):0;
 const traveler=map.querySelector('.walker');
 traveler.setAttribute('transform',`translate(${x} ${y-3}) scale(${face} 1)`);
 traveler.querySelector('.torso').setAttribute('transform',`translate(0 ${-Math.abs(swing)*1.6})`);
 traveler.querySelector('.front-leg').setAttribute('transform',`rotate(${swing*24} 1 -18)`);
 traveler.querySelector('.back-leg').setAttribute('transform',`rotate(${-swing*24} 1 -18)`);
 traveler.querySelector('.pole').setAttribute('transform',`rotate(${-swing*11} 4 -30)`);
 legs.forEach((leg,i)=>{
  leg.setAttribute('opacity',i<stage?1:0);
  if(i===index&&walking) leg.setAttribute('stroke-dasharray',distance+' '+(length+1));
  else leg.removeAttribute('stroke-dasharray');
 });
 map.querySelectorAll('.waypoint').forEach((el,i)=>{
  el.classList.toggle('reached',i<stop);
  el.classList.toggle('here',!walking&&i+1===stop);
 });

}
function climb(from,to){
 cancelAnimationFrame(trailFrame);
 const map=document.querySelector('#profile .map');
 if(!map)return;
 if(from>=to||matchMedia('(prefers-reduced-motion: reduce)').matches){locateWalker(map,to);return}
 const begin=performance.now()+130;
 const duration=to-from>2?850:1190;
 locateWalker(map,from);
 const tick=time=>{
  if(!map.isConnected)return;
  const t=Math.max(0,(time-begin)/duration);
  if(t>=to-from){locateWalker(map,to);return}
  const i=Math.floor(t),u=Math.min(1,(t-i)/.88);
  locateWalker(map,from+i+u*u*(3-2*u));
  trailFrame=requestAnimationFrame(tick);
 };
 trailFrame=requestAnimationFrame(tick);
}
return {icon:routeIcon,draw:mountainMap,climb};
}

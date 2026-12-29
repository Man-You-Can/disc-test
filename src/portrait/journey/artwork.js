// Static illustration. All IDs, routes and gradients are scoped to one map.
function journeyArt(rank,groups){
const routeIcon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const icons={
  checklist:'<path d="m3 6 1.6 1.6L8 4m3 2h10M3 12l1.6 1.6L8 10m3 2h10M3 18l1.6 1.6L8 16m3 2h10"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  job:'<rect x="2.5" y="7" width="19" height="13.5" rx="2.4"/><path d="M8 7V5a1.8 1.8 0 0 1 2-1.8h4A1.8 1.8 0 0 1 16 5v2M3 12.5c5 2 13 2 18 0M12 13v3"/>',
  heart:'<path d="M12 20 4.2 12.4C-1 6.7 6.4.8 11 5.4l1 1.1 1-1.1c4.6-4.6 12 1.3 6.8 7Z"/>',
  disc:'<path d="M5 19v-8m5 8V4m5 15v-5m5 5V7" stroke-width="2.6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="2.4"/>',
  history:'<path d="M3 11a9 9 0 1 1 2.4 7M3 4v7h6M12 7v5l3 2"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h6"/>',
  folder:'<path d="M2 7V5a1 1 0 0 1 1-1h6l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zm0 3h20"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  settings:'<circle cx="12" cy="12" r="3.2"/><path d="M9.6 4.5 10 2h4l.4 2.5 2.9 1.7 2.4-.9 2 3.4-2 1.7v3.2l2 1.7-2 3.4-2.4-.9-2.9 1.7L14 22h-4l-.4-2.5-2.9-1.7-2.4.9-2-3.4 2-1.7v-3.2l-2-1.7 2-3.4 2.4.9Z"/>',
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
Object.assign(icons,{
 duo:'<g stroke-width="1.7"><path d="M9 10H6l-3.5 2.7V5.3A2.3 2.3 0 0 1 4.8 3H14a2 2 0 0 1 2 2v1"/><path d="M12 8h7.5a2 2 0 0 1 2 2v9l-3.8-3H12a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z" fill="currentColor" fill-opacity=".12"/><path d="M14 12h.2m3 0h.2" stroke-width="2.2"/></g>',
 team:'<circle cx="12" cy="8" r="3.1"/><path d="M6.5 20v-1.6a5.5 4.2 0 0 1 11 0V20M4.6 6a2.8 2.8 0 0 0 0 5.5m14.8-5.5a2.8 2.8 0 0 1 0 5.5M4 14.5Q1.5 15 1.5 18v1m18.5-4.5q2.5.5 2.5 3.5v1"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="5" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m7.7 10.6 7.6-4.2m-7.6 7 7.6 4.2"/>',
 mail:'<rect x="2" y="4.5" width="20" height="15" rx="2.5"/><path d="m3 6 9 7 9-7"/>',
 arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>',
 mountain:'<path d="m2 19 7-15 5 10 3-6 5 11H2Zm4-8 3 2 3-2"/>',prize:'<path d="M7 3h10v7a5 5 0 0 1-10 0Zm0 2H3v2q0 5 4 5m10-7h4v2q0 5-4 5m-5 3v5m-5 1h10"/>',
 moon:'<path d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 eye:'<path d="M2 12Q12-3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',plus:'<path d="M12 5V19M5 12H19"/>',
 stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',star:'<path d="m12 2 3.2 6.5 7.2 1-5.2 5 1.2 7.2-6.4-3.4-6.4 3.4 1.2-7.2-5.2-5 7.2-1Z" fill="currentColor" stroke-width="1"/>'
});
const emblems=[
 icons.flag,
 '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
 '<path d="m1 19 8-14 5 9 3-5 6 10ZM6 10l3 2 3-2"/>',
 '<path fill="currentColor" d="M14 2 4 14h7l-1 8 10-13h-7Z"/>',
 '<circle cx="12" cy="12" r="9.5"/><path d="m17 7-3 7-7 3 3-7Z" fill="currentColor"/>',
 icons.prize
];
function medalArt(i,won){
 const colors=['#c15512','#166792','#2957b6','#087860','#7149a7','#a45a0a'];
 const edge=won?'#ad6216':'light-dark(#96a5b8,#687891)',disc=won?colors[i]:'light-dark(#e2e8f1,#364255)';
 const border=won?'#ffd36a':'light-dark(#c6d1df,#56677d)',rim=won?'#fff4b1':'light-dark(#f6f9fd,#7d899d)';
 const ink=won?'#fff7d4':'light-dark(#617189,#acbdd0)',tail=won?['#c64c2e','#168a99','#2c57b9','#168877','#8e5bbe','#c54c29'][i]:'light-dark(#abbacb,#51627a)';
 return '<svg class="insignia '+(won?'won':'')+'" viewBox="0 0 48 53" aria-hidden="true">'+
 '<path fill="'+tail+'" d="M14 29 6 51l9-4 5 5 4-18 4 18 5-5 9 4-8-22Z"/>'+
 '<path fill="'+rim+'" opacity=".65" d="M15 34 10 47l2-1 5-12Zm18 0 5 13-2-1-5-12Z"/>'+
 '<circle cx="24" cy="23" r="19.6" fill="'+edge+'"/><circle cx="24" cy="21.4" r="19.25" fill="'+border+'" stroke="'+edge+'" stroke-width=".8"/>'+
 '<path d="M6 22a18 18 0 0 1 36 0" fill="none" stroke="'+rim+'" stroke-width="2.1"/>'+
 '<circle cx="24" cy="21.4" r="15.3" fill="'+disc+'" stroke="'+rim+'" stroke-width="1.25"/>'+
 '<path d="M10 20Q15 4 31 9L14 29Q11 26 10 20" fill="'+rim+'" opacity=".14"/>'+
 '<g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="color:'+ink+'" transform="translate(13.2 10.4) scale(.9)">'+emblems[i]+'</g>'+
 (won?'<path d="m38 0 1.6 5.3L45 7l-5.4 1.4L38 14l-1.6-5.6L31 7l5.4-1.7Z" fill="#ffdb65" stroke="#ba7918" stroke-width=".5"/>':
 '<circle cx="38" cy="36" r="8.2" fill="var(--paper)" stroke="'+border+'" stroke-width="1.1"/><path d="M35.5 35v-1.8a2.5 2.5 0 0 1 5 0V35" stroke="var(--sub)" stroke-width="1.6" fill="none"/><rect x="34" y="34.5" width="8" height="6.1" rx="1.4" fill="var(--sub)"/>')+'</svg>';
}
const stops=[[42,257],[107,227],[194,199],[144,151],[241,132],[308,72],[472,178],[561,92],[718,209],[801,151],[869,65],[1096,126]];
const curves=[
 'C61 239 87 221 107 227','C145 241 219 231 194 199','C179 181 98 180 144 151',
 'C182 128 226 165 241 132','C251 109 268 83 308 72',
 'C347 80 350 140 388 178 Q420 202 450 177 Q462 171 472 178',
 'C531 210 555 175 509 151 C473 133 520 112 561 92',
 'C611 96 601 159 643 184 Q669 195 695 183 C753 166 738 198 718 209',
 'C685 231 798 247 809 206 C814 185 748 179 801 151',
 'C823 139 875 162 849 120 C834 98 852 72 869 65',
 'C922 67 913 178 987 198 Q1009 214 1039 202 C1108 187 1016 138 1096 126'
];
const camps=[stops[0],[388,178],[643,184],[987,198]];
const bridges=['','C347 80 350 140 388 178','C611 96 601 159 643 184','C922 67 913 178 987 198'];
const whole='M'+stops[0]+' '+curves.join(' ');
function routePart(i){
 const g=rank(i+1),first=groups[g].ids[0]===i+1;
 return first?'M'+camps[g]+' '+curves[i].slice(bridges[g].length):'M'+stops[i]+' '+curves[i];
}
function range(y,size,tint,step,seed){
 let pts='M-10 300';
 for(let i=0;i<1300/step;i++){
  const h=y+Math.sin(i*3.1+seed)*size*.3+Math.sin(i*1.65+seed)*size*.5+Math.cos(i*.38+seed)*size*.42;
  pts+=' L'+(i*step-10)+' '+h.toFixed(1);
 }
 return '<path fill="'+tint+'" d="'+pts+' V300Z"/>';
}
function boom(x,y,w,bow){
 let a='<g transform="translate('+x+' '+y+')" stroke-linecap="round">';
 const d='M0 0 Q'+w/2+' '+bow+' '+w+' 0';
 a+='<path d="'+d+'" stroke="#332d35" stroke-width="9" fill="none"/><path d="'+d+'" stroke="#d89147" stroke-width="6" stroke-dasharray="4.3 1" fill="none"/>';
 for(let i=0;i<=6;i++){
  const px=i*w/6,h=bow*2*i/6*(1-i/6);
  a+='<path d="M'+px+' '+(h+2)+' v-19" stroke="#543e2e" stroke-width="'+(i%6===0?3:1.6)+'"/>';
 }
 return a+'<path transform="translate(0 -14)" d="'+d+'" fill="none" stroke="#492d26" stroke-width="2.2"/></g>'
}
function flag(x,y,c){
 return '<g transform="translate('+x+' '+y+')"><path d="M0 0V-39" stroke="#233d5f" stroke-width="2.6"/><path d="M0-38C12-46 27-25 43-34L34-21L43-16C24-10 14-29 0-19Z" fill="'+c+'"/><path d="M0-38C12-46 27-25 43-34 Q28-23 13-34Z" fill="#fff" opacity=".34"/><circle cy="-40" r="2.5" fill="#f3b348" stroke="#47526c" stroke-width="1"/></g>';
}
function hut(x,y,size){
 return '<g transform="translate('+x+' '+y+') scale('+size+')"><path d="M0 14 14 2 28 14V27H0Z" fill="#ffe1a0"/><path d="M28 14H47V27H28Z" fill="#b16539"/><path d="M5 8V0H10V9" fill="#7e4c40"/><path fill="#f15d33" d="M-4 15 13-1H36L50 15H27L14 3 2 15Z"/><path d="M14 1 36 1" stroke="#ff9764" stroke-width="2"/><path d="M8 16h8v11H8ZM20 16h5v5h-5Z" fill="#17345b"/><path d="M33 16h4v6h-4Zm7 0h4v6h-4Z" fill="#ffdf88"/></g>'
}
function mass(x,y,w,h,coat,rock,light,snow,odd){
 const top=odd?'M-170 220 -148 180 -129 148 -122 129 -96 104 -76 86 -61 63 -39 56 -17 23 -6 15 1 2 19 1 55 42 73 49 90 84 128 127 138 149 181 220Z':
 'M-181 220 -153 169 -112 134 -93 99 -66 83 -44 51 -33 32 -9 14 2 0 19 0 52 34 71 44 82 66 101 78 146 165 181 220Z';
 const cap=odd?'M-76 86 -61 63 -39 56 -17 23 -6 15 1 2 19 1 55 42 73 49 90 84 65 64 48 69 37 43 23 37 6 48 14 24 -6 37 -23 67 -24 46 -49 76 -46 66Z':
 'M-66 83 -44 51 -33 32 -9 14 2 0 19 0 52 34 71 44 82 66 101 78 72 64 55 46 52 57 34 34 41 56 13 29 -6 52 -7 33 -21 38 -36 66 -32 51Z';
 return '<g transform="translate('+x+' '+y+') scale('+w/360+' '+h/220+')">'+
 '<path d="'+top+'" fill="url(#'+coat+')"/><path fill="'+rock+'" opacity=".65" d="M19 1 38 31 26 39 76 129 57 120 86 166 71 163 123 220H177L111 114 87 78 74 59 64 48 55 42Z"/>'+
 '<path d="M1 3 -32 69 -70 109 -62 108 -110 165 -135 169 -67 86 -44 58Z M15 33 -4 96 -29 122 -18 98Z M-18 134 -75 184 -59 151Z" fill="'+light+'" opacity=".65"/>'+
 '<path fill="'+rock+'" opacity=".47" d="M2 42 10 54 -4 83 -32 118 -16 114 -66 150 -40 122Z M-88 132 -73 102 -70 116Z M25 85 61 131 53 130 63 158 39 131Z"/>'+
 (snow?'<path fill="#f8fcff" d="'+cap+'"/><path fill="#c4dcf6" d="M18 1 38 33 12 20 24 30 7 28 5 38 -5 30Z M-8 15 -30 47 -26 31Z"/>':'')+'</g>';
}
function landscape(){
 const output=['<defs>'];
 const gradients={sky:['#96cbf4','#c7e6fb','#fff4cf','#f8c992'],alps:['#7aa3e0','#386ab4','#1d447f'],jade:['#65b6c1','#2c8798','#124563'],lilac:['#a697df','#6165ad','#363977'],hill:['#8bcfbb','#378c85','#145274'],lake:['#66b8c2','#4986ae','#1c497d'],day:['#ffd376','#fff1ad']};
 for(const [k,v] of Object.entries(gradients))output.push('<linearGradient id="sp'+k+'" x1="0" x2="0" y1="0" y2="1">'+v.map((c,i)=>'<stop offset="'+i/(v.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>');
 output.push('<linearGradient id="spglow"><stop stop-color="#ffccb3" stop-opacity="0"/><stop offset="1" stop-color="#ffe2b7" stop-opacity=".68"/></linearGradient></defs>',
 '<path d="M0 -110H1200V300H0Z" fill="url(#spsky)"/><path d="M0 -110H1200V300H0Z" fill="url(#spglow)"/>',
 '<circle cx="960" cy="82" r="68" fill="#fff4cc" opacity=".35"/><circle cx="960" cy="82" r="57" fill="#ffe2a1" opacity=".7"/><circle cx="960" cy="82" r="45" fill="url(#spday)"/>');
 for(const [x,y,z] of [[-18,55,1],[153,39,.63],[356,70,.83],[517,32,.98],[658,61,.64],[760,21,.47],[992,72,.72],[1114,34,1.15]]){
  output.push('<g transform="translate('+x+' '+y+') scale('+z+')" opacity=".85"><path fill="#fff" d="M0 14 Q1 9 15 9 C15 -1 30-7 38-1 C43-20 78-14 77 5 Q87 0 95 8 Q112 7 119 14Z"/><path d="M20 21H69M80 21H91" stroke="white" stroke-width="2" stroke-linecap="round"/></g>')
 }
 output.push(flight(219,70,.73,'#476692'),flight(239,58,.55,'#476692'),flight(256,67,.4,'#476692'),flight(714,80,.72,'#71689a'),flight(738,68,.5,'#71689a'),flight(1037,46,.63,'#7c7188'),flight(1061,34,.5,'#7c7188'));
 output.push(range(131,44,'#a9bfdc',29,.32),range(145,47,'#8ba8d5',32,1.11),
 '<path fill="#d2e7fa" d="M2 144 59 93 66 87 128 140 83 114 89 129 64 98 55 118 52 108Z M371 125 441 69 516 137 472 110 469 117 452 94 444 110 437 92 416 110 407 105Z M613 147 675 92 707 123 686 112 678 119 673 106 657 122Z"/>',
 range(169,40,'#6a8cc0',38,.8),'<path d="M0 163H1200V290H0Z" fill="url(#splake)"/>');
 for(let i=0;i<80;i++){const x=i*139%1200,y=173+(i*29%82);output.push('<path d="M'+x+' '+y+'h'+(6+i*19%86)+'" stroke="#d4ffff" opacity=".45" stroke-width="1.6" stroke-linecap="round"/>')}
 output.push(mass(291,70,409,221,'spalps','#21498d','#93b9f1',true,false),
 mass(546,90,359,209,'spjade','#1b566c','#91dfd0',true,true),
 mass(854,64,363,230,'splilac','#443975','#cab8ed',true,false),
 mass(1081,124,337,178,'sphill','#1d5957','#b8e4ae',false,true));
 output.push('<path fill="#4a78b6" d="M0 176 77 155 139 161 187 215 264 245 335 273 382 278V300H0Z"/>',
 '<path fill="#3c70ae" d="M62 237 134 165 162 145 199 153 261 194 316 230 381 180 403 300H36Z"/>',
 '<path fill="#2b7394" d="M185 222 259 200 302 220 361 169 388 178 399 229 414 300H202Z"/>',
 '<path fill="#216179" d="M424 271 442 183 468 170 527 205 589 179 616 151 649 186 628 282 626 300H419Z"/>',
 '<path fill="#5963a6" d="M680 289 691 176 717 165 751 200 793 220 844 168 906 190 931 161 994 200 969 300H671Z"/>',
 '<path fill="#24736d" d="M1034 195 Q1097 148 1138 154 L1205 121V300H1041Z"/>');
 for(const [x,y,z,c] of [[0,157,6,'#355d9d'],[251,215,7,'#234377'],[450,175,5,'#1c5d6b'],[553,188,7,'#194966'],[691,174,5,'#384a88'],[924,170,6,'#343c72'],[1054,178,6,'#215763'],[1156,150,6,'#25695b']]){
  output.push(forest(x,z,7,y,.9,31,c));
 }
 output.push('<path fill="#1e5089" d="M0 207 38 230 98 225 145 234 183 252 239 224 335 266 395 286 424 300H0Z"/>');
 for(let i=0;i<8;i++)output.push('<path d="M87 '+(199+i*7)+' Q138 '+(174+i*7)+' 203 '+(195+i*7)+' T365 '+(183+i*9)+' M467 '+(206+i*8)+'Q522 '+(231+i*9)+' 612 '+(181+i*10)+' M713 '+(205+i*8)+'Q781 '+(194+i*11)+' 876 '+(171+i*7)+'" stroke="#d1efff" opacity=".16" fill="none" stroke-width="1.2"/>');
 output.push(boom(388,178,62,24),boom(643,184,52,10),boom(987,199,52,13),
 '<path d="M0 238 Q58 215 129 262 T274 262 Q334 214 421 266 T548 263 Q603 229 662 256 T776 269 L878 223 943 248 1004 260 1113 223 1200 172V300H0Z" fill="#1e4475"/>');
 for(const [x,y,n,sl] of [[-9,216,6,6],[213,278,15,-2.8],[332,248,14,2.7],[462,274,19,-1.7],[569,265,14,-.3],[820,255,12,-2.6],[886,237,17,1.2],[1060,242,22,-2.6]]){
  output.push(forest(x,n,7,y,sl,38,'#1b4271'))
 }
 output.push('<path d="M0 275 Q60 242 173 280T381 275Q429 295 509 265T692 282L786 279 845 245 918 268 975 266 1043 289 1129 252 1200 220V302H0Z" fill="#142e57"/>');
 for(const [x,y,n,sl] of [[0,272,4,-1],[94,282,16,1.5],[347,281,10,-1],[509,277,19,.3],[825,272,15,.8],[1092,282,23,-2.5]])output.push(forest(x,n,6,y,sl,32,'#142e57'));
 output.push(hut(10,228,.95),hut(582,233,.73),hut(1148,209,.85),
 flag(318,71,'#fb5832'),flag(572,92,'#ffb22b'),flag(881,65,'#ef5d97'),flag(1107,126,'#23bb93'),
 '<path d="'+whole+'" stroke="#173859" stroke-linecap="round" stroke-width="8" opacity=".45" fill="none"/>',
 '<path d="'+whole+'" stroke="#fff9ee" stroke-linecap="round" stroke-dasharray="3.6 7" stroke-width="3.7" fill="none"/>');
 output.push(curves.map((d,i)=>'<path d="'+routePart(i)+'" fill="none" stroke="#ffcf54" stroke-width="5" stroke-linecap="round" class="track" opacity="0"/>').join(''),
 '<path class="hand-off" stroke="#fff4cc" stroke-width="3.3" stroke-linecap="round" stroke-dasharray="3 7" opacity="0" fill="none"/>',
 camps.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" fill="#ffd561" stroke="white" stroke-width="2" r="4.3"/>').join(''),hiker(),'<g class="stars"></g>');
 return output.join('');
}

return {ico:routeIcon,medalArt,landscape,stops,camps,bridges};
}

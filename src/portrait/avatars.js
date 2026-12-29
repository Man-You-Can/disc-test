// Small geometric illustrations designed for a 28–88 px circle.
 const creatures=(()=>{
   const ink='#1c2a43',ivory='#fff6df';
   const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
   const oval=(x,y,rx,ry,c,angle=0)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'" transform="rotate('+angle+' '+x+' '+y+')"/>';
   const p=(d,c)=>'<path fill="'+c+'" d="'+d+'"/>';
   const stroke=(d,c,w=2)=>'<path d="'+d+'" stroke="'+c+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+w+'" fill="none"/>';
   const pair=s=>s+'<g transform="translate(100 0) scale(-1 1)">'+s+'</g>';
   const eyes=(x,y,r=3.35,color=ink)=>pair(circle(x,y,r,color)+circle(x-0.8,y-1.1,r*.32,'white'));
   const nose=p('M44 62 Q44 59 50 59 T56 62 Q54 67 50 67 T44 62',ink);
   const smile=stroke('M50 66v2q-3 6-8 2m8-2q3 6 8 2',ink,2.1);
   const fox=pair(p('M16 49 Q9 34 12 13 Q13 9 18 12 Q34 18 42 32','#bf4821')+p('M20 42 17 20 34 33','#512d37'))+
     p('M9 62 Q15 45 26 34 Q37 23 50 24 Q70 23 82 44 L93 62 L82 64 L85 68 Q69 80 50 85 Q31 80 15 68 L18 64Z','#ff8736')+
     p('M50 85 Q33 81 15 68 L19 65 L9 62 Q25 51 35 56 Q42 59 50 67 Q58 59 65 56 Q75 51 93 62 L82 65 L85 68 Q67 82 50 85',ivory)+
     pair(stroke('M29 43l5-3',ivory,3))+eyes(33,50,3.8)+p('M43 63 Q44 60 50 60 T57 63 Q53 70 50 70 T43 63',ink)+stroke('M50 68v4m-5 0q5 5 10 0',ink,2);
   const owl=p('M15 25 L18 13 Q35 22 50 22 Q65 22 82 13 L85 25 L83 53 Q81 88 50 88 Q19 88 17 53Z','#544787')+
    oval(50,65,21,23,'#b3a5ed')+pair(stroke('M35 72l4 4 4-4m-1 8 3 2 3-2','#615493',2.4))+
    pair(circle(33,46,22,'#8273c4')+circle(33,46,18,ivory)+circle(33,46,11,'#f5bb3e')+circle(33,46,8,ink)+circle(31,43,3,'white'))+
    p('M43 57 50 52 57 57 50 67Z','#ed8528');
   const bear=pair(circle(24,30,14,'#905539')+circle(24,30,8,'#562e24'))+oval(50,55,36,32,'#b36a3f')+
    oval(50,65,19,16,'#ffdea2')+eyes(35,47,3.8)+smile+p('M42 59Q42 55 50 55T58 59Q56 66 50 66T42 59',ink)+
    pair(stroke('M31 38l4-1','#703721',2.5));
   const rabbit=pair(oval(34,35,11,30,'#fff9ed',-13)+oval(34,32,5.5,20,'#ffb0ac',-13))+
    oval(50,61,34,27,'#fff9ed')+pair(oval(26,65,6,3,'#f4ada7'))+
    eyes(35,57)+smile+p('M45 62Q45 60 50 60T55 62L50 67Z','#e98982');
   const cat=pair(p('M15 53Q11 36 17 16Q18 13 22 15L45 31Z','#263a58')+p('M22 39 22 23 35 32Z','#ef9c9b'))+
    oval(50,55,36,30,'#263a58')+p('M23 70Q39 70 50 49Q57 69 77 70Q68 85 50 85Q33 85 23 70',ivory)+
    pair(circle(34,50,8,'#93e4bd')+oval(34,50,3.8,7,ink)+circle(32,47,1.8,'white')+
    stroke('M27 61 8 59M28 66 10 70','#7392bb',2.4))+smile+p('M45 62Q45 60 50 60T55 62L50 67Z','#ef959e');
   const panda=pair(circle(24,29,15,ink))+oval(50,55,36,32,'#fffdf7')+
    pair(oval(33,51,10.5,14,ink,34)+circle(35,49,3.5,'white')+circle(35,50,2,ink)+
    oval(24,64,5,2.6,'#ffa6a1'))+nose+smile;
   const raccoon=pair(p('M15 46Q8 25 15 14Q24 11 42 30Z','#47566b')+p('M20 36 19 21 32 29Z','#ffba9b'))+
    p('M7 61Q25 23 50 23Q75 23 93 61Q82 79 50 85Q18 79 7 61','#92a9ba')+
    p('M7 61Q19 37 32 37Q40 37 50 51Q60 37 68 37Q81 37 93 61Q79 80 50 85Q21 80 7 61',ivory)+
    pair(p('M10 60Q32 26 48 59Q39 78 19 67Z','#29394f')+circle(33,55,4.2,ink)+circle(32,54,1.8,'white'))+
    oval(50,68,14,11,ivory)+nose+smile;
   return {
     fox:['Лиса','#ffe1b5',fox],owl:['Сова','#e3dafa',owl],bear:['Медведь','#b7ecdc',bear],
     rabbit:['Заяц','#f9d1da',rabbit],cat:['Кот','#ffe398',cat],raccoon:['Енот','#cce6ff',raccoon],
     panda:['Панда','#bcebe6',panda],letters:['Инициалы','#e1eaff','']
   };
 })();
 function portraitAvatar(key,data){
   const [label,bg,art]=creatures[key]||creatures.letters;
   const initials=[data.first,data.last].map(s=>[...s.trim()][0]||'').join('').toLocaleUpperCase('ru').slice(0,4);
   const mark=initials?'<text x="50" y="65" text-anchor="middle" fill="#2851ad" style="font:600 41px var(--font-body)">'+esc(initials)+'</text>':
     '<circle cx="50" cy="36" r="15" fill="#6486ce"/><path d="M22 80a28 26 0 0 1 56 0" fill="#6486ce"/>';
   return '<svg viewBox="0 0 100 100" class="user-avatar" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="'+bg+'"/>'+(art||mark)+'</svg>';
 }

// The API stores the original IDs. Keep them stable when changing the artwork
// or the display order. Each SVG is also used in the 24 px navigation tab.
const avatars=(()=>{
 const names=T.settings.avatarNames;
 const path=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>';
 const disc=(fill,x,y,r)=>'<circle fill="'+fill+'" cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
 const sky=fill=>path(fill,'M0 0H100V100H0Z');
 const peaks=sky('#bad6e6')+
   disc('#fff4ce',26,34,13)+
   path('#809fb9','M0 48 13 40 35 58 76 41 83 44 100 29V100H0Z')+
   path('#f7faf6','M0 81 30 47 37 44 55 18 61 24 74 47 81 49 100 74V100H0Z')+
   path('#6288a6','M0 81 30 47 37 44 55 18 41 50 52 41 46 61 62 47 81 70V100H0Z')+
   path('#294d70','M55 18 61 24 74 47 81 49 100 74V100H42L58 65 67 61 58 44 67 50 56 33 51 39Z')+
   path('#3d667e','M0 55 20 64 41 81 62 86 100 83V100H0Z')+
   path('#193850','M0 72 26 79 42 86 63 77 78 73 100 56V100H0Z');
 const dunes=sky('#f5d6ac')+
   disc('#fff7df',63,34,17)+
   path('#c67750','M0 41Q25 37 56 55L100 61V100H0Z')+
   path('#e8a365','M0 48C43 70 60 33 100 41V100H0Z')+
   path('#a54e36','M0 70C34 56 57 59 81 42Q62 59 61 66L100 73V100H0Z')+
   path('#ffd08a','M0 54C36 53 53 74 100 70V100H0Z')+
   path('#bd6240','M0 55Q26 57 42 70T100 84V100H0Z')+
   path('#763b34','M0 94C26 76 62 89 100 58V100H0Z');
 const pine=(x,y,h)=>{
   const half=Math.round(h/5);
   return 'M'+x+' '+y+'l-'+half+' '+h+'h'+(2*half)+'Z';
 };
 const forest=sky('#d3e2d6')+
   path('#99b7aa','M0 16Q17 18 38 38T100 55V100H0Z')+
   path('#719b8d','M0 68Q30 62 57 43T100 22V100H0Z')+
   path('#e9efdb','M0 59H100V100H0Z')+
   path('#467869',pine(11,28,40)+pine(38,42,23)+pine(50,49,15)+pine(81,31,34)+pine(92,22,44))+
   path('#467869','M0 55 59 64 0 70ZM100 54 62 64 100 69Z')+
   path('#85b7ab','M0 67 85 72 47 74 100 79V100H0Z')+
   path('#22544d',pine(25,15,56)+pine(13,40,30)+pine(33,50,21)+pine(75,41,34)+pine(90,27,48))+
   path('#22544d','M0 65 55 73 0 82ZM100 63 49 80 100 87Z')+
   path('#123c3c',pine(6,24,52)+pine(85,49,37))+
   path('#123c3c','M0 70 100 88V100H0ZM100 76 54 100H100Z');
 const city=sky('#acaac9')+
   path('#e1c4c0','M0 35H100V100H0Z')+
   path('#ffe0be','M0 47H100V100H0Z')+
   path('#777d9e','M0 44H11V61H20V36H34V69H55V53H73V29H84V48H100V100H0Z')+
   path('#414e74','M4 100V51H23V100M36 100V24L58 14V100M63 100V43L81 48V100')+
   path('#202e50','M0 62H13V100H0ZM23 100V51L30 55V100M49 100V18L58 14V100M73 100V46L81 48V100M85 100V56H100V100')+
   path('#ffdfa2','M40 31h5v4h-5ZM40 42h5v4h-5ZM40 62h5v4h-5ZM15 57h5v4h-5ZM66 53h4v4h-4ZM66 62h4v4h-4ZM87 63h5v4h-5Z')+
   path('#162540','M0 83H18V74H32V69H38V78H53V72H68V84H76V65H91V76H100V100H0Z');
 const sail=sky('#70b2ba')+
   path('#abd6d0','M0 48Q40 52 100 37V100H0Z')+
   path('#267b8a','M0 63H100V100H0Z')+
   path('#fdf9e9','M53 12Q33 28 22 61L53 56ZM57 29 78 61 57 58Z')+
   path('#d6e8df','M53 12Q38 36 37 59L22 61Z')+
   path('#16465b','M16 65Q50 68 84 64L72 75H26Z')+
   path('#72babc','M0 75 87 76 26 81 0 80Z')+
   path('#1a5e72','M0 79 70 88 100 81V100H0Z')+
   path('#fdf9e9','M29 79 64 78 48 81ZM40 85 60 84 51 87Z');
 const bridge=sky('#f4dcbc')+
   path('#d7ad8a','M0 44 22 52 36 62 67 53 100 36V100H0Z')+
   path('#849299','M0 54 27 66 64 62 100 49V100H0Z')+
   path('#446472','M0 72H100V100H0Z')+
   '<path stroke="#a14630" stroke-width="3" fill="none" d="M-5 56Q16 49 33 22Q55 74 84 39L102 52M19 41V60M48 46V66M61 52V67M73 49V67"/>'+
   path('#a14630','M27 86V17H33V86ZM38 86V22H43V86ZM33 25H39V30H33ZM33 40H39V45H33ZM81 75V34H86V75Z')+
   path('#713738','M33 17 36 20V86H33ZM43 22 45 24V86H43ZM0 55 100 66V70L0 63Z')+
   path('#a6b0a9','M12 78 59 80 15 82ZM56 74 100 75 71 77Z')+
   path('#253e51','M0 71 22 77 48 82 66 97 100 79V100H0Z');
 const lighthouse=sky('#233957')+
   disc('#f9eacf',31,23,2.4)+disc('#e6edf2',14,41,1.4)+disc('#e6edf2',76,18,1.5)+
   path('#476282','M0 59 20 55 40 65 70 59 100 49V100H0Z')+
   path('#f7d186','M60 33 0 28V54L60 39Z')+
   path('#162940','M0 70H100V100H0ZM51 31 61 22 71 31ZM54 32H68V42H54ZM50 40H72V45H50Z')+
   path('#fff2ce','M57 32H65V40H57ZM55 45H67L72 78H50Z')+
   path('#8799aa','M63 45H67L72 78H63Z')+
   path('#132238','M57 53H60V59H57ZM0 96 24 87 33 77 54 71 76 73 85 66 100 64V100H0Z')+
   path('#738ea9','M0 76 43 77 0 80ZM10 83H30L21 85Z');
 return {
   letters:{label:names.initials,art:''},
   bear:{label:names.peaks,art:peaks},
   fox:{label:names.dunes,art:dunes},
   raccoon:{label:names.forest,art:forest},
   owl:{label:names.city,art:city},
   cat:{label:names.sail,art:sail},
   rabbit:{label:names.bridge,art:bridge},
   panda:{label:names.lighthouse,art:lighthouse}
 };
})();
function portraitInitials(data){
 const initials=[data.first,data.last].map(s=>[...s.trim()][0]||'').join('').toLocaleUpperCase(T.lang).slice(0,4);
 const mark=initials?'<text x="50" y="64" text-anchor="middle" fill="#294674" style="font:600 39px var(--font-body)">'+esc(initials)+'</text>':
   '<circle cx="50" cy="36" r="15" fill="#506d94"/><path d="M22 80a28 26 0 0 1 56 0" fill="#506d94"/>';
 return '<circle cx="50" cy="50" r="50" fill="#dfe9f6"/>'+mark;
}
function portraitAvatar(key,data){
 const {art}=Object.hasOwn(avatars,key)?avatars[key]:avatars.letters;
 return '<svg viewBox="0 0 100 100" class="user-avatar" aria-hidden="true">'+(art||portraitInitials(data))+'</svg>';
}

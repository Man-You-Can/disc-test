'use strict';
// Static guide only. This template has no score input and is never part of my-result.
const fs=require('node:fs'),path=require('node:path');
const version='2027-01-01.1';
const translations=Object.fromEntries(fs.readFileSync(path.join(__dirname,'mail.txt'),'utf8').trim().split(/\r?\n/).map(line=>{
 const [lang,...items]=line.split('|');
 if(items.length!==4||items.some(x=>!x)||!items[2].includes('{email}'))throw Error('Missing GAD-7 mail copy: '+lang);
 return [lang,items];
}));
function guide(lang,escape){
 const {meta,notes,levels,scale}=require('./index').read(lang);
 const [offer,transmit,sent,terms]=translations[lang];
 const ranges=['0–4','5–9','10–14','15–21'];
 const rows=levels.map((label,i)=>'<tr><td><bdi dir="ltr">'+ranges[i]+'</bdi></td><td>'+escape(label)+'</td></tr>');
 const html='<div class="brand">disc-test.org</div><h2>'+escape(scale[0])+'</h2><p>'+escape(notes[1])+'</p><table>'+rows.join('')+'</table>'+
   [scale[1],notes[2],scale[4]].map(x=>'<p>'+escape(x)+'</p>').join('');
 const text=[notes[1],...levels.map((label,i)=>ranges[i]+' · '+label),scale[1],notes[2],scale[4]].join('\n');
 return {name:meta[0],title:scale[0],version,terms,copy:{version,offer,transmit,sent},html,text};
}
module.exports={guide,version};

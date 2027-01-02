'use strict';
const fs=require('node:fs'),path=require('node:path');
const spec=require('./form.json'),languages=require('../../site.config.json').languages;
const keys=[
 'title heading personal business freeStart example specialist manager self external peers reports partners supervisor career overview',
 'never rarely sometimes often always absent unseen','askSelf askOther',
 spec.skills.join(' '),Array.from({length:36},(_,i)=>'action'+i).join(' '),
 'context less more strength practice close missing delegateQuestion discussion first second third fourth',
 'duration minimum identifiable processing voluntary include decline mute withdraw thanks extend feedback collecting pilot method week choose unsaved little wrong'
];
module.exports=function content(lang){
 if(!languages.includes(lang))throw Error('Unknown language');
 const lines=fs.readFileSync(path.join(__dirname,lang+'.txt'),'utf8').trim().split(/\r?\n/);
 const t={lang,locale:({'zh-hant':'zh-Hant',zh:'zh-Hans',pt:'pt-BR'})[lang]||lang,dir:lang==='ar'?'rtl':'ltr'};
 if(lines.length!==keys.length)throw Error(lang);
 keys.forEach((names,i)=>{
   const words=lines[i].split('|'),ids=names.split(' ');
   if(words.length!==ids.length||words.some(v=>!v.trim()))throw Error(lang+' '+i);
   ids.forEach((k,j)=>{t[k]=words[j]});
 });
 t.roles=Object.fromEntries(spec.roles.map(k=>[k,k==='manager'?t.supervisor:t[k]]));
 t.goals=[t.leadership,t.communication,t.teamwork,t.career,t.overview];
 t.items=spec.skills.flatMap((skill,i)=>[1,2,3].map(n=>{
   const action=t['action'+(i*3+n-1)];
   return {id:skill+'.0'+n,skill,action,self:t.askSelf.replace('{a}',action),other:t.askOther.replace('{a}',action)};
 }));
 const practice=fs.readFileSync(path.join(__dirname,'practice.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|'))?.split('|');
 if(practice?.length!==20)throw Error('Practice '+lang);
 t.questions=Object.fromEntries(spec.skills.map((s,i)=>[s,practice[i+1]]));
 t.contexts=Object.fromEntries(['context','less','more','strength','practice','close','missing'].map((s,i)=>[s,practice[13+i]]));
 const disclosure=fs.readFileSync(path.join(__dirname,'consent.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|'))?.split('|');
 if(disclosure?.length!==7)throw Error('Consent '+lang);
 [,t.named,t.linkLimit,t.enough,t.moreNeeded,t.composition,t.refund]=disclosure;
 const terms=fs.readFileSync(path.join(__dirname,'terms.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|'))?.split('|');
 if(terms?.length!==10)throw Error('Terms '+lang);
 [,t.terms,t.accessNote,t.revokeNote,t.storage,t.sales,t.deleteNote,t.newDue,t.returnList,t.finalNote]=terms;
 const guide=fs.readFileSync(path.join(__dirname,'guide.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|'))?.split('|');
 if(guide?.length!==13||guide.some(x=>!x))throw Error('Guide '+lang);
 [,t.managed,t.onlySelf,t.invitePeople,t.saveMine,t.five,t.who,t.when,t.how,t.guestWarning,t.unfinished,t.lastDay,t.rule]=guide;
 const mail=fs.readFileSync(path.join(__dirname,'mail.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|'))?.split('|');
 if(mail?.length!==10||mail.some(x=>!x))throw Error('Mail '+lang);
 t.mail=Object.fromEntries(['matrix','topup','purchased','summary','blocked','problem','insufficient','groupOnly','request'].map((k,i)=>[k,mail[i+1]]));
 const reading=fs.readFileSync(path.join(__dirname,'reading.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|'))?.split('|');
 if(reading?.length!==7||reading.some(x=>!x))throw Error('Reading '+lang);
 [,t.reading,t.signs,t.outcome,t.checkIn,t.weight,t.oneGroup]=reading;
 const personal=fs.readFileSync(path.join(__dirname,'personal.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|'))?.split('|');
 if(personal?.length!==7||personal.some(x=>!x))throw Error('Personal '+lang);
 [,t.showContext,t.askContext,t.copyWithdraw,t.reviewAnswers,t.clarify,t.replaceAddress]=personal;
 const project=fs.readFileSync(path.join(__dirname,'project.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|'))?.split('|');
 if(project?.length!==11||project.some(x=>!x))throw Error('Project '+lang);
 [,t.coordinator,t.invitation,t.developmentInvite,t.batch,t.pending,t.omit,t.correct,t.incident,t.help,t.discard]=project;
 const common=require('../locales/cabinet/'+lang+'.json');
 const needed='added offer dept leadKit DISC_PLUS BF_PLUS THINKING DISC BF CAREER ATTACHMENT home review waiting revoked time register people tasks results payments mine login email pin code name logout language zone assigned completed cancelled expired accept owner hr member role invite resend notify preview copy again state available reserved used expires assign buy topup history team archive request summary group groups purpose deadline from to plan required deficit draft remind confirm cancel back next save success loading empty retry refresh edit close start finish queued building ready failed download report share support delete send company qty quote unit total pay orders new paid refunded valid invalid session forbidden missing unavailable conflict price minimum duplicate uniform'.split(' ');
 t.ui=Object.fromEntries(needed.map(k=>[k,common[k]]));
 t.ui.pin=t.ui.pin.replace('8','4');
 // Keep labels used by the assessment separate from their general cabinet meanings.
 Object.assign(t.ui,require('./interface.json')[lang]);
 return t;
};

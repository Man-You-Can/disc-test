'use strict';
// Only the fields used by a given test are embedded in its page.
const fields = 'eqFree motive rules letters exercise example middle best balanced'.split(' ');
const rows = require('node:fs').readFileSync(require.resolve('./result-copy.txt'),'utf8').trim().split(/\r?\n/);
const copy = Object.fromEntries(rows.map(row=>{
  const [lang,...items]=row.split('|');
  if(items.length!==fields.length || items.some(s=>!s || /[<>]/.test(s))) throw Error('Result copy '+lang);
  return [lang,Object.fromEntries(fields.map((key,i)=>[key,items[i]]))];
}));
module.exports = lang => {
  if(!copy[lang]) throw Error('Missing result copy for '+lang);
  return copy[lang];
};

const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const labels = require('./labels');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8');
exports.css = read('reader.css');
const script = read('reader.js');
exports.client = (L, out, base) => {
  const lang = L.lang, ui = labels(lang), data = JSON.parse(read('data/'+lang+'.json'));
  const meta = {};
  if (Object.keys(data.profiles).length !== 16 || Object.values(ui).some(x=>!x)) throw Error('DISC preview: '+lang);
  for(const key of Object.keys(L.profiles)) {
    const {name,titles,loc,cases,intro,first,stress} = data.profiles[key];
    if(!name || !intro || !first || !stress || titles.length!==2 || titles.some(x=>!x) ||
       loc.length!==2 || loc.some(([total,...pages],i)=>pages.length!==3+i ||
          pages.some((n,j)=>!Number.isInteger(n) || n<1 || n>total || (j && n<=pages[j-1]))) ||
       [...'DISC'].some(k=>!key.includes(k) && cases[k]?.length!==2))
      throw Error('Incomplete DISC preview: '+lang+' '+key);
    const scenario = stress.match(/<h3>([^<]+)<\/h3>/)?.[1];
    if (!scenario) throw Error('Missing stress scenario: '+lang+' '+key);
    meta[key] = {name,titles,loc,scenario};
  }
  // No HTML from the visitor. The published file contains only hand-picked page excerpts.
  const text = JSON.stringify(data);
  const rest = text.replace(/%%(?:pure_second|pure_flat_tail|pair_second)%%/g,"").replace(/<!--\/?notflat-->|<\/?(?:h[23]|b|li|p|ol|ul|div|span)>|<(?:div|span|ol|p) class=\\"(?:card|lab|blind|sub)\\">/g,'');
  if (/<|DISC1\.|https?:|@|%%/i.test(rest))
    throw Error('Unexpected markup or private fields in DISC excerpts: '+lang);
  const file = 'disc-pages-'+lang+'-'+crypto.createHash('sha256').update(text).digest('hex').slice(0,12)+'.json';
  fs.writeFileSync(path.join(out,file),text);
  const config = JSON.stringify({ui,meta,url:base+file}).replace(/</g,'\\u003c');
  return script.replace('__DISC_PAGES_CONFIG__',()=>config);
};

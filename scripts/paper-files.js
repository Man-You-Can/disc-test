// Выполнить после генерации PDF. Для сборки сайта нужны только размеры бланков.
const fs = require('node:fs'), path = require('node:path');
const src = path.resolve(__dirname,'../src'), files = {};
const previous = require('../src/paper-files.json');
for(const lang of require('../site.config.json').languages) {
  for(const test of ['disc','big-five','temperament']){
    const name = test+'-test-'+lang+'.pdf';
    // Private PDFs are not included in the repository.
    if(test==='temperament'&&!fs.existsSync(path.join(src,'assets/pdf',name))&&previous[name]){
      files[name]=previous[name];continue;
    }
    const buf=fs.readFileSync(path.join(src,'assets/pdf',name)), text=buf.toString('latin1');
    const pages = +(text.match(/\/Type\s*\/Pages[^>]*?\/Count\s+(\d+)/)||[])[1] || (text.match(/\/Type\s*\/Page(?!s)/g)||[]).length;
    if (!text.startsWith('%PDF-') || !pages) throw Error(name);
    files[name]={pages,size:buf.length};
  }
}
fs.writeFileSync(path.join(src,'paper-files.json'),JSON.stringify(files,null,2)+'\n');

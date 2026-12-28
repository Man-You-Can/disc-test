'use strict';
// node tests/test-guide.cjs [--browser]. No live analytics, mail or payment requests.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const cfg=require('../site.config.json'), root=path.resolve(__dirname,'../docs');
const topics=[
  ['big-five','results','bfStart'], ['career-test','change-career','ct-start'],
  ['temperament','mixed','tp-start'], ['attachment','profiles','at-start']
];
const prefix=lang=>lang===cfg.defaultLang?'':'/'+lang;
const read=p=>fs.readFileSync(path.join(root,p,'index.html'),'utf8');
const ld=s=>[...s.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].flatMap(m=>JSON.parse(m[1]));
const main=s=>s.split('<main')[1].split('</main>')[0];
for(const l of cfg.languages) {
  const base=prefix(l)+'/', sitemap=fs.readFileSync(path.join(root,'sitemap-'+l+'.xml'),'utf8');
  assert(!read(base).includes('sample-result'),l);
  const catalog=read(base+'tests/'), picker=main(catalog).split('class="test-picker">')[1].split('</div>')[0];
  const choices=[...picker.matchAll(/<a href="([^"]+)" data-goal="tests-/g)].map(m=>m[1]);
  assert.deepEqual(choices,['../',...topics.map(([slug])=>'../'+slug+'/'),'../iq-pilot/','../emotional-intelligence/','../personality-types/','../socionics/','../enneagram/','../anxiety/'],l);
  assert.equal(ld(catalog).find(o=>o['@type']==='ItemList').itemListElement.length,11);
  for (const [slug,article,start] of topics) {
    const p=base+slug+'/', html=read(p), body=main(html);
    const web=ld(html).find(o=>o['@type']==='WebApplication');
    assert(web.isAccessibleForFree && web.operatingSystem==='Web' && web.offers.price==='0',p);
    assert(web.url===cfg.siteUrl.replace(/\/$/,'')+p && sitemap.includes('<loc>'+web.url+'</loc>'),p);
    assert(!/undefined|\{\w+\}/.test(body),p);
    const result=body.split('<section class="sample-result"')[1].split('</section>')[0];
    assert(body.indexOf('id="'+start+'"')>=0 && body.indexOf('id="'+start+'"')<body.indexOf(result),p);
    assert(result.includes('href="'+article+'/#practical"'),p);
    const guide=main(read(p+article+'/'));
    assert(guide.includes('id="practical"')&&/<a [^>]*href="\.\.\/"[^>]*data-goal="(?:bf-article-end|attachment-article-start|career-article-start|tp-article-start)"/.test(guide.split('id="practical"')[1]),p);
    if(slug==='big-five'){
      assert.equal((result.match(/class="sample-trait"/g)||[]).length,5);
      assert.equal((result.match(/--score:/g)||[]).length,10);
    }
    if(slug==='career-test')assert.equal((result.match(/<li>/g)||[]).length,3);
    if(slug==='temperament')assert(result.includes('class="sample-map"'),p);
  }
}
console.log('Catalogs, free offers, static samples and article links OK in '+cfg.languages.length+' languages');
async function browserRun() {
  const engines=require('playwright');
  for(const [engine,width,theme] of [['chromium',320,'light'],['chromium',1280,'light'],['webkit',390,'dark']]){
    const browser=await engines[engine].launch({headless:true});
    try{
      const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,serviceWorkers:'block',reducedMotion:'reduce'});
      page.setDefaultTimeout(4500);
      await page.addInitScript(()=>{localStorage.clear();localStorage.setItem('disc.consent','"noted"')});
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.route('**/*',async r=>{
        const u=new URL(r.request().url()), file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
        if(u.hostname==='local.test' && file.startsWith(root+path.sep) && fs.existsSync(file))return r.fulfill({path:file});
        return r.abort();
      });
      for(const lang of cfg.languages){
        for(const [slug,,start] of [['tests'],...topics]){
          const p=prefix(lang)+'/'+slug+'/';
          await page.goto('https://local.test'+p,{waitUntil:'load'});
          const block=page.locator(start?'.sample-result':'.test-picker');
          await block.waitFor({state:'visible'});
          await page.evaluate(()=>document.fonts.ready);
          const issues=await block.evaluate(el=>[el,...el.querySelectorAll('a,span,b,strong,small,h2,p,li')].filter(n=>{
            const b=n.getBoundingClientRect();
            return b.x< -1 || b.right>innerWidth+1 || (n.clientWidth && n.scrollWidth>n.clientWidth+2);
          }).map(n=>n.tagName+' '+n.textContent.slice(0,30)));
          assert.deepEqual(issues,[],engine+' '+width+p+' '+issues);
          if(process.env.GUIDE_SHOTS && ['ru','ar','de','zh-hant'].includes(lang))
            await block.screenshot({path:path.join(process.env.GUIDE_SHOTS,lang+'-'+slug+'-'+width+'.png')});
          if(start){
            await page.locator(slug==='temperament'?'#tp-actions .btn':'#'+start).click();
            await block.waitFor({state:'hidden'});
          }
          assert.deepEqual(errors,[],p);
        }
      }
      console.log(engine,width,theme,'OK');
    }finally{await browser.close()}
  }
}
if(process.argv.includes('--browser')) browserRun().catch(e=>{console.error(e);process.exitCode=1});

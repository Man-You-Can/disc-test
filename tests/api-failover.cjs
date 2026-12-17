const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const script = fs.readFileSync('src/api-failover.js','utf8');
const ok = data => new Response(JSON.stringify(data || {ok:true}));
const origin = 'https://api.disc-test.org';
const post = {method:'POST',body:'{"example":1}'};
function client(server) {
  const calls = [];
  const window = {AbortController, crypto:require('node:crypto').webcrypto, fetch:async (url, opts) => {
    const {hostname,pathname} = new URL(url);
    const item={host:hostname.split('.')[0],path:pathname,opts};
    calls.push(item);
    return server(item, calls);
  }};
  vm.runInNewContext(script,{window, setTimeout, clearTimeout, AbortController});
  return {calls, fetch:window.fetch};
}
async function test(){
  let c = client(({host}) => { if(host === 'api1') throw Error('offline');return ok(); });
  assert.equal((await c.fetch(origin+'/pay/order',post)).ok,true);
  assert.deepEqual(c.calls.map(i=>i.host+i.path),['api1/stats','api2/stats','api2/pay/order']);
  assert.ok(c.calls.slice(0,2).every(i=>!i.opts.body && i.opts.credentials==='omit'));
  assert.equal((await c.fetch(origin+'/stats')).ok,true);
  assert.equal(c.calls.at(-1).host,'api2');
  c = client(({host,path}) => {
    if(path==='/pay/order' && host==='api1')throw Error('response lost');
    return ok();
  });
  assert.ok((await c.fetch(origin+'/pay/order',post)).ok);
  const purchases=c.calls.filter(i=>i.path==='/pay/order');
  assert.deepEqual(purchases.map(x=>x.host),['api1','api2']);
  assert.equal(purchases[0].opts.body,purchases[1].opts.body);
  assert.match(JSON.parse(purchases[0].opts.body).attempt,/^[0-9a-f]{48}$/);
  assert.equal(post.body,'{"example":1}');
  c=client(({path}) => path==='/pay/order' ? ok({error:'pending'}) : ok());
  assert.equal((await (await c.fetch(origin+'/pay/order',post)).json()).ok,true);
  assert.deepEqual(c.calls.map(i=>i.path),['/stats','/pay/order','/pay/order/recover']);
  c=client(({path}) => path==='/stats'?ok():new Response('',{status:503}));
  assert.equal((await c.fetch(origin+'/pay/gift/order',post)).status,503);
  assert.equal(c.calls.filter(i=>i.opts.body).length,1);
  c=client(()=>ok());
  await c.fetch(origin+'.example.com/pay/order',post);
  assert.equal(c.calls.length,1);
  assert.equal(c.calls[0].host,'api');
  assert.equal(c.calls[0].opts.body,post.body);
  c=client(({path})=> path==='/stats'?ok():new Response('',{status:429}));
  assert.equal((await c.fetch(origin+'/pay/order',post)).status,429);
  assert.equal(c.calls.filter(i=>i.opts.body).length,1);
  c=client(({host})=>host==='api1'?new Response('',{status:503}):ok());
  assert.ok((await c.fetch(origin+'/pay/offer')).ok);
  assert.equal(c.calls.at(-1).host,'api2');
  console.log('DISC failover tests passed');
}
test().catch(e=>{ console.error(e);process.exitCode=1; });

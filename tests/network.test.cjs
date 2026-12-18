// Tests the real client request/retry and version checks with a simulated server.
// SQL transaction/locking is checked separately by the migration smoke test in Supabase.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const code=src.slice(0,src.indexOf('function modal('));
const config={url:'https://test.supabase.co',key:'sb_publishable_fake',token:'00000000-0000-4000-8000-000000000001'};
const response=data=>({ok:true,status:200,json:async()=>structuredClone(data)});
function client(fetch,navigator={onLine:true}){
 const c=vm.createContext({console,crypto:globalThis.crypto,localStorage:{getItem(){return null}},Date,Math,JSON,fetch,AbortController,setTimeout,clearTimeout,navigator});vm.runInContext(code,c);
 vm.runInContext(`render=()=>{};msg=t=>{globalThis.notice=t};persistSoon=()=>{};booting=false;config=${JSON.stringify(config)};version=0;online=true;state=blank();`,c);
 return {run:expr=>vm.runInContext(expr,c),data:expr=>JSON.parse(vm.runInContext('JSON.stringify('+expr+')',c))};
}
test('retry uses exactly the same payload and request ID after a lost response',async()=>{
 const writes=[];let c;let serverState;
 c=client(async(url,opts)=>{const a=JSON.parse(opts.body);writes.push(a);if(writes.length===1){serverState=c.data('reduce(blank(),{type:"assign",id:"vendedor-1"})');throw Error('response lost after server committed')}return response({protocol:132,version:1,state:serverState,conflict:false,duplicate:true})});
 assert.equal(await c.run('dispatch({type:"assign",id:"vendedor-1"})'),true);
 assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);assert.ok(writes[0].p_action.request_id);assert.equal(c.data('state.team[0].served'),1);assert.equal(c.data('state.busy.length'),1);
});
test('unknown or outdated database protocol is rejected before adopting room state',()=>{
 const c=client(async()=>{throw Error('unexpected')});assert.throws(()=>c.run('accept({version:0,state:blank()})'),/Actualiza Supabase/);assert.throws(()=>c.run('accept({protocol:132,version:1,state:{team:[]}})'),/Datos de sala inválidos/);
});
test('no write is attempted when disconnected',async()=>{
 let calls=0;const c=client(async()=>{calls++;throw Error('unexpected')});c.run('online=false');assert.equal(await c.run('dispatch({type:"assign",id:"vendedor-1"})'),false);assert.equal(calls,0);
});
test('a delayed older read cannot overwrite a confirmed newer assignment',async()=>{
 let resolveOld,c;const old=new Promise(resolve=>{resolveOld=resolve});c=client(async(url)=>url.endsWith('rf_read')?old:response({protocol:132,version:1,state:c.data('reduce(blank(),{type:"assign",id:"vendedor-1"})'),conflict:false}));const oldState=c.data('blank()');
 const read=c.run('refresh()');await c.run('dispatch({type:"assign",id:"vendedor-1"})');resolveOld(response({protocol:132,version:0,state:oldState,conflict:false}));await read;
 assert.equal(c.data('version'),1);assert.equal(c.data('state.queue[0]'),'vendedor-2');
});
test('a network-loss event invalidates an in-flight read',async()=>{
 let done;const waiting=new Promise(resolve=>{done=resolve});const c=client(async()=>waiting);
 const read=c.run('refresh()');c.run('networkEpoch++;online=false');done(response({protocol:132,version:1,state:c.data('blank()'),conflict:false}));await read;assert.equal(c.data('online'),false);assert.equal(c.data('version'),0);
});

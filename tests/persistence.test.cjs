const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const code=src.slice(0,src.indexOf('function actionButton('));
const config={url:'https://test.supabase.co',key:'sb_publishable_fake',token:'00000000-0000-4000-8000-000000000001'};
function client(ls,db,{blockLS=false,blockDB=false}={}){
 const localStorage={getItem:k=>{if(blockLS)throw Error('blocked');return ls.get(k)??null},setItem:(k,v)=>{if(blockLS)throw Error('blocked');ls.set(k,v)}};
 const indexedDB={open(){if(blockDB)throw Error('blocked');let r={result:{objectStoreNames:{contains:()=>true},transaction(){const tx={objectStore(){return {get(k){const req={result:db.get(k)};queueMicrotask(()=>req.onsuccess());return req},put(v,k){db.set(k,structuredClone(v));queueMicrotask(()=>tx.oncomplete())}}}};return tx}}};queueMicrotask(()=>r.onsuccess());return r}};
 const ctx=vm.createContext({localStorage,indexedDB,Date,JSON,Math,crypto:globalThis.crypto,setTimeout,clearTimeout,console});vm.runInContext(code,ctx);
 return async (v)=>{const r=await vm.runInContext(v,ctx);return r==null?r:JSON.parse(JSON.stringify(r))};
}
test('connection survives fresh page with same browser storage',async()=>{const ls=new Map(),db=new Map();let a=client(ls,db);await a(`config=${JSON.stringify(config)};version=12;state=blank();state.team[0].name='Kartick';saveSession()`);let b=client(ls,db);let r=await b('restoreSession()');assert.deepEqual(r.config,config);assert.equal(r.version,12);assert.equal(r.state.team[0].name,'Kartick');});
test('IndexedDB fallback works when localStorage is blocked',async()=>{const ls=new Map(),db=new Map();let a=client(ls,db,{blockLS:true});assert.equal(await a(`config=${JSON.stringify(config)};version=3;saveSession()`),true);let b=client(ls,db,{blockLS:true});assert.deepEqual((await b('restoreSession()')).config,config);});
test('storage denial is reported instead of claiming persistent access',async()=>{let a=client(new Map(),new Map(),{blockLS:true,blockDB:true});assert.equal(await a(`config=${JSON.stringify(config)};saveSession()`),false);assert.match(await a('persistenceWarning'),/no permite conservar/);});
test('explicit logout does not restore an older connection',async()=>{const ls=new Map(),db=new Map();let a=client(ls,db);await a(`config=${JSON.stringify(config)};saveSession()`);await a('config=null;state=blank();version=null;saveSession()');let b=client(ls,db);assert.equal((await b('restoreSession()')).config,null);});
test('existing V1.2 connection migrates without requiring another credential',async()=>{const ls=new Map([['retail-flow-connection-v1',JSON.stringify(config)]]);let a=client(ls,new Map());assert.deepEqual((await a('restoreSession()')).config,config);});

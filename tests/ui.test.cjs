const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
const ids=[...html.matchAll(/id="([^"]+)"/g)].map(x=>x[1]);
const TOKEN='00000000-0000-4000-8000-000000000001',KEY='a'.repeat(64),KEY2='b'.repeat(64),TOPIC='rf141-'+'d'.repeat(64),conf={url:'https://test.supabase.co',key:'sb_publishable_fake',token:TOKEN};
const initial={team:['Kartick','Felipa','Rahul','Diyal','Nishu','Ana','Yogesh'].map((name,i)=>({name,id:String(i+1)})),queue:['1','2','3','4','5','6','7'],busy:[],away:[],store:'Tienda'};
const json=JSON.stringify,clone=x=>JSON.parse(json(x)),response=data=>({ok:true,status:200,json:async()=>clone(data)});
const wait=()=>new Promise(r=>setTimeout(r,10));
function makeDOM(){
 const elements=new Map(),eventListeners=new Map();
 function el(id){
  if(elements.has(id))return elements.get(id);
  const classes=new Set(), attrs={};
  if(['overlay','setupCard','heroActions','logout','addForm'].includes(id))classes.add('hidden');
  const obj={id,value:'',textContent:'',innerHTML:'',disabled:false,open:false,attrs,children:[],
   classList:{toggle:(k,b)=>b===undefined?(classes.has(k)?classes.delete(k):classes.add(k)):b?classes.add(k):classes.delete(k),contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},
   setAttribute:(k,v)=>attrs[k]=v,querySelector:()=>el(id+'-child'),querySelectorAll:()=>[],focus(){},addEventListener:(k,fn)=>eventListeners.set(id+':'+k,fn),insertAdjacentHTML(){},
  };elements.set(id,obj);return obj;
 }
 ids.forEach(el);
 const tabs=['queue','history','settings'].map(name=>({...el('tab-'+name),dataset:{tab:name}}));const screens=['queue','history','settings'].map(el);
 const document={hidden:false,getElementById:el,activeElement:el('focus'),addEventListener:(k,fn)=>eventListeners.set(k,fn),
 querySelectorAll:q=>q==='.admin-only'?[el('heroActions'),el('addForm')]:q==='[data-tab]'?tabs:q==='.screen'?screens:[]};
 return {el,document,eventListeners,tabs};
}
function env({record={config:conf,adminKey:null,state:initial},globals={}}={}){
 const {el,document,eventListeners,tabs}=makeDOM(),storage=new Map(),windowEvents=new Map(),writes=[],reads=[];
 let s=clone(initial),v=0;let copied='',c;
 if(record){storage.set('retail-flow-room-v5',json({config:record.config,roomId:'room-test'}));storage.set('retail-flow-cache-v5',json({roomId:'room-test',state:record.state}));storage.set('retail-flow-admin-v5',json({roomId:'room-test',key:record.adminKey}));}
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,x)=>storage.set(k,x),removeItem:k=>storage.delete(k)};
 const navigator={onLine:true,clipboard:{writeText:async x=>{copied=x}}};
 const fetch=async(url,opt)=>{
  const body=JSON.parse(opt.body),name=url.split('/').at(-1),actor=body.p_admin_key===KEY?'Kartick':body.p_admin_key===KEY2?'Diyal':null;
  if(name==='rf_read_v141'){reads.push(body);return response({protocol:141,version:v,admin:actor,topic:TOPIC,...(body.p_version===v?{unchanged:true}:{state:s})})}
  if(name==='rf_history_v141')return response({protocol:141,version:v,log:[]});
  if(name==='rf_apply_v141'){
   writes.push(body);if(!actor)return {ok:false,status:403};
   if(body.p_version!==v)return response({protocol:141,version:v,state:s,admin:actor,topic:TOPIC,conflict:true});
   // execute model in client VM solely to mock server transition; actual SQL tested separately
   s=clone(vm.runInContext('applyLocal('+json(s)+','+json(body.p_action)+')',c));v++;
   return response({protocol:141,version:v,state:s,admin:actor,topic:TOPIC,conflict:false});
  }
  throw Error('unexpected RPC '+name)
 };
 c=vm.createContext({console,crypto:globalThis.crypto,document,localStorage,navigator,fetch,AbortController,setTimeout,clearTimeout,setInterval:()=>0,clearInterval:()=>{},URL,URLSearchParams,atob,location:{hash:'',href:'https://retail.test/',pathname:'/',search:''},history:{replaceState(){}},window:{addEventListener:(k,f)=>windowEvents.set(k,f)},confirm:()=>true,...globals});
 vm.runInContext(src,c);
 return {el,document,eventListeners,windowEvents,writes,reads,storage,tabs,navigator,c,run:x=>vm.runInContext(x,c),copied:()=>copied};
}
test('full script starts connected in read-only mode; login enables admin controls, logout disables',async()=>{
 const x=env();await wait();
 assert.equal(x.el('nextName').textContent,'Kartick');assert.equal(x.el('heroActions').classList.contains('hidden'),true);
 assert.equal(x.el('queueList').innerHTML.includes('data-action="away"'),false);
 x.el('adminKey').value=KEY;x.el('adminForm').onsubmit({preventDefault(){}});await wait();
 assert.equal(x.el('roleLabel').textContent,'Admin · Kartick');assert.equal(x.el('heroActions').classList.contains('hidden'),false);
 assert.equal(x.el('queueList').innerHTML.includes('data-action="away"'),true);
 x.el('assign').onclick();await wait();assert.equal(x.el('nextName').textContent,'Felipa');
 assert.equal(x.writes[0].p_action.type,'assign');assert.equal(x.writes[0].p_admin_key,KEY);
 await x.el('share').onclick();assert.ok(x.copied().includes(TOKEN));assert.ok(!x.copied().includes(KEY));
 await x.el('logout').onclick();await wait();assert.equal(x.el('heroActions').classList.contains('hidden'),true);assert.equal(x.el('assign').disabled,true);
});
test('finish uses one action without result and moves back; offline locks operations',async()=>{
 const x=env({record:{config:conf,adminKey:KEY2,state:initial}});await wait();
 x.el('assign').onclick();await wait();const b={dataset:{action:'finish',id:'1'}};
 x.eventListeners.get('click')({target:{closest:()=>b}});await wait();
 assert.equal(x.writes[1].p_action.type,'finish');assert.equal('result' in x.writes[1].p_action,false);assert.equal(x.run('state.queue.at(-1)'),'1');
 x.navigator.onLine=false;x.windowEvents.get('offline')();assert.equal(x.el('assign').disabled,true);
 x.el('assign').onclick();assert.equal(x.writes.length,2);
});
test('command panel requires explicit confirmation, fallback without SpeechRecognition',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();x.el('voiceCommand').onclick();
 assert.equal(x.el('record').disabled,true);x.el('commandText').value='pon a Nishu en posición 2';x.el('parseCommand').onclick();
 assert.equal(x.el('voiceConfirm').disabled,false);assert.match(x.el('voicePreview').textContent,/Nishu.*2/);assert.equal(x.writes.length,0);
 x.el('voiceConfirm').onclick();await wait();
 assert.equal(x.writes[0].p_action.type,'move');assert.equal(x.writes[0].p_action.position,1);assert.equal(x.run('state.queue[1]'),'5');
});
test('all literal DOM ids exist in static markup or runtime dialog',()=>{
 const dynamic=[...src.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);for(const [,id] of src.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id)||dynamic.includes(id),id);
 assert.equal(new Set(ids).size,ids.length);
});

test('simulated speech recognition records and previews a command but cannot write before confirmation',async()=>{
 let current; class Speech{constructor(){current=this}start(){this.started=true}stop(){this.onend?.()}abort(){this.aborted=true}}
 const x=env({record:{config:conf,adminKey:KEY,state:initial},globals:{SpeechRecognition:Speech}});await wait();x.el('voiceCommand').onclick();
 assert.equal(current.started,true);assert.equal(current.lang,'es-ES');
 const interim=[{transcript:'Nishu'}];interim.isFinal=false;current.onresult({results:[interim]});assert.equal(x.el('voiceConfirm').disabled,true);
 const final=[{transcript:'Yogesh atiende'}];final.isFinal=true;current.onresult({results:[final]});current.onend();
 assert.equal(x.el('voiceConfirm').disabled,false);assert.equal(x.writes.length,0);x.el('voiceConfirm').onclick();await wait();assert.equal(x.writes[0].p_action.id,'7');
});
test('Realtime joins the correct topic and uses a signal only to trigger verified read',async()=>{
 let socket;
 class FakeWS{
  constructor(url){this.url=url;this.sent=[];socket=this}
  send(data){this.sent.push(JSON.parse(data))}
  close(){this.closed=true}
 }
 const x=env({record:{config:conf,adminKey:KEY,state:initial},globals:{WebSocket:FakeWS}});
 await wait();assert.ok(socket.url.startsWith('wss://test.supabase.co/realtime/v1/websocket?'));
 assert.ok(!socket.url.includes(KEY));assert.ok(!socket.url.includes(TOKEN));
 socket.onopen();assert.equal(socket.sent[0].event,'phx_join');assert.equal(socket.sent[0].topic,'realtime:'+TOPIC);
 socket.onmessage({data:json({topic:'realtime:'+TOPIC,event:'phx_reply',ref:'1',payload:{status:'ok'}})});await wait();
 assert.equal(x.el('syncMode').textContent,'Tiempo real');const previous=x.reads.length;
 socket.onmessage({data:json({topic:'realtime:'+TOPIC,event:'broadcast',payload:{event:'changed',payload:{state:'malicious'}}})});await wait();
 assert.ok(x.reads.length>previous);assert.equal(x.run('state.queue[0]'),'1');assert.equal(x.writes.length,0);
 socket.onerror();assert.equal(x.el('syncMode').textContent,'Actualización automática');assert.equal(socket.closed,true);
});

test('regression: offline administrator can sign out and reconnect only as reader',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();
 x.navigator.onLine=false;x.windowEvents.get('offline')();
 assert.equal(x.el('logout').classList.contains('hidden'),false);assert.equal(x.run('adminKey'),KEY);
 await x.el('logout').onclick();assert.equal(x.run('adminKey'),null);assert.equal(JSON.parse(x.storage.get('retail-flow-admin-v5')).key,null);
 x.navigator.onLine=true;x.windowEvents.get('online')();await wait();
 assert.equal(x.run('admin'),null);assert.equal(x.run('canWrite()'),false);
});
test('regression: partial transcript after recognition error cannot auto-confirm',async()=>{
 let current; class Speech{constructor(){current=this}start(){}abort(){}}
 const x=env({record:{config:conf,adminKey:KEY,state:initial},globals:{SpeechRecognition:Speech}});await wait();
 x.el('voiceCommand').onclick();const interim=[{transcript:'Yogesh atiende'}];interim.isFinal=false;
 current.onresult({results:[interim]});current.onerror();current.onend();
 assert.equal(x.el('voiceConfirm').disabled,true);assert.equal(x.writes.length,0);
 x.el('parseCommand').onclick();assert.equal(x.el('voiceConfirm').disabled,false);
});
test('regression: legacy combined record never restores an old admin key (even with IDB)',async()=>{
 const x=env();await wait();
 x.storage.delete('retail-flow-room-v5');x.storage.delete('retail-flow-admin-v5');
 x.storage.set('retail-flow-session-v4',json({config:conf,adminKey:KEY,state:initial,savedAt:1}));
 x.run('dbGet=async()=>null');
 const restored=await x.run('restoreSession()');assert.equal(restored.adminKey,null);assert.equal(restored.config.token,TOKEN);
 x.run('dbGet=async k=>k===SESSION?{config:null,roomId:"tombstone",savedAt:100}:null');
 const tombstone=await x.run('restoreSession()');assert.equal(tombstone.config,null);assert.equal(tombstone.adminKey,null);
});
test('regression: stale cache write cannot republish another tab’s logged-out credential',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();
 x.storage.set('retail-flow-admin-v5',json({roomId:'room-test',key:null}));
 await x.run('saveSession()');
 assert.equal(JSON.parse(x.storage.get('retail-flow-admin-v5')).key,null);
 assert.equal(JSON.parse(x.storage.get('retail-flow-cache-v5')).adminKey,undefined);
 assert.equal(await x.run("dispatch({type:'assign',id:'1'})"),false);await wait();
 assert.equal(x.writes.length,0);assert.equal(x.run('adminKey'),null);
});
test('regression: response completing in background never reenables controls',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();
 let allow;x.c.fetch=async()=>await new Promise(r=>allow=r);
 const p=x.run("dispatch({type:'assign',id:'1'})");
 x.document.hidden=true;x.eventListeners.get('visibilitychange')();
 allow(response({protocol:141,version:1,admin:'Kartick',topic:TOPIC,state:{...initial,queue:initial.queue.slice(1),busy:[{id:'1',at:new Date().toISOString(),attention_id:'a',returning:false}]}}));await p;
 assert.equal(x.run('online'),false);assert.equal(x.run('canWrite()'),false);
});
test('regression: queue empty cancels stale spoken next-person announcement',async()=>{
 let cancelled=0,spoken=[];
 const x=env({record:{config:conf,adminKey:KEY,state:initial},globals:{speechSynthesis:{cancel:()=>cancelled++,speak:v=>spoken.push(v.text)},SpeechSynthesisUtterance:class{constructor(t){this.text=t}}}});
 await wait();x.run("voiceEnabled=true;announceNext('1',true);announceNext(undefined)");
 assert.deepEqual(spoken,['Ahora le toca a Kartick']);assert.equal(cancelled,2);
});
test('regression: failed invitation is not persisted as a real room',async()=>{
 const candidate={...conf,token:'00000000-0000-4000-8000-000000000009'};
 const x=env({record:null,globals:{location:{hash:'#'+new URLSearchParams(candidate),href:'https://retail.test/',pathname:'/',search:''},fetch:async()=>({ok:false,status:403})}});
 await wait();assert.equal(x.run('config'),null);assert.equal(x.storage.has('retail-flow-room-v5'),false);
});
test('regression: removing shared access record invalidates old administrator and creates room tombstone',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();
 x.storage.delete('retail-flow-room-v5');x.windowEvents.get('storage')({key:'retail-flow-room-v5',newValue:null});
 assert.equal(x.run('config'),null);assert.equal(x.run('adminKey'),null);assert.equal(JSON.parse(x.storage.get('retail-flow-room-v5')).config,null);
});
test('regression: room public key change invalidates prior privilege',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();
 const c={...conf,key:'sb_publishable_changed'};
 x.storage.set('retail-flow-room-v5',json({config:c,roomId:'changed'}));x.windowEvents.get('storage')({key:'retail-flow-room-v5'});await wait();
 assert.equal(x.run('config.key'),c.key);assert.equal(x.run('adminKey'),null);assert.equal(x.run('canWrite()'),false);
});
test('regression: no automatic mutation retry after lifecycle changes',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();
 let reject,calls=0;x.c.fetch=async()=>{calls++;return await new Promise((_,r)=>reject=r)};
 const p=x.run("dispatch({type:'assign',id:'1'})");x.document.hidden=true;x.eventListeners.get('visibilitychange')();reject(new Error('lost'));await p;
 assert.equal(calls,1);assert.equal(x.run('online'),false);
});

test('regression: a newer IndexedDB room tombstone defeats stale local access',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();
 x.storage.set('retail-flow-room-v5',json({config:conf,roomId:'room-test',savedAt:1}));
 x.run('dbGet=async k=>k===SESSION?{config:null,roomId:"newer-tombstone",savedAt:100}:null');
 const restored=await x.run('restoreSession()');assert.equal(restored.config,null);assert.equal(restored.adminKey,null);assert.equal(JSON.parse(x.storage.get('retail-flow-room-v5')).config,null);assert.equal(x.storage.has('retail-flow-admin-v5'),false);
});

test('V1.4.2: offline logout during a pending mutation clears credentials and ignores late admin response',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial}});await wait();
 const original=x.c.fetch;let release;
 x.c.fetch=async(url,opt)=>{
  if(url.endsWith('/rf_apply_v141')){
   const committed=await original(url,opt); // server commits, but client has not got response
   return new Promise(resolve=>{release=()=>resolve(committed)});
  }
  return original(url,opt);
 };
 x.el('assign').onclick();await wait();assert.ok(release);assert.equal(x.run('pending'),true);
 x.navigator.onLine=false;x.windowEvents.get('offline')();
 assert.equal(x.el('logout').disabled,false);
 await x.el('logout').onclick();
 assert.equal(x.run('pending'),false);assert.equal(x.run('adminKey'),null);
 assert.equal(JSON.parse(x.storage.get('retail-flow-admin-v5')).key,null);
 assert.equal(x.el('heroActions').classList.contains('hidden'),true);
 assert.match(x.el('notice').textContent,/pendiente/);
 release();await wait();
 assert.equal(x.run('admin'),null);assert.equal(x.writes.length,1);
 x.navigator.onLine=true;x.windowEvents.get('online')();await wait();
 assert.equal(x.el('nextName').textContent,'Felipa');
 assert.equal(x.el('roleLabel').textContent,'Consulta');
 assert.equal(x.run('canWrite()'),false);
 assert.equal(x.writes.length,1);
});
test('V1.4.2: prefetch overlaps slow IndexedDB but never authorizes until room is reconciled',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial},globals:{indexedDB:{open:()=>({})}}});
 await wait();assert.equal(x.el('nextName').textContent,'Kartick');
 assert.equal(x.reads.length,1);assert.equal(x.run('booting'),true);
 assert.equal(x.run('canWrite()'),false);assert.equal(x.el('heroActions').classList.contains('hidden'),true);
 await new Promise(r=>setTimeout(r,1300));
 assert.equal(x.run('booting'),false);assert.equal(x.run('canWrite()'),true);
 assert.equal(x.reads.length,1);
});
test('V1.4.2: old prefetch is discarded when admin logs out in another tab during startup',async()=>{
 const x=env({record:{config:conf,adminKey:KEY,state:initial},globals:{indexedDB:{open:()=>({})}}});
 await wait();assert.equal(x.reads.length,1);
 x.storage.set('retail-flow-admin-v5',json({roomId:'room-test',key:null}));
 x.windowEvents.get('storage')({key:'retail-flow-admin-v5'});
 await new Promise(r=>setTimeout(r,1300));
 assert.equal(x.run('adminKey'),null);assert.equal(x.run('canWrite()'),false);
 assert.equal(x.el('roleLabel').textContent,'Consulta');
 assert.equal(x.reads.at(-1).p_admin_key,null);
});
test('V1.4.2: closely spaced Realtime signals trigger a trailing confirmed read',async()=>{
 let socket;
 class FakeWS{constructor(url){this.url=url;socket=this}send(){}close(){}}
 const x=env({globals:{WebSocket:FakeWS}});await wait();socket.onopen();
 socket.onmessage({data:json({topic:'realtime:'+TOPIC,event:'phx_reply',ref:'1',payload:{status:'ok'}})});await wait();
 const baseline=x.reads.length, signal=()=>socket.onmessage({data:json({topic:'realtime:'+TOPIC,event:'broadcast',payload:{event:'changed'}})});
 signal();await wait();signal();await new Promise(r=>setTimeout(r,240));
 assert.ok(x.reads.length>=baseline+2);
});
test('V1.4.2: healthy socket fallback reads only after eight seconds; disconnected socket after two',async()=>{
 let tick;
 const x=env({globals:{setInterval:(fn)=>{if(!tick)tick=fn;return 0}}});await wait();
 let base=x.reads.length;
 x.run('wsJoined=true;lastRead=lastAttempt=Date.now()-4000');tick();await wait();assert.equal(x.reads.length,base);
 x.run('lastRead=lastAttempt=Date.now()-8100');tick();await wait();assert.equal(x.reads.length,++base);
 x.run('wsJoined=false;lastRead=lastAttempt=Date.now()-1500');tick();await wait();assert.equal(x.reads.length,base);
 x.run('lastRead=lastAttempt=Date.now()-2100');tick();await wait();assert.equal(x.reads.length,++base);
});

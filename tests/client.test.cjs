const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const code=source.slice(0,source.indexOf("$('cancel').onclick=close;"));
const TOKEN='00000000-0000-4000-8000-000000000001',KEY='a'.repeat(64),KEY2='b'.repeat(64),TOPIC='rf141-'+'d'.repeat(64);
const config={url:'https://test.supabase.co',key:'sb_publishable_fake',token:TOKEN};
const initial={team:['Kartick','Felipa','Rahul','Diyal','Nishu','Ana','Yogesh'].map((name,i)=>({name,id:String(i+1)})),queue:['1','2','3','4','5','6','7'],busy:[],away:[],store:'Tienda'};
const json=x=>JSON.stringify(x), plain=x=>JSON.parse(JSON.stringify(x));
const response=data=>({ok:true,status:200,json:async()=>structuredClone(data)});
function client(fetch=async()=>{throw Error('unexpected network')},opts={}){
 const store=new Map(),elements=new Map(),el=id=>{
  if(!elements.has(id))elements.set(id,{id,textContent:'',innerHTML:'',value:'',disabled:false,hidden:false,open:false,classList:{toggle(){},add(){},remove(){},contains(){return false}},setAttribute(){},querySelector(){return el(id+'-child')},querySelectorAll(){return []},focus(){},insertAdjacentHTML(){}});
  return elements.get(id)
 };
 const document={hidden:false,getElementById:el,querySelectorAll:()=>[],activeElement:el('focus')};
 const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const c=vm.createContext({console,crypto:globalThis.crypto,localStorage,document,Date,Math,JSON,fetch,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,navigator:{onLine:true},atob,URL,URLSearchParams,...opts});
 vm.runInContext(code,c);
 vm.runInContext('state='+json(initial)+'; config='+json(config)+'; version=0; topic='+json(TOPIC)+'; adminKey='+json(KEY)+'; admin="Kartick"; booting=false;online=true; render=()=>{};msg=t=>{globalThis.notice=t};saveSession=async()=>true;startSocket=()=>{};',c);
 return {c,el,store,run:expr=>vm.runInContext(expr,c),data:expr=>plain(vm.runInContext(expr,c)),set:(k,v)=>vm.runInContext(k+'='+json(v),c)};
}
function update(s,a,c=client()){c.set('state',s);return c.data('applyLocal(state,'+json(a)+')')}
function snapshot(s,v,admin='Kartick',extra={}){return {protocol:141,version:v,state:s,admin,topic:TOPIC,conflict:false,...extra}}
test('all seven busy: first to finish goes first, regardless of original registration',()=>{
 const c=client();let s=initial;
 for(const id of s.queue.slice())s=update(s,{type:'assign',id},c);
 assert.deepEqual(s.queue,[]);
 for(const id of ['7','2','5','1','3','6','4']){const a=s.busy.find(x=>x.id===id);s=update(s,{type:'finish',...a},c)}
 assert.deepEqual(s.queue,['7','2','5','1','3','6','4']);assert.equal(s.busy.length,0);
});
test('recurrent consumes normal turn and rejoins in finishing order',()=>{
 let s=update(initial,{type:'returning',id:'7'});assert.deepEqual(s.queue,['1','2','3','4','5','6']);
 s=update(s,{type:'assign_manual',id:'4'});const a=s.busy.find(x=>x.id==='4');s=update(s,{type:'finish',...a});s=update(s,{type:'finish',...s.busy[0]});
 assert.deepEqual(s.queue,['1','2','3','5','6','4','7']);assert.equal(s.team[0].served,undefined);
});
test('move exactly to middle, first and last, preserving everyone else',()=>{
 let s=update(initial,{type:'move',id:'5',position:1});assert.deepEqual(s.queue,['1','5','2','3','4','6','7']);
 s=update(s,{type:'move',id:'1',position:6});assert.deepEqual(s.queue,['5','2','3','4','6','7','1']);
 s=update(s,{type:'move',id:'7',position:0});assert.deepEqual(s.queue,['7','5','2','3','4','6','1']);
});
test('finish and leave have no result or reason; duplicate finish is rejected',()=>{
 let s=update(initial,{type:'assign',id:'1'});const a=s.busy[0];s=update(s,{type:'finish',...a});
 assert.throws(()=>update(s,{type:'finish',...a}),/cambiado/);s=update(s,{type:'away',id:'2'});assert.deepEqual(s.away,['2']);s=update(s,{type:'back',id:'2'});assert.equal(s.queue.at(-1),'2');
});
test('reject busy/away move, invalid target and assignment to wrong person',()=>{
 let s=update(initial,{type:'assign',id:'1'});assert.throws(()=>update(s,{type:'move',id:'1',position:0}),/disponible/);
 assert.throws(()=>update(s,{type:'move',id:'2',position:8}),/Posición/);assert.throws(()=>update(s,{type:'move',id:'2',position:1.5}),/Posición/);
 assert.throws(()=>update(s,{type:'assign',id:'3'}),/siguiente/);
});
test('randomized 5000 valid transitions preserve partition and exact FIFO',()=>{
 const c=client();let s=structuredClone(initial),seed=97;
 const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};const pick=a=>a[rnd(a.length)];
 for(let i=0;i<5000;i++){
  const a=[];if(s.queue.length){let id=pick(s.queue);a.push({type:'assign',id:s.queue[0]},{type:'returning',id},{type:'away',id},{type:'move',id,position:rnd(s.queue.length)})}
  if(s.busy.length)a.push({type:'finish',...pick(s.busy)});if(s.away.length)a.push({type:'back',id:pick(s.away)});
  const action=pick(a),old=structuredClone(s);s=update(s,action,c);
  assert.equal(c.run('validState('+json(s)+')'),true);
  if(['finish','back'].includes(action.type))assert.equal(s.queue.at(-1),action.id);
  if(action.type==='move')assert.deepEqual(s.queue.filter(x=>x!==action.id),old.queue.filter(x=>x!==action.id));
 }
});
test('voice parses common Spanish instructions and numbers',()=>{
 const c=client();
 for(const [phrase,type,id,pos] of [
  ['Yogesh atiende','assign_manual','7'],['que Yogesh atienda un cliente','assign_manual','7'],['Yogesh ha salido','away','7'],['cliente recurrente de Yogesh','returning','7'],['Nishu sale','away','5'],
  ['pon a Felipa en tercera posición','move','2',2],['pon a Felipa en posición 3','move','2',2],['pon a Felipa en la posición 3','move','2',2],
  ['pon a Ana en primer lugar','move','6',0],['siguiente Rahul','move','3',0],['Diyal último','move','4',6],
  ['mueve a Nishu al puesto 2','move','5',1]
 ]){const a=c.data('parseVoice('+json(phrase)+',state)');assert.equal(a.type,type,phrase);assert.equal(a.id,id,phrase);if(pos!==undefined)assert.equal(a.position,pos,phrase)}
});
test('voice handles finish/back and preserves exact attention ID',()=>{
 const c=client();let s=update(initial,{type:'assign_manual',id:'5'});s=update(s,{type:'away',id:'7'});c.set('state',s);
 let a=c.data('parseVoice("Nishu ha terminado",state)');assert.equal(a.type,'finish');assert.equal(a.attention_id,s.busy[0].attention_id);
 a=c.data('parseVoice("Yogesh volvió disponible",state)');assert.equal(a.type,'back');
 assert.equal(c.data('parseVoice("Nishu ha terminado de atender al cliente",state)').type,'finish');assert.equal(c.data('parseVoice("Yogesh ha vuelto",state)').type,'back');
});
test('voice rejects unknown, ambiguous, negated, impossible and multi-person commands',()=>{
 const c=client();for(const phrase of ['no saques a Felipa fuera','Felipa o Nishu atiende','Felipa termina','pon a Nishu en posición 99','que le toca a Pepe','Yogesh fuera y atiende','no Nishu atiende','Felipa está','manda a Ana'])assert.throws(()=>c.run('parseVoice('+json(phrase)+',state)'),undefined,phrase);
});
test('shared response rejects old protocol and malformed busy IDs',()=>{
 const c=client();assert.throws(()=>c.run('checkResponse({protocol:132})'),/migración/);
 const s={...initial,queue:initial.queue.slice(1),busy:[{id:'1',at:new Date().toISOString()}]};assert.throws(()=>c.run('checkResponse('+json(snapshot(s,1))+')'),/inválido/);
});
test('reader cannot dispatch an RPC even though connected; offline admin blocked',async()=>{
 let calls=0;const c=client(async()=>{calls++;throw Error('unexpected')});
 c.run('admin=null;adminKey=null');assert.equal(await c.run('dispatch({type:"assign",id:"1"})'),false);
 c.run('admin="Diyal";adminKey='+json(KEY2)+';online=false');assert.equal(await c.run('dispatch({type:"assign",id:"1"})'),false);assert.equal(calls,0);
});
test('admin key is included in write, retry retains same request id and no state injection',async()=>{
 const writes=[];const s=update(initial,{type:'assign',id:'1'});const c=client(async(url,opt)=>{writes.push(JSON.parse(opt.body));if(writes.length===1)throw Error('lost response');return response(snapshot(s,1,'Kartick',{duplicate:true}))});
 assert.equal(await c.run('dispatch({type:"assign",id:"1"})'),true);assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);assert.equal(writes[0].p_admin_key,KEY);assert.ok(writes[0].p_action.request_id);assert.ok(!('p_state' in writes[0]));assert.equal(c.data('state.queue[0]'),'2');
});
test('stale version conflict adopts latest state without replay',async()=>{
 const s=update(initial,{type:'move',id:'7',position:0});const c=client(async()=>response(snapshot(s,1,'Kartick',{conflict:true})));
 assert.equal(await c.run('dispatch({type:"assign",id:"1"})'),false);assert.equal(c.data('state.queue[0]'),'7');assert.match(c.run('notice'),/Otro dispositivo/);
});
test('a late read does not overwrite confirmed mutation',async()=>{
 let finish;const waiting=new Promise(r=>finish=r);const s=update(initial,{type:'assign',id:'1'}),c=client(async(url)=>url.endsWith('rf_read_v141')?waiting:response(snapshot(s,1)));
 const read=c.run('refresh()');await c.run('dispatch({type:"assign",id:"1"})');finish(response(snapshot(initial,0)));await read;assert.equal(c.data('version'),1);assert.equal(c.data('state.queue[0]'),'2');
 c.run('config=null;refreshAgain=false');
});
test('read uses version-only response and demotes revoked admin',async()=>{
 let body;const c=client(async(url,opts)=>{body=JSON.parse(opts.body);return response({protocol:141,version:0,admin:null,topic:TOPIC,unchanged:true})});
 await c.run('refresh()');assert.equal(body.p_version,0);assert.equal(c.data('admin'),null);assert.equal(c.data('adminKey'),null);assert.equal(c.data('state.queue[0]'),'1');
});
test('network loss invalidates in-flight read',async()=>{
 let finish;const c=client(async()=>new Promise(r=>finish=r));const read=c.run('refresh()');c.run('netEpoch++;online=false;admin=null');finish(response(snapshot(initial,0)));await read;assert.equal(c.data('online'),false);c.run('config=null;refreshAgain=false');
});
test('cache strips counters and history; local v5 room and cache restore after backup reconciliation',async()=>{
 const c=client();const legacy={...initial,team:initial.team.map(x=>({...x,served:9,sales:3})),log:[{name:'A'}]};c.set('state',legacy);
 assert.equal(c.data('compact(state).team[0].served??null'),null);assert.equal(c.data('compact(state).log??null'),null);
 c.store.set('retail-flow-room-v5',json({config,roomId:'room-test'}));c.store.set('retail-flow-cache-v5',json({roomId:'room-test',state:initial}));c.store.set('retail-flow-admin-v5',json({roomId:'room-test',key:KEY}));c.run('dbGet=async()=>null');
 const record=await c.run('restoreSession()');assert.equal(record.adminKey,KEY);assert.equal(record.config.token,TOKEN);
});
test('cache without config is a tombstone; does not resurrect older connection',async()=>{
 const c=client();c.store.set('retail-flow-room-v5',json({config:null,roomId:'tombstone'}));c.store.set('retail-flow-session-v3',json({config}));assert.equal((await c.run('restoreSession()')).config,null);
});
test('public key validation and URL constraints',()=>{
 const c=client();assert.doesNotThrow(()=>c.run('validate('+json(config)+')'));assert.throws(()=>c.run('validate('+json({...config,key:'sb_secret_x'})+')'),/pública/);assert.throws(()=>c.run('validate('+json({...config,url:'https://example.com'})+')'),/HTTPS/);
});
test('history and queue return sanitized HTML for hostile team names',()=>{
 const c=client();const s=structuredClone(initial);s.team[0].name='<img src=x onerror=alert(1)>';c.set('state',s);const html=c.run('person("1","",btn("move","1","Mover"),0)');assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img/);
});
test('SQL disables old mutations, requires individual admin before mutation and contains smoke test',()=>{
 const sql=fs.readFileSync(require('node:path').join(__dirname,'../migration-v1.4.1.sql'),'utf8');
 assert.match(sql,/drop function if exists public.rf_apply\(uuid,bigint,jsonb\)/);assert.match(sql,/drop function if exists public.rf_write/);
 assert.match(sql,/actor:=rf_private.admin_name\(p_token,p_admin_key\);\s*if actor is null then raise exception/);
 assert.match(sql,/sha256\(convert_to\(clave_privada,'UTF8'\)\)/);assert.match(sql,/do \$verify\$/);assert.match(sql,/realtime.send\('\{\}'::jsonb/);
});

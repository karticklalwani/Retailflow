'use strict';
const PROTOCOL=141, SESSION='retail-flow-room-v5', CACHE='retail-flow-cache-v5', AUTH='retail-flow-admin-v5', LEGACY_SESSION='retail-flow-session-v4', OLD_SESSION='retail-flow-session-v3', OLD_CONF='retail-flow-connection-v1', AUDIO='retail-flow-voice-v1';
const $=id=>document.getElementById(id);
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const blank=()=>({team:[],queue:[],busy:[],away:[],store:'Mi tienda'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function saved(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function validState(s){
 if(!s||!['team','queue','busy','away'].every(k=>Array.isArray(s[k])))return false;
 if(!s.team.every(x=>x&&typeof x.id==='string'&&typeof x.name==='string'))return false;
 if(!s.busy.every(x=>x&&typeof x.id==='string'&&typeof x.at==='string'&&Number.isFinite(Date.parse(x.at))))return false;
 const ids=s.team.map(e=>e.id),used=[...s.queue,...s.away,...s.busy.map(e=>e.id)];
 return new Set(ids).size===ids.length&&ids.length===used.length&&new Set(used).size===used.length&&used.every(id=>ids.includes(id));
}
function compact(s){return {team:s.team.map(({id,name})=>({id,name})),queue:s.queue,busy:s.busy,away:s.away,store:s.store||'Mi tienda'}}
function applyLocal(old,a){
 // Local validation and tests only. Server always determines shared state.
 const s=JSON.parse(JSON.stringify(old)), e=s.team.find(x=>x.id===a.id), at=s.queue.indexOf(a.id);
 const requireQueue=()=>{if(at<0||!e)throw Error('El vendedor no está disponible.')};
 switch(a.type){
 case 'assign': case 'assign_manual': case 'returning':
  requireQueue();if(a.type==='assign'&&at!==0)throw Error('Ha cambiado el siguiente.');
  s.queue.splice(at,1);s.busy.push({id:a.id,at:new Date().toISOString(),attention_id:uid(),returning:a.type==='returning'});break;
 case 'move':
  requireQueue();if(!Number.isInteger(a.position)||a.position<0||a.position>=s.queue.length)throw Error('Posición inválida.');
  s.queue.splice(at,1);s.queue.splice(a.position,0,a.id);break;
 case 'away':requireQueue();s.queue.splice(at,1);s.away.push(a.id);break;
 case 'back':if(!s.away.includes(a.id))throw Error('Ya no está fuera.');s.away=s.away.filter(x=>x!==a.id);s.queue.push(a.id);break;
 case 'finish':
  if(!s.busy.some(x=>x.id===a.id&&x.at===a.at&&x.attention_id===a.attention_id&&x.attention_id))throw Error('La atención ha cambiado.');
  s.busy=s.busy.filter(x=>x.id!==a.id);s.queue.push(a.id);break;
 case 'add':if(!a.name?.trim()||a.name.trim().length>40||s.team.length>=100||s.team.some(x=>x.id===a.id||x.name.toLowerCase()===a.name.trim().toLowerCase()))throw Error('Nombre inválido o duplicado.');s.team.push({id:a.id,name:a.name.trim()});s.queue.push(a.id);break;
 case 'remove':if(!e||s.busy.some(x=>x.id===a.id))throw Error('Finaliza primero la atención.');s.team=s.team.filter(x=>x.id!==a.id);s.queue=s.queue.filter(x=>x!==a.id);s.away=s.away.filter(x=>x!==a.id);break;
 default:throw Error('Acción no válida.');
 }
 return s;
}
function validate(c){
 if(!c||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url))throw Error('Introduce la URL HTTPS de Supabase.');
 if(!c.key||c.key.startsWith('sb_secret_'))throw Error('Usa solo la clave pública.');
 if(c.key.startsWith('eyJ')){try{const p=JSON.parse(atob(c.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(p.role!=='anon')throw Error()}catch{throw Error('La clave JWT debe ser anon.')}}else if(!c.key.startsWith('sb_publishable_'))throw Error('Clave pública no reconocida.');
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(c.token))throw Error('Código de sala inválido.');
 return {url:c.url.toLowerCase(),key:c.key,token:c.token.toLowerCase()};
}
const validKey=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k);
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
function parseVoice(text,s){
 const str=norm(text), words=' '+str+' ';
 const matches=s.team.filter(e=>words.includes(' '+norm(e.name)+' '));
 if(matches.length!==1)throw Error('Di un solo nombre del equipo, exactamente como aparece en la cola.');
 const e=matches[0], id=e.id, clean=words.replace(' '+norm(e.name)+' ',' ').trim();
 const busy=s.busy.find(x=>x.id===id);
 const positionWords={primero:1,primera:1,primer:1,uno:1,segundo:2,segunda:2,dos:2,tercero:3,tercera:3,tercer:3,tres:3,cuarto:4,cuarta:4,cuatro:4,quinto:5,quinta:5,cinco:5,sexto:6,sexta:6,seis:6,septimo:7,septima:7,siete:7,octavo:8,octava:8,ocho:8,noveno:9,novena:9,nueve:9,decimo:10,decima:10,diez:10};
 // Delimit commands to recognized verbs and exactly one intention.
 if(/\b(no|nunca|ni|excepto|despues|antes|y|o|si)\b/.test(clean))throw Error('Usa una sola instrucción directa, sin condiciones ni negaciones.');
 let options=[];
 const finishing=/\b(termino|terminado|termina|terminar|finaliza|finalizado|finalizo|finalizar|acabo|acabado|acaba|acabar|listo|lista)\b/.test(clean);
 if(finishing)options.push({type:'finish',id,at:busy?.at,attention_id:busy?.attention_id});
 const back=/\b(vuelve|volver|volvio|vuelto|regresa|regreso|regresar|regresado|disponible|reincorpora|reincorporar|reincorporado)\b/.test(clean);
 if(/\b(fuera|sale|salir|pausa|salio|salido|saca|sacar)\b/.test(clean)&&!(back&&/\bde fuera\b/.test(clean)))options.push({type:'away',id});
 if(back)options.push({type:'back',id});
 if(/\b(recurrente|habitual)\b/.test(clean))options.push({type:'returning',id});
 else if(!finishing&&/\b(atiende|atienda|atender|atencion|asigna|asignar)\b/.test(clean))options.push({type:'assign_manual',id});
 const move=clean.match(/\b(?:posicion|puesto|lugar|turno)\s+(\d{1,2}|[a-z]+)\b/)||clean.match(/\ben\s+(?:la\s+|el\s+)?(\d{1,2}|[a-z]+)\b/);
 const ord=clean.split(' ').find(w=>positionWords[w]);
 if((/\b(siguiente|primero|primera|primer)\b/.test(clean)||/\ble toca\b/.test(clean))&&!move)options.push({type:'move',id,position:0});
 else if((move&&(/^[0-9]+$/.test(move[1])||positionWords[move[1]]))||ord||/\b(ultimo|ultima|final de la cola)\b/.test(clean)){
  const token=move?.[1], n=positionWords[token]||(/^[0-9]+$/.test(token||'')?Number(token):null)||positionWords[ord];
  const pos=/\b(ultimo|ultima|final de la cola)\b/.test(clean)?s.queue.length-1:n!=null?n-1:-1;
  if(pos>=0)options.push({type:'move',id,position:pos});
 }
 if(options.length!==1)throw Error('No he reconocido una instrucción única. Prueba «'+e.name+' ha terminado» o «pon a '+e.name+' en posición 2».');
 const action=options[0];applyLocal(s,action);return action;
}
function describe(a,s){const name=s.team.find(x=>x.id===a.id)?.name||'Vendedor';return ({finish:'Finalizar atención de '+name,away:'Sacar a '+name+' de la cola',back:'Reincorporar a '+name,returning:'Cliente recurrente para '+name,assign_manual:'Asignar cliente a '+name,move:'Mover a '+name+' a la posición '+(a.position+1)})[a.type]}
let config=null,adminKey=null,admin=null,state=blank(),version=null,online=false,pending=false,booting=true,generation=0,netEpoch=0,readTask=null,refreshAgain=false;
let topic=null,ws=null,wsJoined=false,wsHeartbeat=null,wsJoinTimer=null,wsSignalTimer=null,wsRetry=0,lastRead=0,lastAttempt=0,lastSignal=0,wsRef=0;
const POLL_REALTIME=8000, POLL_FALLBACK=2000, POLL_OFFLINE=2500, SIGNAL_INTERVAL=200;
let activeTab='queue',historyVersion=null,historyRows=[],historyTask=null,historyError='',dialogVersion=null,dialogGeneration=null,lastFocus=null,drag=null;
let roomId=null,roomLocal=false,authLocal=false,persistenceWarning='',dbPromise=null,saveChain=Promise.resolve(),voiceEnabled=saved(AUDIO)===true,announced=null,recognizer=null;
const canWrite=()=>!!config&&online&&!document.hidden&&navigator.onLine!==false&&!pending&&!booting&&!!admin&&validKey(adminKey);
const nameOf=id=>state.team.find(x=>x.id===id)?.name||'Vendedor';
function msg(s){$('notice').textContent=s||''}
function openDB(){
 if(!dbPromise)dbPromise=new Promise(resolve=>{
  try{const req=indexedDB.open('retail-flow-persistence',1), timer=setTimeout(()=>resolve(null),1200);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('settings'))req.result.createObjectStore('settings')};
   req.onsuccess=()=>{clearTimeout(timer);req.result.onversionchange=()=>req.result.close();resolve(req.result)};
   req.onerror=req.onblocked=()=>{clearTimeout(timer);resolve(null)};
  }catch{resolve(null)}
 });
 return dbPromise;
}
async function dbGet(key){const db=await openDB();if(!db)return null;return new Promise(resolve=>{try{const timer=setTimeout(()=>resolve(null),1200),req=db.transaction('settings','readonly').objectStore('settings').get(key);req.onsuccess=()=>{clearTimeout(timer);resolve(req.result??null)};req.onerror=()=>{clearTimeout(timer);resolve(null)}}catch{resolve(null)}})}
async function dbSet(key,value){
 const db=await openDB();if(!db)return false;
 return new Promise(resolve=>{try{
  const tx=db.transaction('settings','readwrite'),store=tx.objectStore('settings');
  const timer=setTimeout(()=>{try{tx.abort()}catch{}resolve(false)},1500);
  let skipped=false;
  // Transactions serialize writes across tabs. Never replace a more recent
  // room/tombstone with an older queued backup.
  if((key===SESSION||key===CACHE)&&value?.savedAt){
   const req=store.get(key);req.onsuccess=()=>{const old=req.result;if(old?.savedAt>value.savedAt){skipped=true;return}store.put(value,key)};
  }else store.put(value,key);
  tx.oncomplete=()=>{clearTimeout(timer);resolve(!skipped)};
  tx.onerror=tx.onabort=()=>{clearTimeout(timer);resolve(false)};
 }catch{resolve(false)}});
}
// Access records change only on explicit connection/login/logout. Cached snapshots
// cannot overwrite credentials or resurrect a disconnected room in another tab.
// Admin keys are deliberately NOT backed up in IndexedDB.
function readLocal(key){try{return {ok:true,value:JSON.parse(localStorage.getItem(key))}}catch{return {ok:false,value:null}}}
function writeLocal(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
function deleteLocal(key){try{localStorage.removeItem(key);return localStorage.getItem(key)===null}catch{return false}}
function cachedAdmin(id){const a=saved(AUTH);return a?.roomId===id&&validKey(a.key)?a.key:null}
function warnPersistence(text){persistenceWarning=text||'';if($('persistence'))$('persistence').textContent=persistenceWarning}
function storeAdmin(key){
 const record={roomId,key:validKey(key)?key:null};
 let ok=writeLocal(AUTH,record);
 if(!ok){const removed=deleteLocal(AUTH);if(!key)ok=removed}
 authLocal=!!key&&ok;
 if(!ok)warnPersistence(key?'La administración solo durará en esta pestaña. No se pudo guardar la clave.':'No se pudo borrar la clave guardada. No entregues el móvil: vuelve a intentar o revoca la clave en Supabase.');
 return ok;
}
function enqueueDB(key,record,guard=()=>true){
 const work=saveChain.then(()=>guard()?dbSet(key,record):false);
 saveChain=work.catch(()=>false);return work;
}
function persistRoom(){
 const record={config,roomId:uid(),savedAt:Date.now()};
 roomId=record.roomId;
 roomLocal=writeLocal(SESSION,record);
 // A failed overwrite must not leave the old connection as the fast path.
 if(!roomLocal&&!deleteLocal(SESSION))warnPersistence('No se pudo actualizar la conexión guardada. Comprueba el almacenamiento del navegador.');
 const writtenLocally=roomLocal;
 return enqueueDB(SESSION,record,()=>writtenLocally?saved(SESSION)?.roomId===record.roomId:roomId===record.roomId).then(idb=>{
  if(roomId===record.roomId&&!writtenLocally&&!idb)warnPersistence('La sala no se ha guardado. Conserva su enlace privado.');
  return writtenLocally||idb;
 });
}
function recordSession(){return {roomId,state:config?compact(state):null,version,savedAt:Date.now()}}
function saveSession(){
 if(!config||!roomId)return Promise.resolve(false);
 const record=recordSession(),id=roomId;
 // The current room is authoritative, even before a storage event reaches this tab.
 const stored=readLocal(SESSION);
 if(roomLocal&&stored.ok&&stored.value?.roomId!==id)return Promise.resolve(false);
 const prior=saved(CACHE);
 if(prior?.roomId===id&&Number.isSafeInteger(prior.version)&&Number.isSafeInteger(record.version)&&prior.version>record.version)return Promise.resolve(false);
 const ls=writeLocal(CACHE,record);
 return enqueueDB(CACHE,record,()=>roomId===id&&(!roomLocal||saved(SESSION)?.roomId===id)).then(idb=>{
  if(!ls&&!idb&&roomId===id)warnPersistence('No se pudo guardar la última cola. La conexión sigue dependiendo de Supabase.');
  return ls||idb;
 });
}
function localRoom(){
 const r=saved(SESSION);
 if(!r||!Object.hasOwn(r,'config')||typeof r.roomId!=='string')return null;
 const cache=saved(CACHE);
 return {...r,state:cache?.roomId===r.roomId?cache.state:null,adminKey:cachedAdmin(r.roomId),local:true};
}
async function restoreSession(stillCurrent=()=>true){
 const room=await dbGet(SESSION),local=localRoom();
 // First paint may use local cache, but a newer disconnect/room record in the
 // backup takes precedence before authorization is enabled.
 const backupValid=room&&Object.hasOwn(room,'config')&&typeof room.roomId==='string';
 if(local&&(!backupValid||room.roomId===local.roomId||(Number(room.savedAt)||0)<=(Number(local.savedAt)||0)))return local;
 if(backupValid){
  const cache=await dbGet(CACHE),current=localRoom();
  if(!stillCurrent())return current;
  if(current&&(!local||current.roomId!==local.roomId||current.savedAt!==local.savedAt))return current;
  if(local&&!current)return null;
  const localOK=writeLocal(SESSION,room);if(!localOK)deleteLocal(SESSION);
  deleteLocal(AUTH);
  return {...room,state:cache?.roomId===room.roomId?cache.state:null,adminKey:null,local:localOK};
 }
 // Import only the old room and state. Never recover an old admin credential
 // from the previous combined record (which may have survived logout).
 const choose=(a,b)=>a&&b?((Number(b.savedAt)||0)>(Number(a.savedAt)||0)?b:a):a||b;
 const old=choose(saved(LEGACY_SESSION),await dbGet(LEGACY_SESSION))||
  choose(saved(OLD_SESSION),await dbGet(OLD_SESSION));
 return old?{config:old.config,state:old.state,adminKey:null,local:false}:{config:saved(OLD_CONF),state:null,adminKey:null,local:false};
}
function loadCached(record){
 config=validate(record.config);roomId=record.roomId||null;roomLocal=record.local===true;
 adminKey=validKey(record.adminKey)&&roomLocal?record.adminKey:null;authLocal=!!adminKey;
 state=validState(record.state)?compact(record.state):blank();version=null;online=false;admin=null;fill(config);
}
function cancelSpeech(){try{globalThis.speechSynthesis?.cancel()}catch{}}
function accessCurrent(){
 if(roomLocal){const r=readLocal(SESSION);if(!r.ok||r.value?.roomId!==roomId)return false}
 if(authLocal){const a=readLocal(AUTH);if(!a.ok||a.value?.roomId!==roomId||a.value?.key!==adminKey)return false}
 return true;
}
async function rpc(name,body,c=config,timeout=6500){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
  let res;
  try{res=await fetch(c.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json',...(c.key.startsWith('eyJ')?{Authorization:'Bearer '+c.key}:{})},body:JSON.stringify(body),cache:'no-store',signal:controller.signal})}
  catch{const e=Error('No se pudo contactar con la sala.');e.retryable=true;throw e}
  if(!res.ok){const e=Error(res.status===404?'Actualiza Supabase con la migración V1.4.1 (compatible con V1.4.2).':res.status===401||res.status===403?'Acceso no autorizado. Comprueba los datos de sala o tu clave.':'No se confirmó la operación ('+res.status+').');e.status=res.status;e.retryable=res.status===408||res.status===429||res.status>=500;throw e}
  try{return await res.json()}catch{const e=Error('Respuesta incompleta.');e.retryable=true;throw e}
 }finally{clearTimeout(timer)}
}
function checkResponse(d,unchangedAllowed=false){
 if(d?.protocol!==PROTOCOL)throw Error('Actualiza Supabase con la migración V1.4.1 (compatible con V1.4.2).');
 if(!Number.isSafeInteger(d.version)||d.version<0||!(d.admin===null||d.admin==='Kartick'||d.admin==='Diyal')||typeof d.topic!=='string'||!/^rf141-[0-9a-f]{64}$/.test(d.topic))throw Error('Respuesta de sala inválida.');
 if(d.unchanged===true&&unchangedAllowed&&d.version===version)return;
 if(!validState(d.state)||!d.state.busy.every(x=>typeof x.attention_id==='string'&&x.attention_id))throw Error('Estado de sala inválido.');
}
function announceNext(id,force=false){
 if(!voiceEnabled||!online||!config||recognizer||document.hidden||!globalThis.speechSynthesis||!globalThis.SpeechSynthesisUtterance)return;
 if(!force&&announced===id)return;
 announced=id;cancelSpeech();if(!id)return;
 try{const u=new SpeechSynthesisUtterance('Ahora le toca a '+nameOf(id));u.lang='es-ES';u.rate=1;speechSynthesis.speak(u)}catch{}
}
function accept(data,{allowUnchanged=false,announce=true}={}){
 checkResponse(data,allowUnchanged);
 const oldNext=state.queue[0],wasOnline=online,oldAdmin=admin,oldVersion=version;
 if(data.unchanged!==true)state=compact(data.state);
 version=data.version;topic=data.topic;admin=data.admin;online=navigator.onLine!==false&&!document.hidden;lastRead=Date.now();
 if(adminKey&&!admin&&online){adminKey=null;storeAdmin(null);msg('La clave de administrador ya no es válida. Continúas en modo consulta.')}
 if(announce&&wasOnline&&online&&oldNext!==state.queue[0])announceNext(state.queue[0]);
 else if(!wasOnline)announced=state.queue[0]||null;
 if(activeTab==='history'&&historyVersion!==version)loadHistory();
 return oldVersion!==version||oldAdmin!==admin||wasOnline!==online;
}
function stopSocket(){
 const old=ws;ws=null;wsJoined=false;clearInterval(wsHeartbeat);clearTimeout(wsJoinTimer);clearTimeout(wsSignalTimer);wsHeartbeat=null;wsJoinTimer=null;wsSignalTimer=null;lastSignal=0;
 if(old){try{old.close()}catch{}}
}
function startSocket(){
 if(!config||!topic||ws||document.hidden||!navigator.onLine||typeof WebSocket==='undefined'||Date.now()<wsRetry)return;
 const owner=generation,channel='realtime:'+topic;
 try{
  const sock=new WebSocket(config.url.replace('https:','wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(config.key)+'&vsn=1.0.0');ws=sock;
  const isCurrent=()=>ws===sock&&generation===owner;
  const send=(event,payload,ref,joinRef=null,channelName=channel)=>sock.send(JSON.stringify({topic:channelName,event,payload,ref,join_ref:joinRef}));
  const failed=()=>{if(isCurrent()){stopSocket();wsRetry=Date.now()+15000;renderConnection()}};
  wsJoinTimer=setTimeout(failed,5000);
  sock.onopen=()=>{if(isCurrent())send('phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},private:false},...(config.key.startsWith('eyJ')?{access_token:config.key}:{})},'1','1')};
  sock.onmessage=e=>{
   if(!isCurrent())return;let d;try{d=JSON.parse(e.data)}catch{return}
   if(d.topic===channel&&d.event==='phx_reply'&&d.ref==='1'){
    if(d.payload?.status!=='ok'){failed();return}
    clearTimeout(wsJoinTimer);wsJoined=true;wsRetry=0;let awaiting=null;
    wsHeartbeat=setInterval(()=>{if(!isCurrent())return;if(awaiting!==null){failed();return}awaiting=String(++wsRef+1);try{send('heartbeat',{},awaiting,null,'phoenix')}catch{failed()}},20000);
    sock._heartbeatAck=ref=>{if(awaiting===ref)awaiting=null};
    renderConnection();refresh();return;
   }
   if(d.topic==='phoenix'&&d.event==='phx_reply'){sock._heartbeatAck?.(d.ref);return}
   if(d.topic===channel&&['phx_error','phx_close'].includes(d.event)){failed();return}
   if(d.topic===channel&&d.event==='broadcast'&&d.payload?.event==='changed'){
    const elapsed=Date.now()-lastSignal;
    if(elapsed>=SIGNAL_INTERVAL){clearTimeout(wsSignalTimer);wsSignalTimer=null;lastSignal=Date.now();refresh()}
    else if(wsSignalTimer===null){wsSignalTimer=setTimeout(()=>{wsSignalTimer=null;if(isCurrent()){lastSignal=Date.now();refresh()}},SIGNAL_INTERVAL-elapsed)}
   }
  };
  sock.onerror=failed;sock.onclose=failed;
 }catch{stopSocket();wsRetry=Date.now()+15000}
}
async function refresh(force=false,prefetched=null){
 if(booting||!config||document.hidden||navigator.onLine===false)return;
 if(!accessCurrent()){syncAccessFromStorage();return}
 if(pending||readTask){refreshAgain=true;return}
 const task={},owner=generation,net=netEpoch,previous=version,key=adminKey;readTask=task;lastAttempt=Date.now();
 try{
  const result=prefetched?await prefetched:null;
  if(result?.error)throw result.error;
  const data=result?result.data:await rpc('rf_read_v141',{p_token:config.token,p_version:force?null:previous,p_admin_key:key});
  if(owner!==generation||net!==netEpoch||pending||!accessCurrent()||key!==adminKey||(version!==null&&data.version<version)){refreshAgain=true;return}
  const wasOnline=online,hadKey=!!adminKey;const changed=accept(data,{allowUnchanged:true});if(!wasOnline&&online&&(!hadKey||admin))msg('');if(changed){saveSession();render()}else renderConnection();
  startSocket();
 }catch(e){if(owner===generation&&net===netEpoch&&!pending){online=false;admin=null;msg(e.message+' La cola visible no está confirmada.');render()}}
 finally{if(readTask===task)readTask=null;if(refreshAgain&&!pending){refreshAgain=false;setTimeout(()=>refresh(),120)}}
}
async function applyWithRetry(payload,c,stillCurrent=()=>true){
 try{return await rpc('rf_apply_v141',payload,c)}
 catch(e){if(!e.retryable||navigator.onLine===false||!stillCurrent())throw e;await new Promise(r=>setTimeout(r,220));if(!stillCurrent())throw e;return rpc('rf_apply_v141',payload,c)}
}
async function dispatch(a,expected=version){
 if(!accessCurrent()){syncAccessFromStorage();msg('El acceso cambió en otra pestaña.');return false}
 if(!canWrite()){msg('Solo los administradores conectados pueden modificar turnos.');return false}
 if(expected!==version){msg('La cola ha cambiado. Revisa la acción y vuelve a seleccionar.');return false}
 try{applyLocal(state,a)}catch(e){msg(e.message);return false}
 const owner=generation, net=netEpoch,key=adminKey,c=config;
 pending=true;render();msg('');
 try{
  const data=await applyWithRetry({p_token:c.token,p_version:version,p_action:{...a,request_id:uid()},p_admin_key:key},c,()=>owner===generation&&net===netEpoch&&accessCurrent()&&!document.hidden);
  if(owner!==generation||!accessCurrent()){if(owner===generation)syncAccessFromStorage();return false}
  if(net!==netEpoch||document.hidden||navigator.onLine===false){online=false;admin=null;msg('La conexión cambió. Comprueba la cola al volver.');refreshAgain=true;return false}
  accept(data);saveSession();
  if(data.conflict){msg('Otro dispositivo cambió la cola. Comprueba el nuevo orden.');return false}
  msg('');return true;
 }catch(e){if(owner===generation&&!accessCurrent()){syncAccessFromStorage();return false}if(owner===generation){online=false;admin=null;if(e.status===401||e.status===403){adminKey=null;storeAdmin(null)}msg(e.message+' Revisa la cola antes de repetir.')}return false}
 finally{if(owner===generation){pending=false;render();if(refreshAgain||!online){refreshAgain=false;refresh()}}}
}
function renderConnection(){
 $('connection').textContent=booting?'Conectando…':!config?'Sin sala':online?(admin?'● Admin · '+admin:'● Consulta'):'Sin confirmar';
 $('syncMode').textContent=online?(wsJoined?'Tiempo real':'Actualización automática'):'Desconectado';
}
function btn(action,id,text,klass='outline',extra=''){return '<button class="'+klass+'" data-action="'+action+'" data-id="'+esc(id)+'" '+(canWrite()?'':'disabled')+' '+extra+'>'+text+'</button>'}
function person(id,detail,buttons,index){
 const label=nameOf(id);return '<div class="person '+(index===0?'first':'')+'" '+(index!==undefined?'data-queue-id="'+esc(id)+'" draggable="'+canWrite()+'"':'')+'><div class="avatar">'+(index!==undefined?index+1:esc(label.slice(0,1).toUpperCase()))+'</div><div class="info"><strong>'+esc(label)+'</strong>'+(detail?'<span class="muted">'+esc(detail)+'</span>':'')+'</div><div class="actions '+(index!==undefined?'queue-actions':'')+'">'+buttons+'</div></div>';
}
function render(){
 renderConnection();const isAdmin=!!admin&&!!config,ready=canWrite(),n=state.queue[0];
 $('storeName').textContent=state.store||'Mi tienda';
 $('setupCard').classList.toggle('hidden',booting||!!config);$('turnBoard').classList.toggle('hidden',!config&&!booting);
 $('turnBoard').classList.toggle('stale',!online);
 $('nextName').textContent=n?nameOf(n):!online?'—':'Todos ocupados o fuera';
 $('nextHint').textContent=booting?'Recuperando tu sala…':!online?'Última cola guardada · esperando conexión':pending?'Confirmando cambio…':n?'Recibe al próximo cliente':state.team.length?'No hay nadie disponible':'No hay vendedores';
 document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!isAdmin));
 for(const id of ['assign','other','returning'])$(id).disabled=!ready||!state.queue.length;
 $('voiceCommand').disabled=!ready;
 $('busyCount').textContent=state.busy.length;$('queueCount').textContent=state.queue.length+' disponibles';$('awayCount').textContent=state.away.length;
 $('busyCard').classList.toggle('hidden',!state.busy.length);
 $('busyList').innerHTML=state.busy.map(x=>person(x.id,x.returning?'Cliente recurrente':'En atención',isAdmin?btn('finish',x.id,'Terminó','primary'):'')).join('');
 $('queueList').innerHTML=state.queue.map((id,i)=>person(id,i===0?'Siguiente':'',isAdmin?btn('move',id,'Mover','outline move','aria-label="Mover a '+esc(nameOf(id))+'"')+btn('away',id,'Salir','outline out','aria-label="Sacar de la cola a '+esc(nameOf(id))+'"'):'',i)).join('')||'<p class="empty">Nadie en espera.</p>';
 $('awayCard').classList.toggle('hidden',!state.away.length);
 $('awayList').innerHTML=state.away.map(id=>person(id,'Fuera',isAdmin?btn('back',id,'Volvió','primary'):'')).join('');
 $('teamCard').classList.toggle('hidden',!config);
 $('teamList').innerHTML=state.team.map(e=>person(e.id,state.busy.some(x=>x.id===e.id)?'Atendiendo':state.away.includes(e.id)?'Fuera':'Disponible',isAdmin&&!state.busy.some(x=>x.id===e.id)?btn('remove',e.id,'Retirar','danger'):'')).join('');
 $('addForm').querySelector('button').disabled=!ready;
 $('roleLabel').textContent=admin?'Admin · '+admin:adminKey?'Acceso sin confirmar':'Consulta';
 $('roleText').textContent=admin?'Puedes gestionar la cola de toda la tienda.':'Solo Kartick y Diyal pueden modificar los turnos.';
 $('adminForm').classList.toggle('hidden',!!adminKey);$('logout').classList.toggle('hidden',!adminKey);
 $('login').disabled=!config||!online||pending||booting;$('logout').disabled=booting;
 $('connect').disabled=pending||booting;$('disconnect').disabled=!config||pending||booting;$('share').disabled=!config||!online||pending;
 $('modeNote').textContent=config?'La sala está guardada en este navegador. El enlace de consulta nunca incluye la clave de administrador.':'Conecta tu sala una vez. No uses la clave secret ni service_role.';
 $('persistence').textContent=persistenceWarning;
 $('audio').setAttribute('aria-pressed',String(voiceEnabled));$('audio').setAttribute('aria-label',voiceEnabled?'Desactivar avisos de voz':'Activar avisos de voz');
 if(dialogVersion!==null&&(dialogVersion!==version||dialogGeneration!==generation||!canWrite())){close();msg('La cola ha cambiado o no está confirmada. Vuelve a seleccionar.')}
}
function renderHistory(){
 $('logList').innerHTML=historyRows.length?historyRows.map(l=>'<div class="log"><div><strong>'+esc(l.name)+'</strong><div class="muted">'+esc(l.action)+'</div>'+(l.actor?'<div class="actor">Por '+esc(l.actor)+'</div>':'')+'</div><time>'+esc(new Date(l.time).toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit'}))+'<br>'+esc(new Date(l.time).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}))+'</time></div>').join(''):'<p class="empty">'+esc(historyError||(historyTask?'Cargando movimientos…':'Sin movimientos.'))+'</p>';
 if(historyError&&historyRows.length)$('logList').insertAdjacentHTML('afterbegin','<p class="note">'+esc(historyError)+'</p>');
}
async function loadHistory(force=false){
 if(!config){historyError='Conecta la sala para consultar los movimientos.';renderHistory();return}
 if(historyTask||(!force&&historyVersion===version&&version!==null))return;
 const task={},owner=generation,c=config;historyTask=task;historyError='';renderHistory();
 try{const data=await rpc('rf_history_v141',{p_token:c.token},c);
  if(owner!==generation)return;
  if(data?.protocol!==PROTOCOL||!Number.isSafeInteger(data.version)||!Array.isArray(data.log)||!data.log.every(x=>x&&typeof x.name==='string'&&typeof x.action==='string'&&Number.isFinite(Date.parse(x.time))))throw Error('Historial no disponible.');
  if(historyVersion===null||data.version>=historyVersion){historyVersion=data.version;historyRows=data.log}
 }catch(e){if(owner===generation)historyError='No se ha podido actualizar el historial.'}
 finally{if(historyTask===task){historyTask=null;renderHistory();if(!historyError&&owner===generation&&activeTab==='history'&&version!==null&&historyVersion<version)setTimeout(()=>loadHistory(),100)}}
}
function tab(name){
 activeTab=name;document.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.tab===name)));document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===name));
 if(name==='history')loadHistory();
}
function fill(c){$('endpoint').value=c?.url||'';$('publicKey').value=c?.key||'';$('roomToken').value=c?.token||''}
function clearHistory(){historyRows=[];historyVersion=null;historyError='';historyTask=null;renderHistory()}
function clearHash(){try{history.replaceState(null,'',location.pathname+location.search)}catch{}}
function sameRoom(a,b){return !!a&&!!b&&a.url===b.url&&a.token===b.token&&a.key===b.key}
async function connectRoom(candidate,fromLink=false){
 if(pending)return false;
 let c;try{c=validate(candidate)}catch(e){msg(e.message);tab('settings');return false}
 const key=sameRoom(c,config)?adminKey:null;
 // New connection is committed only after a successful read.
 pending=true;generation++;const owner=generation,net=netEpoch;stopSocket();cancelSpeech();readTask=null;refreshAgain=false;close();render();
 try{
  const d=await rpc('rf_read_v141',{p_token:c.token,p_version:null,p_admin_key:key},c);
  if(owner!==generation||net!==netEpoch||document.hidden)return false;
  checkResponse(d);const changedRoom=!sameRoom(c,config)||!roomId;
  if(changedRoom){clearHistory();announced=null;cancelSpeech()}
  config=c;adminKey=key;version=null;online=false;accept(d,{announce:false});fill(c);$('connectionDetails').open=false;
  const persisted=changedRoom?persistRoom():Promise.resolve(true);
  if(changedRoom)storeAdmin(adminKey);saveSession();if(fromLink)persisted.then(ok=>{if(ok&&owner===generation)clearHash()});
  tab('queue');msg('');wsRetry=0;return true;
 }catch(e){if(owner===generation){msg(e.message);tab('settings');$('connectionDetails').open=true}return false}
 finally{if(owner===generation){pending=false;render();if(config&&online)startSocket();else if(config)refresh()}}
}
async function login(key){
 if(!config||!online||pending||booting)return;
 key=key.trim().toLowerCase();if(!validKey(key)){msg('La clave privada debe tener 64 caracteres hexadecimales.');return}
 pending=true;generation++;const owner=generation,net=netEpoch;readTask=null;stopSocket();render();
 try{
  const data=await rpc('rf_read_v141',{p_token:config.token,p_version:null,p_admin_key:key});
  if(owner!==generation||net!==netEpoch||document.hidden||!accessCurrent())return;checkResponse(data);
  if(!data.admin){msg('Clave de administrador incorrecta.');return}
  adminKey=key;accept(data,{announce:false});$('adminKey').value='';const persisted=storeAdmin(key);saveSession();msg('Administración activa: '+admin+(persisted?'':' · solo esta pestaña'));tab('queue');
 }catch(e){msg(e.message)}
 finally{if(owner===generation){pending=false;render();wsRetry=0;startSocket();refresh()}}
}
async function logout(){
 const inFlight=pending;
 // Local logout must never depend on a server response. Invalidate all work
 // already in flight; a submitted write may still commit, but cannot restore admin.
 generation++;netEpoch++;pending=false;readTask=null;refreshAgain=false;
 stopSocket();cancelSpeech();adminKey=null;admin=null;close();$('adminKey').value='';
 const cleared=storeAdmin(null);render();
 msg(cleared?(inFlight?'Modo consulta. Había una operación pendiente: comprueba los movimientos al recuperar la conexión.':'Ahora estás en modo consulta.'):'Consulta en esta pestaña. No se pudo borrar la clave guardada: revócala antes de entregar el móvil.');
 refresh();

}
function showDialog(title,text,html){
 if(!canWrite())return false;
 close();lastFocus=document.activeElement;dialogVersion=version;dialogGeneration=generation;
 $('dialogTitle').textContent=title;$('dialogText').textContent=text;$('dialogOptions').innerHTML=html;$('overlay').classList.remove('hidden');$('cancel').focus();return true;
}
function stopRecording(){if(recognizer){const r=recognizer;recognizer=null;try{r.abort()}catch{}}}
function close(){stopRecording();dialogVersion=null;dialogGeneration=null;$('overlay').classList.add('hidden');lastFocus?.focus();lastFocus=null}
function choose(kind){
 const isReturning=kind==='returning';
 const rows=state.queue.map(id=>'<button class="outline" data-choice-id="'+esc(id)+'"><strong>'+esc(nameOf(id))+'</strong><span>Atender</span></button>').join('');
 if(!showDialog(isReturning?'Cliente recurrente':'Asignar cliente', 'Elige a quien atiende. Volverá al final al terminar.', '<div class="choice-list">'+rows+'</div>'))return;
 $('dialogOptions').querySelectorAll('[data-choice-id]').forEach(el=>el.onclick=()=>{const v=dialogVersion,id=el.dataset.choiceId;close();dispatch({type:kind,id},v)});
}
function chooseMove(id){
 const pos=state.queue.indexOf(id);
 if(pos<0)return;
 const rows=state.queue.map((_,i)=>'<button class="outline '+(i===pos?'current':'')+'" data-position="'+i+'" '+(i===pos?'disabled':'')+'><strong>'+(i+1)+' · '+(i===0?'Siguiente':'Posición '+(i+1))+'</strong><span>'+esc(i===pos?'Actual':nameOf(state.queue[i]))+'</span></button>').join('');
 if(!showDialog('Mover a '+nameOf(id),'Selecciona su nueva posición. Los demás mantienen su orden relativo.', '<div class="choice-list">'+rows+'</div>'))return;
 $('dialogOptions').querySelectorAll('[data-position]').forEach(el=>el.onclick=()=>{const v=dialogVersion,position=Number(el.dataset.position);close();dispatch({type:'move',id,position},v)});
}
function openVoice(){
 if(!showDialog('Instrucción por voz','Di una sola acción y confirma el resultado.', '<label for="commandText">Instrucción</label><textarea id="commandText" rows="2" placeholder="Ej. Nishu ha terminado"></textarea><div class="voice-controls"><button id="record" class="outline">🎙 Grabar</button><button id="parseCommand" class="outline">Revisar</button></div><p class="voice-note">El reconocimiento depende del navegador y puede procesar la voz en su servicio en línea. No digas datos de clientes. También puedes escribir o usar el dictado del teclado.</p><div id="voicePreview" class="voice-preview" role="status"></div><button id="voiceConfirm" class="primary full" disabled>Confirmar cambio</button>'))return;
 let action=null,finalTranscript=false,recognitionError=false;
 const input=$('commandText'),preview=$('voicePreview'),button=$('voiceConfirm'),record=$('record'),Speech=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
 const check=()=>{action=null;button.disabled=true;if(recognizer){preview.textContent='Termina el audio antes de revisar.';return}try{action=parseVoice(input.value,state);preview.textContent=describe(action,state);button.disabled=false}catch(e){preview.textContent=e.message}};
 input.oninput=()=>{action=null;button.disabled=true;preview.textContent=''};
 $('parseCommand').onclick=check;
 button.onclick=()=>{if(!action)return;const v=dialogVersion,a=action;close();dispatch(a,v)};
 if(!Speech){record.disabled=true;record.textContent='Micrófono no disponible';return}
 record.onclick=()=>{
  if(recognizer){try{recognizer.stop();record.textContent='Procesando…';record.disabled=true}catch{stopRecording();record.textContent='🎙 Grabar';record.disabled=false}return}
  try{
   globalThis.speechSynthesis?.cancel();const r=new Speech();recognizer=r;r.lang='es-ES';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
   input.value='';action=null;finalTranscript=false;recognitionError=false;button.disabled=true;preview.textContent='Escuchando…';record.textContent='■ Terminar audio';record.classList.add('recording');
   r.onresult=ev=>{if(recognizer!==r)return;action=null;button.disabled=true;const results=Array.from(ev.results);input.value=results.map(x=>x[0].transcript).join(' ');finalTranscript=results.length>0&&results.every(x=>x.isFinal)};
   r.onerror=()=>{if(recognizer===r){recognitionError=true;action=null;button.disabled=true;preview.textContent='No se pudo reconocer el audio. Comprueba el permiso del micrófono o usa el teclado.'}};
   r.onend=()=>{if(recognizer===r){recognizer=null;record.textContent='🎙 Grabar';record.classList.remove('recording');record.disabled=false;if(finalTranscript&&!recognitionError&&input.value.trim())check();else if(input.value.trim()){action=null;button.disabled=true;preview.textContent='Transcripción incompleta. Corrige el texto y pulsa Revisar.'}}};
   r.start();
  }catch{stopRecording();record.textContent='🎙 Grabar';record.classList.remove('recording');record.disabled=false;preview.textContent='No se pudo iniciar el micrófono. Usa el dictado del teclado.'}
 };
 // El botón principal solicita grabar explícitamente. Requiere permiso del navegador.
 record.onclick();
}
$('cancel').onclick=close;
document.addEventListener('keydown',e=>{if($('overlay').classList.contains('hidden'))return;if(e.key==='Escape'){close();return}if(e.key==='Tab'){const els=[...$('overlay').querySelectorAll('button,textarea,input')].filter(el=>!el.disabled);if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0]?.focus()}}});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b||!canWrite())return;
 const id=b.dataset.id,type=b.dataset.action,attention=state.busy.find(x=>x.id===id);
 if(type==='move')chooseMove(id);
 else if(type==='finish'&&attention)dispatch({type,id,at:attention.at,attention_id:attention.attention_id});
 else if(type==='remove'){
  if(showDialog('Retirar a '+nameOf(id),'Se elimina del equipo, no del historial.','<button id="removeConfirm" class="danger full">Retirar del equipo</button>'))$('removeConfirm').onclick=()=>{const v=dialogVersion;close();dispatch({type,id},v)};
 }else if(type==='away'||type==='back')dispatch({type,id});
});
$('queueList').addEventListener('dragstart',e=>{const row=e.target.closest('[data-queue-id]');if(!canWrite()||!row||e.target.closest('button')){e.preventDefault();return}drag={id:row.dataset.queueId,version,generation};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',drag.id)});
$('queueList').addEventListener('dragover',e=>{if(drag&&canWrite()&&e.target.closest('[data-queue-id]'))e.preventDefault()});
$('queueList').addEventListener('drop',e=>{const row=e.target.closest('[data-queue-id]');if(!drag||!row)return;e.preventDefault();const d=drag;drag=null;if(d.generation===generation&&d.version===version){const position=state.queue.indexOf(row.dataset.queueId);if(position>=0&&state.queue[position]!==d.id)dispatch({type:'move',id:d.id,position},d.version)}});
document.addEventListener('dragend',()=>{drag=null});
$('assign').onclick=()=>dispatch({type:'assign',id:state.queue[0]});
$('other').onclick=()=>choose('assign_manual');$('returning').onclick=()=>choose('returning');$('voiceCommand').onclick=openVoice;
$('goConnect').onclick=()=>{tab('settings');$('connectionDetails').open=true};
$('reloadHistory').onclick=()=>loadHistory(true);
document.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>tab(el.dataset.tab));
$('addForm').onsubmit=async e=>{e.preventDefault();const name=$('newName').value.trim();if(name&&await dispatch({type:'add',id:uid(),name}))$('newName').value=''};
$('adminForm').onsubmit=e=>{e.preventDefault();login($('adminKey').value)};
$('logout').onclick=logout;
$('connect').onclick=()=>connectRoom({url:$('endpoint').value.trim().replace(/\/$/,''),key:$('publicKey').value.trim(),token:$('roomToken').value.trim()},new URLSearchParams(location.hash.slice(1)).has('token'));
$('disconnect').onclick=()=>{
 if(!config||pending||!confirm('¿Desconectar este móvil? La cola se conserva en Supabase.'))return;
 generation++;netEpoch++;readTask=null;stopSocket();cancelSpeech();close();config=null;state=blank();adminKey=null;admin=null;version=null;online=false;topic=null;announced=null;fill(null);clearHash();clearHistory();persistRoom();const cleared=storeAdmin(null);render();tab('queue');msg(cleared?'Móvil desconectado.':'Móvil desconectado en esta pestaña; revoca la clave guardada antes de entregar el móvil.');
};
$('share').onclick=async()=>{if(!config)return;try{const url=new URL(location.href);url.hash=new URLSearchParams({url:config.url,key:config.key,token:config.token}).toString();await navigator.clipboard.writeText(url.href);msg('Enlace de consulta copiado. Compártelo solo con el equipo.')}catch{msg('No se pudo copiar. Comprueba los permisos del portapapeles.')}};
$('audio').onclick=()=>{
 if(!globalThis.speechSynthesis||!globalThis.SpeechSynthesisUtterance){msg('Este navegador no admite avisos de voz.');return}
 voiceEnabled=!voiceEnabled;try{localStorage.setItem(AUDIO,JSON.stringify(voiceEnabled))}catch{}
 if(voiceEnabled){if(state.queue[0]&&online)announceNext(state.queue[0],true);else{try{const u=new SpeechSynthesisUtterance('Avisos de voz activados');u.lang='es-ES';speechSynthesis.speak(u)}catch{}}}
 else speechSynthesis.cancel();render();
};
window.addEventListener('offline',()=>{netEpoch++;online=false;admin=null;stopSocket();cancelSpeech();close();msg('Sin conexión. No se pueden modificar turnos.');render()});
function wake(){if(document.hidden)return;wsRetry=0;refresh()}
window.addEventListener('online',wake);window.addEventListener('focus',wake);
window.addEventListener('pageshow',e=>{if(e.persisted){netEpoch++;online=false;admin=null;stopSocket();cancelSpeech();close();render();wake()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){netEpoch++;stopSocket();cancelSpeech();close();online=false;admin=null;render()}else{online=false;admin=null;render();wake()}});
function syncAccessFromStorage(){
 const r=localRoom(),same=r&&r.roomId===roomId&&sameRoom(r.config,config);
 if(same&&r.adminKey===adminKey)return;
 generation++;netEpoch++;pending=false;readTask=null;stopSocket();cancelSpeech();close();
 config=null;adminKey=null;admin=null;online=false;state=blank();version=null;topic=null;roomId=null;roomLocal=false;authLocal=false;clearHistory();
 if(r?.config){try{loadCached(r)}catch{fill(null)}}else{roomId=r?.roomId||null;roomLocal=!!r;fill(null)}
 render();refresh();
}
window.addEventListener('storage',e=>{
 if(e.key===null||e.key===SESSION||e.key===AUTH){
  // Read actual current values, not the queued event payload.
  // Removing the access record in another tab also writes a tombstone to the backup.
  if((e.key===null||e.key===SESSION)&&!saved(SESSION)&&roomLocal){
   config=null;adminKey=null;admin=null;persistRoom();storeAdmin(null);
  }
  syncAccessFromStorage();
 }
});
setInterval(()=>{if(!config||document.hidden||booting)return;const delay=wsJoined?POLL_REALTIME:POLL_FALLBACK;if(!readTask&&!pending&&Date.now()-Math.max(lastRead,lastAttempt)>=(online?delay:POLL_OFFLINE))refresh();if(!ws&&online)startSocket()},500);
async function start(){
 render();
 const hash=new URLSearchParams(location.hash.slice(1)),startGeneration=generation;
 let early=null;
 try{
  const fast=localRoom();
  if(fast?.config){
   loadCached(fast);render();
   // Only prefetch a read: never grant admin or mark online before reconciling
   // the saved room and credentials. Do not query the old room for a new invite.
   if(!hash.has('token')&&!document.hidden&&navigator.onLine!==false){
    const c=config,key=adminKey,id=roomId;
    early={c,key,id,owner:generation,net:netEpoch,result:rpc('rf_read_v141',{p_token:c.token,p_version:null,p_admin_key:key},c).then(data=>({data}),error=>({error}))};
   }
  }
  const record=await restoreSession(()=>generation===startGeneration);
  // A logout/room change in another tab during startup wins over the earlier record.
  if(generation===startGeneration){
   if(!record?.config){config=null;state=blank();adminKey=null;admin=null;online=false;version=null;roomId=record?.roomId||null;roomLocal=record?.local===true;authLocal=false;fill(null);render()}
   if(record?.config){loadCached(record);render();if(!record.roomId){persistRoom();saveSession();deleteLocal(LEGACY_SESSION);enqueueDB(LEGACY_SESSION,null)}}
   if(hash.has('token')){
    const c=validate({url:hash.get('url')||'',key:hash.get('key')||'',token:hash.get('token')||''});
    booting=false;await connectRoom(c,true);return;
   }
  }
 }catch(e){msg(e.message);tab('settings');$('connectionDetails').open=true}
 finally{booting=false;render()}
 if(config){
  const reuse=early&&early.owner===generation&&early.net===netEpoch&&early.id===roomId&&early.key===adminKey&&sameRoom(early.c,config);
  refresh(true,reuse?early.result:null);
 }
}
start();

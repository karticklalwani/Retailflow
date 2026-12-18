
'use strict';
const PROTOCOL=132;
const $=id=>document.getElementById(id), KEY='retail-flow-local-v2', CONF='retail-flow-connection-v1', SESSION='retail-flow-session-v3';
const blank=()=>({team:[{"id":"vendedor-1","name":"Vendedor 1","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-2","name":"Vendedor 2","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-3","name":"Vendedor 3","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-4","name":"Vendedor 4","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-5","name":"Vendedor 5","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-6","name":"Vendedor 6","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-7","name":"Vendedor 7","served":0,"sales":0,"noSale":0,"browsing":0}],queue:["vendedor-1","vendedor-2","vendedor-3","vendedor-4","vendedor-5","vendedor-6","vendedor-7"],busy:[],away:[],log:[],day:new Date().toISOString(),store:'Mi tienda'});
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function saved(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}}
let local=saved(KEY,blank());if(!validState(local))local=blank();
let state=local, config=null, version=null, online=false, pending=false, booting=true, refreshing=false, epoch=0, dialogAction=null, lastFocus=null, persistenceWarning='', dbPromise=null, saveChain=Promise.resolve(), networkEpoch=0;
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function validState(s){
 if(!s||!['team','queue','busy','away','log'].every(k=>Array.isArray(s[k]))||!Number.isFinite(Date.parse(s.day)))return false;
 const team=s.team;
 if(!team.every(e=>e&&typeof e.id==='string'&&typeof e.name==='string'&&['served','sales','noSale','browsing'].every(k=>Number.isSafeInteger(e[k])&&e[k]>=0)))return false;
 if(!s.busy.every(e=>e&&typeof e.id==='string'&&typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))))return false;
 const ids=team.map(e=>e.id), memberIds=[...s.queue,...s.away,...s.busy.map(e=>e.id)];
 return new Set(ids).size===ids.length&&memberIds.length===ids.length&&new Set(memberIds).size===ids.length&&memberIds.every(id=>ids.includes(id))&&s.log.every(l=>l&&typeof l.name==='string'&&typeof l.action==='string'&&typeof l.time==='string');
}
function matchesAttention(b,a){return b.id===a.id&&b.at===a.at&&(!a.attention_id||b.attention_id===a.attention_id)}
function employee(s,id){return s.team.find(x=>x.id===id)}
function label(id){return employee(state,id)?.name||'Vendedor'}
function log(s,id,action){s.log.unshift({id:uid(),name:employee(s,id)?.name||'Equipo',action,time:new Date().toISOString()});s.log=s.log.slice(0,1000)}
function reduce(old,a){let s=JSON.parse(JSON.stringify(old)), e=employee(s,a.id);const remove=(arr,id)=>arr.filter(x=>x!==id);let rotation=s.queue.slice();switch(a.type){
case 'add':{let name=a.name.trim();if(!name||name.length>40)throw Error('Introduce un nombre válido.');if(s.team.length>=100)throw Error('Límite de 100 vendedores.');if(s.team.some(x=>x.id===a.id||x.name.toLowerCase()===name.toLowerCase()))throw Error('Ya hay un vendedor con ese nombre.');s.team.push({id:a.id,name,served:0,sales:0,noSale:0,browsing:0});rotation.push(a.id);log(s,a.id,'Se incorpora al equipo');break}
case 'assign':
case 'assign_manual':
case 'returning':{
 if(!e||!s.queue.includes(a.id)||(a.type==='assign'&&s.queue[0]!==a.id))throw Error('El siguiente vendedor ha cambiado o no está disponible.');
 const returning=a.type==='returning';
 rotation=remove(rotation,a.id);
 s.busy.push({id:a.id,at:new Date().toISOString(),returning,attention_id:uid()});e.served++;
 if(returning)e.returning=(e.returning||0)+1;
 log(s,a.id,returning?'Comienza atención · Cliente recurrente':a.type==='assign_manual'?'Atención manual · Consume turno':'Comienza atención');break}
case 'prioritize':if(!s.queue.includes(a.id))throw Error('El vendedor no está disponible.');rotation=[a.id,...remove(rotation,a.id)];log(s,a.id,'Se coloca como siguiente');break;
case 'skip':if(s.queue.length<2||s.queue[0]!==a.id)throw Error('El turno ha cambiado.');rotation=[...remove(rotation,a.id),a.id];log(s,a.id,'Cede turno');break;
case 'away':if(!['Descanso','Reposición','Caja','Otro','Fuera de jornada'].includes(a.reason))throw Error('Motivo inválido.');if(!s.queue.includes(a.id))throw Error('El vendedor ya no está disponible.');rotation=remove(rotation,a.id);s.away.push(a.id);log(s,a.id,'No disponible · '+a.reason);break;
case 'back':if(!s.away.includes(a.id))throw Error('El vendedor ya está disponible.');s.away=remove(s.away,a.id);rotation.push(a.id);log(s,a.id,'Vuelve a la cola');break;
case 'finish':if(!s.busy.some(x=>matchesAttention(x,a)))throw Error('La atención ya cambió.');s.busy=s.busy.filter(x=>x.id!==a.id);rotation.push(a.id);if(a.result==='sale')e.sales++;else if(a.result==='noSale')e.noSale++;else if(a.result==='browsing')e.browsing++;else throw Error('Resultado inválido.');log(s,a.id,({sale:'Finaliza · Venta',noSale:'Finaliza · Sin venta',browsing:'Finaliza · Solo mirando'})[a.result]);break;
case 'remove':if(!e||s.busy.some(x=>x.id===a.id))throw Error('Finaliza primero la atención.');log(s,a.id,'Sale del equipo');s.team=s.team.filter(x=>x.id!==a.id);rotation=remove(rotation,a.id);s.away=remove(s.away,a.id);break;
case 'reset':if(s.busy.length)throw Error('Hay atenciones activas.');s.team.forEach(x=>{x.served=x.sales=x.noSale=x.browsing=x.returning=0});s.busy=[];s.log=[];s.day=new Date().toISOString();log(s,null,'Nueva jornada');break;
default:throw Error('Acción desconocida.')}s.rotation=rotation;s.queue=rotation.filter(id=>!s.busy.some(b=>b.id===id));return s}
function msg(t){$('notice').textContent=t||''}
function openDB(){
 if(!dbPromise)dbPromise=new Promise(resolve=>{
  try{const req=indexedDB.open('retail-flow-persistence',1);
   const timer=setTimeout(()=>resolve(null),1800);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('settings'))req.result.createObjectStore('settings')};
   req.onsuccess=()=>{clearTimeout(timer);resolve(req.result)};
   req.onerror=req.onblocked=()=>{clearTimeout(timer);resolve(null)};
  }catch{resolve(null)}
 });
 return dbPromise;
}
async function dbGet(key){const db=await openDB();if(!db)return null;return new Promise(resolve=>{try{const timer=setTimeout(()=>resolve(null),1800);const req=db.transaction('settings','readonly').objectStore('settings').get(key);req.onsuccess=()=>{clearTimeout(timer);resolve(req.result??null)};req.onerror=()=>{clearTimeout(timer);resolve(null)}}catch{resolve(null)}})}
async function dbSet(key,value){const db=await openDB();if(!db)return false;return new Promise(resolve=>{try{const tx=db.transaction('settings','readwrite');tx.objectStore('settings').put(value,key);const timer=setTimeout(()=>{try{tx.abort()}catch{}resolve(false)},1800);tx.oncomplete=()=>{clearTimeout(timer);resolve(true)};tx.onerror=tx.onabort=()=>{clearTimeout(timer);resolve(false)}}catch{resolve(false)}})}
function recordSession(){return {config,version,state:config?state:null,savedAt:Date.now()}}
function saveSession(){
 const record=recordSession();let ls=false;
 try{localStorage.setItem(SESSION,JSON.stringify(record));ls=true}catch{}
 const write=saveChain.then(()=>dbSet(SESSION,record));saveChain=write.catch(()=>false);
 return write.then(idb=>{if(!ls&&!idb)persistenceWarning='Este navegador no permite conservar la conexión. Guarda el enlace privado y ábrelo en Safari normal.';else persistenceWarning='';return ls||idb})
}
async function restoreSession(){
 const a=saved(SESSION,null),b=await dbGet(SESSION);
 return a&&(!b||a.savedAt>=b.savedAt)?a:b||a||{config:saved(CONF,null),state:null,version:null};
}
function loadShared(c,cache=null,v=null){config=c;state=validState(cache)?cache:{...blank(),team:[],queue:[],busy:[],away:[],log:[]};version=null;online=false;fill(c)}

function actionButton(action,id,text,klass='outline'){return `<button class="${klass}" data-action="${action}" data-id="${esc(id)}" ${booting||pending|| (config&&!online)?'disabled':''}>${text}</button>`}
function person(id,detail,buttons,index){return `<div class="person ${index===0?'first':''}"><div class="avatar">${index!==undefined?index+1:esc(label(id).slice(0,1).toUpperCase())}</div><div class="info"><strong>${esc(label(id))}</strong><span class="muted">${esc(detail)}</span></div><div class="actions">${buttons}</div></div>`}
function render(){const ready=!booting&&!pending&&(!config||online);$('connection').textContent=booting?'Cargando…':config?(online?'● Compartido':'Reconectando…'):'Demo local';$('storeName').textContent='Turnos de atención · '+(state.store||'Mi tienda');const n=state.queue[0];$('nextName').textContent=n?label(n):config&&!online?'Cola sin confirmar':'Sin vendedores disponibles';$('nextHint').textContent=config&&!online?'Cola sin confirmar. Saluda al cliente y coordina verbalmente hasta recuperar conexión.':n?'Es su turno de recibir al próximo cliente.':state.team.length?'Saluda al cliente y gestiona su espera.':'Añade vendedores en la pestaña Equipo.';$('assign').disabled=!n||!ready;$('skip').disabled=state.queue.length<2||!ready;$('other').disabled=!ready||!state.queue.length;$('returning').disabled=!ready||!state.queue.length;$('order').disabled=!ready||state.queue.length<2;$('queueCount').textContent=state.queue.length+' disponibles';$('busyCount').textContent=state.busy.length+' en curso';const served=state.team.reduce((t,e)=>t+e.served,0);$('stats').innerHTML=[[state.queue.length,'Disponibles'],[state.busy.length,'Atendiendo'],[served,'Asignaciones']].map(([n,t])=>`<div class="stat"><b>${n}</b><span>${t}</span></div>`).join('');$('queueList').innerHTML=state.queue.map((id,i)=>person(id,`${employee(state,id).served} atenciones`,actionButton('away',id,'Pausa'),i)).join('')||'<p class="empty">No hay vendedores en espera.</p>';$('busyList').innerHTML=state.busy.map(x=>person(x.id,(x.returning?'Cliente recurrente · Desde ':'Desde ')+new Date(x.at).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}),actionButton('finish',x.id,'Finalizar','primary'))).join('')||'<p class="empty">No hay atenciones activas.</p>';$('awayList').innerHTML=state.away.map(id=>person(id,state.log.find(l=>l.name===label(id)&&l.action.startsWith('No disponible · '))?.action||'Fuera de la rotación',actionButton('back',id,'Disponible'))).join('')||'<p class="empty">Todo el equipo está disponible o atendiendo.</p>';$('teamList').innerHTML=state.team.map(e=>person(e.id,state.busy.some(x=>x.id===e.id)?'Atendiendo':state.away.includes(e.id)?'No disponible':'Disponible',state.busy.some(x=>x.id===e.id)?'':actionButton('remove',e.id,'Retirar','danger'))).join('')||'<p class="empty">Todavía no hay vendedores.</p>';$('addForm').querySelector('button').disabled=!ready;$('newShift').disabled=!ready||!!state.busy.length;$('shiftDate').textContent=new Date(state.day).toLocaleDateString('es-ES');$('summary').innerHTML=state.team.map(e=>{let done=e.sales+e.noSale+e.browsing;return person(e.id,`${e.served} atenciones · ${e.sales} ventas · ${e.noSale} sin venta · ${e.browsing} mirando`,`<span class="pill">${done?Math.round(e.sales/done*100)+'%':'—'}</span>`)}).join('')||'<p class="empty">Sin actividad todavía.</p>';$('logList').innerHTML=state.log.map(l=>`<div class="log"><div><strong>${esc(l.name)}</strong><div class="muted">${esc(l.action)}</div></div><time>${esc(new Date(l.time).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}))}</time></div>`).join('')||'<p class="empty">Sin movimientos.</p>';$('connect').disabled=booting||pending;$('disconnect').disabled=booting||pending;$('share').disabled=pending||!config||!online||location.protocol==='file:';$('modeNote').textContent=config?'Sala compartida: todos los dispositivos conectados consultan la misma cola. Las operaciones se bloquean si no hay conexión.':'Demo local: los datos de prueba no son los de la tienda. Conecta tu sala para utilizar Retail Flow con el equipo.';$('persistence').textContent=persistenceWarning;$('demoWarning').classList.toggle('hidden',booting||!!config);}
async function rpc(name,body,c=config){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
 try{
  let r;
  try{r=await fetch(c.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json',...(c.key.startsWith('eyJ')?{Authorization:'Bearer '+c.key}:{})},body:JSON.stringify(body),signal:controller.signal,cache:'no-store'})}
  catch{const e=Error('No se pudo contactar con la sala.');e.retryable=true;throw e}
  if(!r.ok){const e=Error('No se pudo confirmar la operación ('+r.status+').');e.retryable=r.status===408||r.status===429||r.status>=500;throw e}
  try{return await r.json()}catch{const e=Error('Respuesta incompleta del servidor.');e.retryable=true;throw e}
 }finally{clearTimeout(timeout)}
}
function accept(data){
 if(data?.protocol!==PROTOCOL){const e=Error('Actualiza Supabase con la migración V1.3.2 antes de gestionar turnos.');e.protocol=true;throw e}
 if(!Number.isSafeInteger(data.version)||data.version<0||!validState(data.state))throw Error('Datos de sala inválidos. Revisa Supabase; no se harán cambios.');
 state=data.state;version=data.version;online=globalThis.navigator?.onLine!==false;
}
function persistSoon(){saveSession().then(()=>{$('persistence').textContent=persistenceWarning})}
async function refresh(){
 if(booting||!config||pending||refreshing)return;
 const current=epoch,net=networkEpoch;refreshing=true;
 try{
  const data=await rpc('rf_read',{p_token:config.token});
  if(current!==epoch||net!==networkEpoch||pending||(version!==null&&data.version<version))return;
  const was=online,changed=data.version!==version;accept(data);
  if(!was&&online)msg('Conexión restablecida.');
  if(changed||!was){persistSoon();render()}
 }catch(e){if(current===epoch&&net===networkEpoch&&!pending){online=false;msg(e.protocol?e.message:'Sin conexión o respuesta no válida. No se pueden modificar turnos hasta recuperarla.');render()}}
 finally{refreshing=false}
}
async function applyWithRetry(payload){
 try{return await rpc('rf_apply',payload)}
 catch(e){
  if(!e.retryable||globalThis.navigator?.onLine===false)throw e;
  // El mismo identificador evita duplicar una atención si se perdió solo la respuesta.
  await new Promise(resolve=>setTimeout(resolve,300));
  return await rpc('rf_apply',payload)
 }
}
async function dispatch(a){
 if(booting||pending)return false;
 if(config&&!online){msg('No hay conexión. Inténtalo cuando vuelva.');return false}
 let next;
 try{next=reduce(state,a)}catch(e){msg(e.message);return false}
 try{
  if(!config){try{localStorage.setItem(KEY,JSON.stringify(next));msg('')}catch{msg('El navegador no conserva la demo al cerrar.')}local=state=next;render();return true}
  pending=true;render();
  const payload={p_token:config.token,p_version:version,p_action:{...a,request_id:uid()}};
  const data=await applyWithRetry(payload);accept(data);persistSoon();
  if(data.conflict){msg('Otro dispositivo cambió la cola. Revisa el turno actualizado y vuelve a pulsar si procede.');return false}
  msg(online?(data.duplicate?'El cambio ya estaba confirmado.':''):'Cambio confirmado. Esperando conexión para continuar.');
  return true;
 }catch(e){msg(e.protocol?e.message:'No se ha podido confirmar el cambio. Comprueba el estado antes de repetirlo.');if(config)online=false;return false}
 finally{pending=false;render();if(config&&!online)refresh()}
}
function modal(title,text,options,callback,button='Confirmar',stillValid=null){lastFocus=document.activeElement;$('dialogTitle').textContent=title;$('dialogText').textContent=text;$('dialogOptions').innerHTML=options||'';$('confirm').textContent=button;const openedVersion=version, openedEpoch=epoch, openedState=state;dialogAction=value=>{if(epoch!==openedEpoch||(stillValid?!stillValid():(config?version!==openedVersion:state!==openedState))){msg('La cola ha cambiado. Revisa el estado y vuelve a abrir la acción.');return}callback(value)};const choice=$('choice');$('confirm').disabled=!!choice&&!choice.value;if(choice)choice.onchange=()=>{$('confirm').disabled=!choice.value};$('overlay').classList.remove('hidden');$('cancel').focus()}
function close(){dialogAction=null;$('overlay').classList.add('hidden');lastFocus?.focus()}
$('cancel').onclick=close;$('confirm').onclick=()=>{let fn=dialogAction, value=$('choice')?.value;close();if(fn)fn(value)};document.addEventListener('keydown',e=>{if($('overlay').classList.contains('hidden'))return;if(e.key==='Escape'){close();return}if(e.key==='Tab'){const els=[...$('overlay').querySelectorAll('button,select,input')].filter(el=>!el.disabled);if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0].focus()}}});
function chooseSeller(kind){
 const descriptions={assign_manual:['Asignar otro vendedor','El vendedor elegido atiende al cliente nuevo y, al terminar, pasa al final. Los demás conservan su orden.'],returning:['Cliente recurrente','Elige a quien atendió antes al cliente. Cuenta como una atención normal; al terminar se incorpora al final de la cola.'],prioritize:['Cambiar siguiente','Elige quién debe ser el siguiente de la cola. Los demás conservan su orden relativo.']};
 const [title,detail]=descriptions[kind];let choices=state.queue.map(id=>`<option value="${esc(id)}">${esc(label(id))}</option>`).join('');
 modal(title,detail,`<label for="choice">Vendedor</label><select id="choice">${choices}</select>`,id=>dispatch({type:kind,id}),kind==='prioritize'?'Cambiar orden':'Asignar');
}
$('other').onclick=()=>chooseSeller('assign_manual');$('returning').onclick=()=>chooseSeller('returning');$('order').onclick=()=>chooseSeller('prioritize');
$('assign').onclick=()=>dispatch({type:'assign',id:state.queue[0]});$('skip').onclick=()=>{let id=state.queue[0];modal('Ceder turno',`${label(id)} pasa al final de la cola.`,null,()=>dispatch({type:'skip',id}),'Ceder turno')};
$('addForm').onsubmit=async e=>{e.preventDefault();let name=$('newName').value.trim();if(name&&await dispatch({type:'add',id:uid(),name}))$('newName').value=''};
$('newShift').onclick=()=>modal('Iniciar nueva jornada','Se borrará el historial de esta jornada y se reiniciarán los contadores. El equipo se mantiene.',null,()=>dispatch({type:'reset'}),'Reiniciar');
document.addEventListener('click',e=>{let b=e.target.closest('button[data-action]');if(!b)return;let id=b.dataset.id,n=label(id), attention=state.busy.find(x=>x.id===id);switch(b.dataset.action){case 'away':modal('Pausa · '+n,'El vendedor sale de la cola hasta que vuelva.',`<label for="choice">Motivo</label><select id="choice"><option>Descanso</option><option>Reposición</option><option>Caja</option><option>Fuera de jornada</option><option>Otro</option></select>`,reason=>dispatch({type:'away',id,reason}));break;case 'back':dispatch({type:'back',id});break;case 'finish':modal('Finalizar · '+n,'Selecciona el resultado. Volverá al final de la cola.',`<label for="choice">Resultado</label><select id="choice"><option value="" selected disabled>Selecciona el resultado</option><option value="sale">Venta realizada</option><option value="noSale">Sin venta</option><option value="browsing">Cliente solo mirando</option></select>`,result=>dispatch({type:'finish',id,result,at:attention.at,attention_id:attention.attention_id}),'Finalizar',()=>!!attention&&state.busy.some(x=>matchesAttention(x,{id,at:attention.at,attention_id:attention.attention_id})));break;case 'remove':modal('Retirar · '+n,'Sale del equipo y de los totales visibles. Sus movimientos permanecen en el historial.',null,()=>dispatch({type:'remove',id}),'Retirar');break;}});
$('goConnect').onclick=()=>tab('settings');
function tab(name){document.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.tab===name)));document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===name))}document.querySelectorAll('[data-tab]').forEach(x=>x.onclick=()=>tab(x.dataset.tab));
function fill(c){$('endpoint').value=c?.url||'';$('publicKey').value=c?.key||'';$('roomToken').value=c?.token||''}
function validate(c){if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url))throw Error('Introduce una URL https de un proyecto Supabase.');if(!c.key||c.key.startsWith('sb_secret_'))throw Error('Introduce una clave pública, nunca una clave secreta.');if(c.key.startsWith('eyJ')){try{let p=JSON.parse(atob(c.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(p.role!=='anon')throw Error()}catch{throw Error('La clave JWT debe ser de tipo anon.')}}else if(!c.key.startsWith('sb_publishable_'))throw Error('Clave pública no reconocida.');if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(c.token))throw Error('Código de sala inválido.');return c}
async function connectRoom(c,fromLink=false){
 if(pending)return;
 try{
  c=validate(c);pending=true;epoch++;render();let data=await rpc('rf_read',{p_token:c.token},c);
  accept(data);config=c;epoch++;fill(c);
  const persisted=await saveSession();
  if(persisted){try{localStorage.removeItem(CONF)}catch{}if(fromLink){try{history.replaceState(null,'',location.pathname+location.search)}catch{}}}
  msg(persisted?'Sala conectada y guardada.':'Sala conectada, pero el navegador no permite guardar el acceso. Conserva el enlace privado.');
  tab('queue');
 }catch(e){msg(e.message);tab('settings')}finally{pending=false;render()}
}
$('connect').onclick=()=>connectRoom({url:$('endpoint').value.trim().replace(/\/$/,''),key:$('publicKey').value.trim(),token:$('roomToken').value.trim()},new URLSearchParams(location.hash.slice(1)).has('token'));
$('disconnect').onclick=async()=>{if(pending||booting)return;if(!confirm('¿Desconectar este dispositivo de la sala? No se borrarán los datos de Supabase.'))return;pending=true;epoch++;config=null;online=false;version=null;state=local;render();try{localStorage.removeItem(CONF)}catch{}fill(null);history.replaceState(null,'',location.pathname+location.search);await saveSession();pending=false;msg('Demo local. Los cambios no afectan a la sala compartida.');render()};
$('share').onclick=async()=>{try{let url=new URL(location.href);url.hash=new URLSearchParams(config).toString();await navigator.clipboard.writeText(url.href);msg('Enlace copiado. Compártelo solo con tu equipo.')}catch{msg('No se pudo copiar. Usa un navegador con permiso de portapapeles.')}};
window.addEventListener('storage',e=>{if(e.key===KEY){const candidate=saved(KEY,blank());local=validState(candidate)?candidate:blank();if(!config){state=local;render()}}});
window.addEventListener('offline',()=>{networkEpoch++;if(config){online=false;msg('Sin conexión. No se pueden modificar turnos.');render()}});window.addEventListener('online',refresh);window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});setInterval(refresh,2000);
async function start(){
 render();
 try{
  const record=await restoreSession();
  if(record?.config){try{loadShared(validate(record.config),record.state,record.version)}catch{msg('La conexión guardada no es válida. Vuelve a conectar.');tab('settings')}}
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.has('token')){
   try{const c=validate({url:hash.get('url')||'',key:hash.get('key')||'',token:hash.get('token')||''});if(!config){loadShared(c);fill(c)}else fill(c);booting=false;await connectRoom(c,true);if(config&&!online)refresh();return}catch(e){msg(e.message);tab('settings')}
  }
 }finally{booting=false;render()}
 if(config){msg('Recuperando tu sala guardada…');refresh()}
}
start();

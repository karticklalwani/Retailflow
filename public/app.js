'use strict';
const PROTOCOL=141, SESSION='retail-flow-room-v5', CACHE='retail-flow-cache-v5', AUTH='retail-flow-admin-v5', LEGACY_SESSION='retail-flow-session-v4', OLD_SESSION='retail-flow-session-v3', OLD_CONF='retail-flow-connection-v1';
const $=id=>document.getElementById(id);
const LANGUAGE='retail-flow-language-v1', VIEWER='retail-flow-person-v1';
let language=saved(LANGUAGE)==='en'?'en':'es',lastNotice='';
const EN=Object.freeze({
 "Tu posición": "Your position",
 "Tu nombre": "Your name",
 "Elige tu nombre": "Choose your name",
 "Tú": "You",
 "1 persona antes que tú": "1 person ahead of you",
 " personas antes que tú": " people ahead of you",
 "Eres el siguiente": "You are next",
 "Estás atendiendo": "You are serving",
 "Estás fuera de la cola": "You are away from the queue",
 "Posición sin confirmar": "Position unconfirmed",
 "Selecciona tu nombre para ver tu posición.": "Select your name to see your position.",
 "Actualizando…": "Refreshing…",
 "Actualizando… se volverá a consultar.": "Refreshing… will check again.",
 "Última actualización: ": "Last refreshed: ",
 "Historial pendiente de sincronizar. Pulsa Actualizar.": "Activity is not yet synced. Tap Refresh.",
 "Sin conexión. No se pudo actualizar el historial.": "Offline. Could not refresh activity.",
 "Tiempo en atención": "Time serving",
 "El tiempo es orientativo.": "Time is approximate.",
 "Turnos de atención": "Customer service turns",
 "Secciones": "Sections",
 "Turnos": "Queue",
 "Movimientos": "Activity",
 "Equipo": "Team",
 "Conecta tu tienda": "Connect your store",
 "Usa el enlace de sala de tu equipo o introduce sus datos una sola vez.": "Use your team’s room link or enter its details once.",
 "Conectar sala": "Connect room",
 "SIGUIENTE EN ATENDER": "NEXT TO SERVE",
 "Atender cliente": "Serve customer",
 "Otra persona": "Another person",
 "Cliente recurrente": "Returning customer",
 "Atendiendo": "Serving",
 "Cola de atención": "Service queue",
 "Fuera": "Away",
 "Historial de movimientos": "Activity history",
 "Actualizar": "Refresh",
 "Conecta la sala para consultar los movimientos.": "Connect the room to view activity.",
 "Acceso": "Access",
 "Clave personal de administrador": "Personal admin key",
 "Clave privada de Kartick o Diyal": "Kartick or Diyal’s private key",
 "Activar administración": "Enable admin access",
 "Salir del modo administrador": "Sign out of admin mode",
 "Nombre del vendedor": "Staff member’s name",
 "Añadir": "Add",
 "Conexión de la tienda": "Store connection",
 "Configurar sala": "Room settings",
 "URL del proyecto Supabase": "Supabase project URL",
 "Clave pública (publishable o anon)": "Public key (publishable or anon)",
 "Código privado de la sala": "Private room code",
 "UUID de la sala": "Room UUID",
 "Copiar enlace de consulta": "Copy view-only link",
 "Desconectar este móvil": "Disconnect this device",
 "Cerrar": "Close",
 "Conectando…": "Connecting…",
 "Sin sala": "No room",
 "● Consulta": "● View only",
 "Sin confirmar": "Unconfirmed",
 "Tiempo real": "Live",
 "Actualización automática": "Automatic refresh",
 "Desconectado": "Disconnected",
 "Mi tienda": "My store",
 "Todos ocupados o fuera": "Everyone is busy or away",
 "Recuperando tu sala…": "Restoring your room…",
 "Última cola guardada · esperando conexión": "Last saved queue · waiting for connection",
 "Confirmando cambio…": "Confirming change…",
 "Recibe al próximo cliente": "Serve the next customer",
 "No hay nadie disponible": "No one is available",
 "No hay vendedores": "No staff members",
 " disponibles": " available",
 "En atención": "Serving",
 "Terminó": "Done",
 "Salir": "Step out",
 "Siguiente": "Next",
 "Mover": "Move",
 "Nadie en espera.": "No one waiting.",
 "Atender": "Serve",
 "Disponible": "Available",
 "Retirar": "Remove",
 "Acceso sin confirmar": "Access unconfirmed",
 "Consulta": "View only",
 "Puedes gestionar la cola de toda la tienda.": "You can manage the store’s entire queue.",
 "Solo Kartick y Diyal pueden modificar los turnos.": "Only Kartick and Diyal can change turns.",
 "La sala está guardada en este navegador. El enlace de consulta nunca incluye la clave de administrador.": "The room is saved in this browser. The view-only link never includes the admin key.",
 "Conecta tu sala una vez. No uses la clave secret ni service_role.": "Connect your room once. Do not use a secret or service_role key.",
 "La conexión se conserva en este navegador.": "The connection is saved in this browser.",
 "Por ": "By ",
 "Cargando movimientos…": "Loading activity…",
 "Sin movimientos.": "No activity yet.",
 "Historial no disponible.": "Activity history unavailable.",
 "No se ha podido actualizar el historial.": "Could not refresh activity.",
 "Vendedor": "Staff member",
 "Asignar cliente": "Assign customer",
 "Elige a quien atiende. Volverá al final al terminar.": "Choose who will serve the customer. They will return to the end of the queue when done.",
 "Actual": "Current",
 "Selecciona su nueva posición. Los demás mantienen su orden relativo.": "Select the new position. Everyone else keeps their relative order.",
 "Se elimina del equipo, no del historial.": "This removes the staff member from the team, not from activity history.",
 "Retirar del equipo": "Remove from team",
 "El vendedor no está disponible.": "This staff member is not available.",
 "Ha cambiado el siguiente.": "The next person has changed.",
 "Posición inválida.": "Invalid position.",
 "Ya no está fuera.": "This staff member is no longer away.",
 "La atención ha cambiado.": "The active customer service has changed.",
 "Nombre inválido o duplicado.": "Invalid or duplicate name.",
 "Finaliza primero la atención.": "Finish serving the customer first.",
 "Acción no válida.": "Invalid action.",
 "Introduce la URL HTTPS de Supabase.": "Enter the HTTPS Supabase URL.",
 "Usa solo la clave pública.": "Use only the public key.",
 "La clave JWT debe ser anon.": "The JWT key must be anon.",
 "Clave pública no reconocida.": "Unrecognised public key.",
 "Código de sala inválido.": "Invalid room code.",
 "La administración solo durará en esta pestaña. No se pudo guardar la clave.": "Admin access will only last in this tab. The key could not be saved.",
 "No se pudo borrar la clave guardada. No entregues el móvil: vuelve a intentar o revoca la clave en Supabase antes de entregar el móvil.": "Could not delete the saved key. Do not hand over the device; retry or revoke the key in Supabase first.",
 "No se pudo borrar la clave guardada. No entregues el móvil: vuelve a intentar o revoca la clave en Supabase.": "Could not delete the saved key. Do not hand over the device; retry or revoke it in Supabase.",
 "No se pudo actualizar la conexión guardada. Comprueba el almacenamiento del navegador.": "Could not update the saved connection. Check browser storage.",
 "La sala no se ha guardado. Conserva su enlace privado.": "The room was not saved. Keep its private link.",
 "No se pudo guardar la última cola. La conexión sigue dependiendo de Supabase.": "Could not save the latest queue. The connection still depends on Supabase.",
 "No se pudo contactar con la sala.": "Could not contact the room.",
 "Actualiza Supabase con la migración V1.4.1 (compatible con V1.5.1).": "Update Supabase with the V1.4.1 migration (compatible with V1.5.1).",
 "Acceso no autorizado. Comprueba los datos de sala o tu clave.": "Unauthorised access. Check room details or your key.",
 "Respuesta incompleta.": "Incomplete response.",
 "Respuesta de sala inválida.": "Invalid room response.",
 "Estado de sala inválido.": "Invalid room state.",
 "La clave de administrador ya no es válida. Continúas en modo consulta.": "The admin key is no longer valid. You are now in view-only mode.",
 "El acceso cambió en otra pestaña.": "Access changed in another tab.",
 "Solo los administradores conectados pueden modificar turnos.": "Only connected admins can change turns.",
 "La cola ha cambiado. Revisa la acción y vuelve a seleccionar.": "The queue has changed. Review the action and select again.",
 "La conexión cambió. Comprueba la cola al volver.": "The connection changed. Check the queue when you return.",
 "Otro dispositivo cambió la cola. Comprueba el nuevo orden.": "Another device changed the queue. Check the new order.",
 "La cola ha cambiado o no está confirmada. Vuelve a seleccionar.": "The queue changed or is unconfirmed. Select again.",
 "La clave privada debe tener 64 caracteres hexadecimales.": "The private key must contain 64 hexadecimal characters.",
 "Clave de administrador incorrecta.": "Incorrect admin key.",
 "Modo consulta. Había una operación pendiente: comprueba los movimientos al recuperar la conexión.": "View-only mode. There was a pending operation: check activity when you reconnect.",
 "Ahora estás en modo consulta.": "You are now in view-only mode.",
 "Consulta en esta pestaña. No se pudo borrar la clave guardada: revócala antes de entregar el móvil.": "View only in this tab. The saved key could not be deleted: revoke it before handing over the device.",
 "¿Desconectar este móvil? La cola se conserva en Supabase.": "Disconnect this device? The queue stays in Supabase.",
 "Móvil desconectado.": "Device disconnected.",
 "Móvil desconectado en esta pestaña; revoca la clave guardada antes de entregar el móvil.": "Device disconnected in this tab; revoke the saved key before handing it over.",
 "Enlace de consulta copiado. Compártelo solo con el equipo.": "View-only link copied. Only share it with the team.",
 "No se pudo copiar. Comprueba los permisos del portapapeles.": "Could not copy. Check clipboard permissions.",
 "Sin conexión. No se pueden modificar turnos.": "Offline. Turns cannot be changed.",
 "Se incorpora al equipo": "Joined the team",
 "Comienza atención": "Started serving",
 "Comienza atención · Cliente recurrente": "Started serving · Returning customer",
 "Atención manual": "Manually assigned customer",
 "Se coloca como siguiente": "Moved to next",
 "Cede turno": "Skipped turn",
 "Sale de la cola": "Left the queue",
 "Vuelve a la cola": "Returned to the queue",
 "Finaliza atención": "Finished serving",
 "Sale del equipo": "Left the team",
 "Nueva jornada": "New workday",
 "Atención manual · Consume turno": "Manually assigned customer",
 "Finaliza · Venta": "Finished · Sale",
 "Finaliza · Sin venta": "Finished · No sale",
 "Finaliza · Solo mirando": "Finished · Just browsing",
 "No disponible · Descanso": "Unavailable · Break",
 "No disponible · Reposición": "Unavailable · Restocking"
});
const tx=(text)=>{
 if(language!=='en'||typeof text!=='string')return text;
 if(Object.hasOwn(EN,text))return EN[text];
 const suffices=[[' La cola visible no está confirmada.',' The displayed queue is unconfirmed.'],[' Revisa la cola antes de repetir.',' Check the queue before retrying.']];
 for(const [suffix,translated] of suffices)if(text.endsWith(suffix))return tx(text.slice(0,-suffix.length))+translated;
 if(/^\d+ disponibles$/.test(text))return text.replace(' disponibles',' available');
 if(/^No se confirmó la operación \(\d+\)\.$/.test(text))return text.replace('No se confirmó la operación','Operation was not confirmed');
 if(/^Mueve a posición \d+$/.test(text))return text.replace('Mueve a posición','Moved to position');
 if(text.startsWith('No disponible · '))return 'Unavailable';
 if(text.startsWith('Administración activa: '))return text.replace('Administración activa: ','Admin access active: ').replace(' · solo esta pestaña',' · this tab only');
 return text;
};
const uiLocale=()=>language==='en'?'en-GB':'es-ES';
function applyLocale(){
 if(document.documentElement)document.documentElement.lang=language;
 document.title=language==='en'?'Retail Flow · Queue':'Retail Flow · Turnos';
 document.querySelectorAll('[data-i18n]').forEach(x=>{x.textContent=tx(x.dataset.i18n)});
 document.querySelectorAll('[data-i18n-placeholder]').forEach(x=>x.setAttribute('placeholder',tx(x.dataset.i18nPlaceholder)));
 document.querySelectorAll('[data-i18n-aria]').forEach(x=>x.setAttribute('aria-label',tx(x.dataset.i18nAria)));
 $('langES').setAttribute('aria-pressed',String(language==='es'));
 $('langEN').setAttribute('aria-pressed',String(language==='en'));
}
function setLanguage(value){
 if(value!=='en'&&value!=='es')return;
 if(language!==value){close();language=value;try{localStorage.setItem(LANGUAGE,JSON.stringify(value))}catch{}}
 applyLocale();render();renderHistory();msg(lastNotice);
}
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
let config=null,adminKey=null,admin=null,state=blank(),version=null,online=false,pending=false,booting=true,generation=0,netEpoch=0,readTask=null,refreshAgain=false;
let topic=null,ws=null,wsJoined=false,wsHeartbeat=null,wsJoinTimer=null,wsSignalTimer=null,wsRetry=0,lastRead=0,lastAttempt=0,lastSignal=0,wsRef=0;
const POLL_REALTIME=8000, POLL_FALLBACK=2000, POLL_OFFLINE=2500, SIGNAL_INTERVAL=200;
let activeTab='queue',historyVersion=null,historyRows=[],historyTask=null,historyError='',historyAgain=false,historyCheckedAt=null,dialogVersion=null,dialogGeneration=null,lastFocus=null,drag=null,awayChoice=null,viewerId=null,viewerRoomId=null;
let roomId=null,roomLocal=false,authLocal=false,persistenceWarning='',dbPromise=null,saveChain=Promise.resolve();
const canWrite=()=>!!config&&online&&!document.hidden&&navigator.onLine!==false&&!pending&&!booting&&!!admin&&validKey(adminKey);
const nameOf=id=>state.team.find(x=>x.id===id)?.name||tx('Vendedor');
function msg(s){lastNotice=s||'';$('notice').textContent=tx(lastNotice)}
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
function warnPersistence(text){persistenceWarning=text||'';if($('persistence'))$('persistence').textContent=tx(persistenceWarning)}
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
  if(!res.ok){const e=Error(res.status===404?'Actualiza Supabase con la migración V1.4.1 (compatible con V1.5.1).':res.status===401||res.status===403?'Acceso no autorizado. Comprueba los datos de sala o tu clave.':'No se confirmó la operación ('+res.status+').');e.status=res.status;e.retryable=res.status===408||res.status===429||res.status>=500;throw e}
  try{return await res.json()}catch{const e=Error('Respuesta incompleta.');e.retryable=true;throw e}
 }finally{clearTimeout(timer)}
}
function checkResponse(d,unchangedAllowed=false){
 if(d?.protocol!==PROTOCOL)throw Error('Actualiza Supabase con la migración V1.4.1 (compatible con V1.5.1).');
 if(!Number.isSafeInteger(d.version)||d.version<0||!(d.admin===null||d.admin==='Kartick'||d.admin==='Diyal')||typeof d.topic!=='string'||!/^rf141-[0-9a-f]{64}$/.test(d.topic))throw Error('Respuesta de sala inválida.');
 if(d.unchanged===true&&unchangedAllowed&&d.version===version)return;
 if(!validState(d.state)||!d.state.busy.every(x=>typeof x.attention_id==='string'&&x.attention_id))throw Error('Estado de sala inválido.');
}
function accept(data,{allowUnchanged=false}={}){
 checkResponse(data,allowUnchanged);
 const wasOnline=online,oldAdmin=admin,oldVersion=version;
 if(data.unchanged!==true)state=compact(data.state);
 version=data.version;topic=data.topic;admin=data.admin;online=navigator.onLine!==false&&!document.hidden;lastRead=Date.now();
 if(adminKey&&!admin&&online){adminKey=null;storeAdmin(null);msg('La clave de administrador ya no es válida. Continúas en modo consulta.')}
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
function viewerSelection(){
 if(!roomId){viewerRoomId=null;viewerId=null;return null}
 if(viewerRoomId!==roomId){
  const v=saved(VIEWER);viewerRoomId=roomId;viewerId=v?.roomId===roomId&&typeof v.id==='string'?v.id:null;
 }
 if(viewerId&&!state.team.some(x=>x.id===viewerId)){return null}
 return viewerId;
}
function chooseViewer(id){
 if(!config||!roomId)return;
 viewerRoomId=roomId;viewerId=state.team.some(e=>e.id===id)?id:null;
 try{localStorage.setItem(VIEWER,JSON.stringify({roomId,id:viewerId}))}catch{}
 render();
}
function renderViewer(isAdmin){
 $('viewerCard').classList.toggle('hidden',!config||isAdmin||!!adminKey);
 const id=viewerSelection(),select=$('viewerSelect'),pick=id||'';
 const opts='<option value="">'+esc(tx('Elige tu nombre'))+'</option>'+state.team.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');
 if(select.innerHTML!==opts)select.innerHTML=opts;
 select.value=pick;
 const pos=id?state.queue.indexOf(id):-1;
 const serving=id&&state.busy.some(x=>x.id===id), away=id&&state.away.includes(id);
 $('viewerPosition').textContent=!id?'—':pos>=0?String(pos+1):serving?tx('Atendiendo'):away?tx('Fuera'):'—';
 $('viewerHint').textContent=!id?tx('Selecciona tu nombre para ver tu posición.'):!online?tx('Posición sin confirmar'):pos===0?tx('Eres el siguiente'):pos===1?tx('1 persona antes que tú'):pos>1?pos+tx(' personas antes que tú'):serving?tx('Estás atendiendo'):away?tx('Estás fuera de la cola'):'—';
}
function duration(at,now=Date.now()){
 const start=Date.parse(at);if(!Number.isFinite(start))return '—';
 const sec=Math.max(0,Math.floor((now-start)/1000)),h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60,pad=n=>String(n).padStart(2,'0');
 return (h?pad(h)+':':'')+pad(m)+':'+pad(s);
}
function updateElapsed(){
 if(document.hidden)return;
 document.querySelectorAll('[data-elapsed-at]').forEach(x=>{x.textContent=duration(x.dataset.elapsedAt)});
}
function renderConnection(){
 $('connection').setAttribute('data-live',String(online));
 $('connection').textContent=tx(booting?'Conectando…':!config?'Sin sala':online?(admin?'● Admin · '+admin:'● Consulta'):'Sin confirmar');
 $('syncMode').textContent=tx(online?(wsJoined?'Tiempo real':'Actualización automática'):'Desconectado');
}
function btn(action,id,text,klass='outline',extra=''){return '<button class="'+klass+'" data-action="'+action+'" data-id="'+esc(id)+'" '+(canWrite()?'':'disabled')+' '+extra+'>'+esc(tx(text))+'</button>'}
function person(id,detail,buttons,index,elapsedAt=null){
 const label=nameOf(id),self=!admin&&viewerSelection()===id;return '<div class="person '+(index===0?'first ':'')+(self?'self':'')+'" '+(index!==undefined?'data-queue-id="'+esc(id)+'" draggable="'+canWrite()+'"':'')+'><div class="avatar">'+(index!==undefined?index+1:esc(label.slice(0,1).toUpperCase()))+'</div><div class="info"><strong>'+esc(label)+(self?' <span class="self-badge">'+esc(tx('Tú'))+'</span>':'')+'</strong>'+(detail?'<span class="muted">'+esc(tx(detail))+'</span>':'')+'</div>'+(elapsedAt?'<span class="elapsed" data-elapsed-at="'+esc(elapsedAt)+'" aria-label="'+esc(tx('Tiempo en atención'))+'">'+esc(duration(elapsedAt))+'</span>':'')+'<div class="actions '+(index!==undefined?'queue-actions':'')+'">'+buttons+'</div></div>';
}
function render(){
 renderConnection();const isAdmin=!!admin&&!!config,ready=canWrite(),n=state.queue[0];renderViewer(isAdmin);
 $('storeName').textContent=tx(state.store||'Mi tienda');
 $('setupCard').classList.toggle('hidden',booting||!!config);$('turnBoard').classList.toggle('hidden',!config&&!booting);
 $('turnBoard').classList.toggle('stale',!online);
 $('nextName').textContent=n?nameOf(n):!online?'—':tx('Todos ocupados o fuera');
 $('nextHint').textContent=tx(booting?'Recuperando tu sala…':!online?'Última cola guardada · esperando conexión':pending?'Confirmando cambio…':n?'Recibe al próximo cliente':state.team.length?'No hay nadie disponible':'No hay vendedores');
 $('nextHint').classList.toggle('hidden',!booting&&online&&!pending&&!!n);
 $('turnBoard').classList.toggle('readonly',!isAdmin);
 document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!isAdmin));
 for(const id of ['assign','other','returning'])$(id).disabled=!ready||!state.queue.length;
 $('busyCount').textContent=state.busy.length;$('queueCount').textContent=state.queue.length+tx(' disponibles');$('awayCount').textContent=state.away.length;
 $('busyCard').classList.toggle('hidden',!state.busy.length);
 $('busyList').innerHTML=state.busy.map(x=>person(x.id,x.returning?'Cliente recurrente':'',isAdmin?btn('finish',x.id,'Terminó','primary'):'',undefined,x.at)).join('');
 $('queueList').innerHTML=state.queue.map((id,i)=>person(id,i===0?'Siguiente':'',isAdmin?btn('move',id,'Mover','outline move','aria-label="'+(language==='en'?'Move ':'Mover a ')+esc(nameOf(id))+'"')+btn('away',id,'Salir','outline out','aria-label="'+(language==='en'?'Move out of queue: ':'Sacar de la cola a ')+esc(nameOf(id))+'"'):'',i)).join('')||'<p class="empty">'+tx('Nadie en espera.')+'</p>';
 $('awayCard').classList.toggle('hidden',!state.away.length);
 const expanded=awayChoice===null?(isAdmin&&state.queue.length===0&&state.busy.length===0):awayChoice;
 $('awayToggle').setAttribute('aria-expanded',String(expanded));$('awayList').classList.toggle('hidden',!expanded);
 $('awayList').innerHTML=state.away.map(id=>person(id,'Fuera',isAdmin?btn('back',id,'Atender','primary'):'')).join('');
 $('teamCard').classList.toggle('hidden',!config);
 $('teamList').innerHTML=state.team.map(e=>person(e.id,state.busy.some(x=>x.id===e.id)?'Atendiendo':state.away.includes(e.id)?'Fuera':'Disponible',isAdmin&&!state.busy.some(x=>x.id===e.id)?btn('remove',e.id,'Retirar','danger'):'')).join('');
 $('addForm').querySelector('button').disabled=!ready;
 $('roleLabel').textContent=tx(admin?'Admin · '+admin:adminKey?'Acceso sin confirmar':'Consulta');
 $('roleText').textContent=tx(admin?'Puedes gestionar la cola de toda la tienda.':'Solo Kartick y Diyal pueden modificar los turnos.');
 $('adminForm').classList.toggle('hidden',!!adminKey);$('logout').classList.toggle('hidden',!adminKey);
 $('login').disabled=!config||!online||pending||booting;$('logout').disabled=booting;
 $('connect').disabled=pending||booting;$('disconnect').disabled=!config||pending||booting;$('share').disabled=!config||!online||pending;
 $('modeNote').textContent=tx(config?'La sala está guardada en este navegador. El enlace de consulta nunca incluye la clave de administrador.':'Conecta tu sala una vez. No uses la clave secret ni service_role.');
 $('persistence').textContent=tx(persistenceWarning);
 if(dialogVersion!==null&&(dialogVersion!==version||dialogGeneration!==generation||!canWrite())){close();msg('La cola ha cambiado o no está confirmada. Vuelve a seleccionar.')}
}
function renderHistory(){
 const stamp=historyCheckedAt===null?'':tx('Última actualización: ')+new Date(historyCheckedAt).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const status=historyTask?tx(historyAgain?'Actualizando… se volverá a consultar.':'Actualizando…'):historyError?tx(historyError)+(stamp?' · '+stamp:''):stamp;
 $('historyStatus').textContent=status;
 $('reloadHistory').textContent=tx(historyTask?'Actualizando…':'Actualizar');
 $('reloadHistory').setAttribute('aria-busy',String(!!historyTask));
 $('logList').innerHTML=historyRows.length?historyRows.map(l=>'<div class="log"><div><strong>'+esc(l.name)+'</strong><div class="muted">'+esc(tx(l.action))+'</div>'+(l.actor?'<div class="actor">'+tx('Por ')+esc(l.actor)+'</div>':'')+'</div><time>'+esc(new Date(l.time).toLocaleDateString(uiLocale(),{day:'2-digit',month:'2-digit'}))+'<br>'+esc(new Date(l.time).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'}))+'</time></div>').join(''):'<p class="empty">'+esc(tx(historyError||(historyTask?'Cargando movimientos…':'Sin movimientos.')))+'</p>';
}
async function loadHistory(force=false){
 if(!config){historyError='Conecta la sala para consultar los movimientos.';renderHistory();return}
 if(historyTask){
  // Do not discard a manual refresh while an automatic one is in flight.
  if(force||historyVersion!==version){historyAgain=true;renderHistory()}
  return;
 }
 if(!force&&historyVersion===version&&version!==null)return;
 if(navigator.onLine===false){historyError='Sin conexión. No se pudo actualizar el historial.';renderHistory();return}
 const task={},c=config,requestedVersion=version;
 historyTask=task;historyError='';renderHistory();
 try{const data=await rpc('rf_history_v141',{p_token:c.token},c,10000);
  if(!sameRoom(c,config)||historyTask!==task)return;
  if(data?.protocol!==PROTOCOL||!Number.isSafeInteger(data.version)||!Array.isArray(data.log)||!data.log.every(x=>x&&typeof x.name==='string'&&typeof x.action==='string'&&Number.isFinite(Date.parse(x.time))))throw Error('Historial no disponible.');
  if(historyVersion!==null&&data.version<historyVersion){historyError='Historial pendiente de sincronizar. Pulsa Actualizar.';return}
  historyVersion=data.version;historyRows=data.log;historyCheckedAt=Date.now();
  if(version!==null&&historyVersion<version){historyError='Historial pendiente de sincronizar. Pulsa Actualizar.';if(version!==requestedVersion)historyAgain=true}
 }catch(e){if(sameRoom(c,config)&&historyTask===task)historyError='No se ha podido actualizar el historial.'}
 finally{if(historyTask===task){
  historyTask=null;const queued=historyAgain;historyAgain=false;renderHistory();
  if(queued&&sameRoom(c,config))setTimeout(()=>{if(sameRoom(c,config))loadHistory(true)},100);
 }}
}
function tab(name){
 activeTab=name;document.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.tab===name)));document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===name));
 if(name==='history')loadHistory();
}
function fill(c){$('endpoint').value=c?.url||'';$('publicKey').value=c?.key||'';$('roomToken').value=c?.token||''}
function clearHistory(){historyRows=[];historyVersion=null;historyError='';historyTask=null;historyAgain=false;historyCheckedAt=null;renderHistory()}
function clearHash(){try{history.replaceState(null,'',location.pathname+location.search)}catch{}}
function sameRoom(a,b){return !!a&&!!b&&a.url===b.url&&a.token===b.token&&a.key===b.key}
async function connectRoom(candidate,fromLink=false){
 if(pending)return false;
 let c;try{c=validate(candidate)}catch(e){msg(e.message);tab('settings');return false}
 const key=sameRoom(c,config)?adminKey:null;
 // New connection is committed only after a successful read.
 pending=true;generation++;const owner=generation,net=netEpoch;stopSocket();readTask=null;refreshAgain=false;close();render();
 try{
  const d=await rpc('rf_read_v141',{p_token:c.token,p_version:null,p_admin_key:key},c);
  if(owner!==generation||net!==netEpoch||document.hidden)return false;
  checkResponse(d);const changedRoom=!sameRoom(c,config)||!roomId;
  if(changedRoom){clearHistory();awayChoice=null}
  config=c;adminKey=key;version=null;online=false;accept(d);fill(c);$('connectionDetails').open=false;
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
  adminKey=key;accept(data);$('adminKey').value='';const persisted=storeAdmin(key);saveSession();msg('Administración activa: '+admin+(persisted?'':' · solo esta pestaña'));tab('queue');
 }catch(e){msg(e.message)}
 finally{if(owner===generation){pending=false;render();wsRetry=0;startSocket();refresh()}}
}
async function logout(){
 const inFlight=pending;
 // Local logout must never depend on a server response. Invalidate all work
 // already in flight; a submitted write may still commit, but cannot restore admin.
 generation++;netEpoch++;pending=false;readTask=null;refreshAgain=false;
 stopSocket();adminKey=null;admin=null;close();$('adminKey').value='';
 const cleared=storeAdmin(null);render();
 msg(cleared?(inFlight?'Modo consulta. Había una operación pendiente: comprueba los movimientos al recuperar la conexión.':'Ahora estás en modo consulta.'):'Consulta en esta pestaña. No se pudo borrar la clave guardada: revócala antes de entregar el móvil.');
 refresh();

}
function showDialog(title,text,html){
 if(!canWrite())return false;
 close();lastFocus=document.activeElement;dialogVersion=version;dialogGeneration=generation;
 $('dialogTitle').textContent=tx(title);$('dialogText').textContent=tx(text);$('dialogOptions').innerHTML=html;$('overlay').classList.remove('hidden');$('cancel').focus();return true;
}
function close(){dialogVersion=null;dialogGeneration=null;$('overlay').classList.add('hidden');lastFocus?.focus();lastFocus=null}
function choose(kind){
 const isReturning=kind==='returning';
 const rows=state.queue.map(id=>'<button class="outline" data-choice-id="'+esc(id)+'"><strong>'+esc(nameOf(id))+'</strong><span>'+tx('Atender')+'</span></button>').join('');
 if(!showDialog(isReturning?'Cliente recurrente':'Asignar cliente', 'Elige a quien atiende. Volverá al final al terminar.', '<div class="choice-list">'+rows+'</div>'))return;
 $('dialogOptions').querySelectorAll('[data-choice-id]').forEach(el=>el.onclick=()=>{const v=dialogVersion,id=el.dataset.choiceId;close();dispatch({type:kind,id},v)});
}
function chooseMove(id){
 const pos=state.queue.indexOf(id);
 if(pos<0)return;
 const rows=state.queue.map((_,i)=>'<button class="outline '+(i===pos?'current':'')+'" data-position="'+i+'" '+(i===pos?'disabled':'')+'><strong>'+(i+1)+' · '+(i===0?tx('Siguiente'):(language==='en'?'Position ':'Posición ')+(i+1))+'</strong><span>'+esc(i===pos?tx('Actual'):nameOf(state.queue[i]))+'</span></button>').join('');
 if(!showDialog((language==='en'?'Move ':'Mover a ')+nameOf(id),'Selecciona su nueva posición. Los demás mantienen su orden relativo.', '<div class="choice-list">'+rows+'</div>'))return;
 $('dialogOptions').querySelectorAll('[data-position]').forEach(el=>el.onclick=()=>{const v=dialogVersion,position=Number(el.dataset.position);close();dispatch({type:'move',id,position},v)});
}
$('cancel').onclick=close;
$('langES').onclick=()=>setLanguage('es');
$('langEN').onclick=()=>setLanguage('en');
$('viewerSelect').onchange=e=>chooseViewer(e.target.value);
$('awayToggle').onclick=()=>{awayChoice=$('awayToggle').getAttribute('aria-expanded')!=='true';render()};
document.addEventListener('keydown',e=>{if($('overlay').classList.contains('hidden'))return;if(e.key==='Escape'){close();return}if(e.key==='Tab'){const els=[...$('overlay').querySelectorAll('button,textarea,input')].filter(el=>!el.disabled);if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0]?.focus()}}});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b||!canWrite())return;
 const id=b.dataset.id,type=b.dataset.action,attention=state.busy.find(x=>x.id===id);
 if(type==='move')chooseMove(id);
 else if(type==='finish'&&attention)dispatch({type,id,at:attention.at,attention_id:attention.attention_id});
 else if(type==='remove'){
  if(showDialog((language==='en'?'Remove ':'Retirar a ')+nameOf(id),'Se elimina del equipo, no del historial.','<button id="removeConfirm" class="danger full">'+tx('Retirar del equipo')+'</button>'))$('removeConfirm').onclick=()=>{const v=dialogVersion;close();dispatch({type,id},v)};
 }else if(type==='away'||type==='back')dispatch({type,id});
});
$('queueList').addEventListener('dragstart',e=>{const row=e.target.closest('[data-queue-id]');if(!canWrite()||!row||e.target.closest('button')){e.preventDefault();return}drag={id:row.dataset.queueId,version,generation};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',drag.id)});
$('queueList').addEventListener('dragover',e=>{if(drag&&canWrite()&&e.target.closest('[data-queue-id]'))e.preventDefault()});
$('queueList').addEventListener('drop',e=>{const row=e.target.closest('[data-queue-id]');if(!drag||!row)return;e.preventDefault();const d=drag;drag=null;if(d.generation===generation&&d.version===version){const position=state.queue.indexOf(row.dataset.queueId);if(position>=0&&state.queue[position]!==d.id)dispatch({type:'move',id:d.id,position},d.version)}});
document.addEventListener('dragend',()=>{drag=null});
$('assign').onclick=()=>dispatch({type:'assign',id:state.queue[0]});
$('other').onclick=()=>choose('assign_manual');$('returning').onclick=()=>choose('returning');
$('goConnect').onclick=()=>{tab('settings');$('connectionDetails').open=true};
$('reloadHistory').onclick=()=>loadHistory(true);
document.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>tab(el.dataset.tab));
$('addForm').onsubmit=async e=>{e.preventDefault();const name=$('newName').value.trim();if(name&&await dispatch({type:'add',id:uid(),name}))$('newName').value=''};
$('adminForm').onsubmit=e=>{e.preventDefault();login($('adminKey').value)};
$('logout').onclick=logout;
$('connect').onclick=()=>connectRoom({url:$('endpoint').value.trim().replace(/\/$/,''),key:$('publicKey').value.trim(),token:$('roomToken').value.trim()},new URLSearchParams(location.hash.slice(1)).has('token'));
$('disconnect').onclick=()=>{
 if(!config||pending||!confirm(tx('¿Desconectar este móvil? La cola se conserva en Supabase.')))return;
 generation++;netEpoch++;readTask=null;stopSocket();close();config=null;state=blank();adminKey=null;admin=null;version=null;online=false;topic=null;fill(null);clearHash();clearHistory();persistRoom();const cleared=storeAdmin(null);render();tab('queue');msg(cleared?'Móvil desconectado.':'Móvil desconectado en esta pestaña; revoca la clave guardada antes de entregar el móvil.');
};
$('share').onclick=async()=>{if(!config)return;try{const url=new URL(location.href);url.hash=new URLSearchParams({url:config.url,key:config.key,token:config.token}).toString();await navigator.clipboard.writeText(url.href);msg('Enlace de consulta copiado. Compártelo solo con el equipo.')}catch{msg('No se pudo copiar. Comprueba los permisos del portapapeles.')}};
window.addEventListener('offline',()=>{netEpoch++;online=false;admin=null;stopSocket();close();msg('Sin conexión. No se pueden modificar turnos.');render()});
function wake(){if(document.hidden)return;wsRetry=0;refresh()}
window.addEventListener('online',wake);window.addEventListener('focus',wake);
window.addEventListener('pageshow',e=>{if(e.persisted){netEpoch++;online=false;admin=null;stopSocket();close();render();wake()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){netEpoch++;stopSocket();close();online=false;admin=null;render()}else{online=false;admin=null;render();wake()}});
function syncAccessFromStorage(){
 const r=localRoom(),same=r&&r.roomId===roomId&&sameRoom(r.config,config);
 if(same&&r.adminKey===adminKey)return;
 generation++;netEpoch++;pending=false;readTask=null;stopSocket();close();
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
setInterval(()=>{if(!config||document.hidden||booting)return;updateElapsed();const delay=wsJoined?POLL_REALTIME:POLL_FALLBACK;if(!readTask&&!pending&&Date.now()-Math.max(lastRead,lastAttempt)>=(online?delay:POLL_OFFLINE))refresh();if(!ws&&online)startSocket()},500);
async function start(){
 applyLocale();render();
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

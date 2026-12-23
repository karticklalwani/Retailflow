-- Retail Flow 1.4.1 — actualiza una sala existente sin recrearla.
-- Ejecutar TODO de una vez en SQL Editor. Devuelve las nuevas claves solamente una vez.
begin;
set local lock_timeout='10s';
create schema if not exists rf_private;
revoke all on schema rf_private from public,anon,authenticated;
create table if not exists rf_private.rooms (
 token uuid primary key default gen_random_uuid(), version bigint not null default 0,
 state jsonb not null, updated_at timestamptz not null default now()
);
alter table rf_private.rooms enable row level security;
revoke all on rf_private.rooms from public,anon,authenticated;
-- DDL already locks the table; make the maintenance boundary explicit.
lock table rf_private.rooms in access exclusive mode;
drop trigger if exists rf141_guard_legacy on rf_private.rooms;

-- Validate the actual rooms before transforming their data. If this fails, the
-- transaction aborts and no keys, data changes or API changes are committed.
do $preflight$
declare r record; a text; member_count bigint; occupied_count bigint;
begin
 for r in select token,state from rf_private.rooms loop
  foreach a in array array['team','queue','busy','away','log'] loop
   if jsonb_typeof(r.state->a) is distinct from 'array' then
    raise exception 'La sala tiene estructura inválida (%). No se ha migrado; revisar copia de seguridad.',a;
   end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(r.state->'team') x where
    jsonb_typeof(x->'id') is distinct from 'string' or nullif(x->>'id','') is null or
    jsonb_typeof(x->'name') is distinct from 'string' or nullif(btrim(x->>'name'),'') is null)
  or exists(select 1 from jsonb_array_elements((r.state->'queue')||(r.state->'away')) x where jsonb_typeof(x) is distinct from 'string')
  or exists(select 1 from jsonb_array_elements(r.state->'busy') x where
    jsonb_typeof(x->'id') is distinct from 'string' or jsonb_typeof(x->'at') is distinct from 'string')
  or exists(select 1 from jsonb_array_elements(r.state->'log') x where
    jsonb_typeof(x->'name') is distinct from 'string' or jsonb_typeof(x->'action') is distinct from 'string' or jsonb_typeof(x->'time') is distinct from 'string')
  then raise exception 'La sala contiene vendedores o movimientos inválidos. No se ha migrado.'; end if;
  -- Casts ensure historical timestamps can be read after migration.
  perform (x->>'at')::timestamptz from jsonb_array_elements(r.state->'busy') x;
  perform (x->>'time')::timestamptz from jsonb_array_elements(r.state->'log') x;
  select count(distinct x->>'id') into member_count from jsonb_array_elements(r.state->'team') x;
  with positions as (
   select value as id from jsonb_array_elements_text(r.state->'queue')
   union all select value from jsonb_array_elements_text(r.state->'away')
   union all select x->>'id' from jsonb_array_elements(r.state->'busy') x
  )
  select count(distinct id) into occupied_count from positions p
  where exists(select 1 from jsonb_array_elements(r.state->'team') x where x->>'id'=p.id);
  if member_count<>jsonb_array_length(r.state->'team') or occupied_count<>member_count or
   jsonb_array_length(r.state->'queue')+jsonb_array_length(r.state->'away')+jsonb_array_length(r.state->'busy')<>member_count
  then raise exception 'La sala tiene vendedores duplicados, ausentes de los estados o IDs desconocidos. No se ha migrado.'; end if;
 end loop;
end; $preflight$;
create temp table rf141_before on commit drop as select token,state from rf_private.rooms;


create table if not exists rf_private.admin_keys (
 room_token uuid not null references rf_private.rooms(token) on update cascade on delete cascade,
 admin text not null check (admin in ('Kartick','Diyal')),
 key_hash bytea not null,
 primary key(room_token,admin)
);
alter table rf_private.admin_keys enable row level security;
revoke all on rf_private.admin_keys from public,anon,authenticated;

-- 244 bits aleatorios por clave. PostgreSQL solo conserva el SHA-256.
-- El resultado temporal contiene las claves NUEVAS para entregarlas a sus propietarios.
drop table if exists pg_temp.rf14_new_keys;
create temp table rf14_new_keys (room_token uuid, administrador text, clave_privada text) on commit preserve rows;
insert into pg_temp.rf14_new_keys
select r.token, a.admin, replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','')
from rf_private.rooms r cross join (values ('Kartick'),('Diyal')) a(admin)
where not exists(select 1 from rf_private.admin_keys k where k.room_token=r.token and k.admin=a.admin);
insert into rf_private.admin_keys(room_token,admin,key_hash)
select room_token,administrador,sha256(convert_to(clave_privada,'UTF8')) from pg_temp.rf14_new_keys;

-- Quita los contadores de venta y simplifica movimientos antiguos; mantiene orden,
-- estados, atención activa, nombres, código de sala, fechas e historial de movimientos.
with cleaned as (
 select token,state || jsonb_build_object(
 'team',(select coalesce(jsonb_agg(jsonb_build_object('id',x->>'id','name',x->>'name') order by ord),'[]'::jsonb)
 from jsonb_array_elements(state->'team') with ordinality z(x,ord)),
 'busy',(select coalesce(jsonb_agg(case when nullif(x->>'attention_id','') is null then x||jsonb_build_object('attention_id',gen_random_uuid()) else x end order by ord),'[]'::jsonb)
 from jsonb_array_elements(state->'busy') with ordinality z(x,ord)),
 'log',(select coalesce(jsonb_agg(x||jsonb_build_object('action',case
 when x->>'action' like 'Finaliza · %' then 'Finaliza atención'
 when x->>'action' like 'No disponible · %' then 'Sale de la cola'
 when x->>'action'='Atención manual · Consume turno' then 'Atención manual'
 else x->>'action' end) order by ord),'[]'::jsonb)
 from jsonb_array_elements(state->'log') with ordinality z(x,ord)),
 'rotation',state->'queue') as clean_state
 from rf_private.rooms
)
update rf_private.rooms r set state=c.clean_state,version=r.version+1,updated_at=now()
from cleaned c where r.token=c.token and r.state is distinct from c.clean_state;

-- Verify preservation of order, team identity, attention and movements on EVERY
-- existing room (not only the synthetic test room below).
do $preserve$
begin
 if exists(
  select 1 from pg_temp.rf141_before prev left join rf_private.rooms r using(token)
  where r.token is null
   or r.state->'queue' is distinct from prev.state->'queue'
   or r.state->'away' is distinct from prev.state->'away'
   or (select coalesce(jsonb_agg(jsonb_build_object('id',x->>'id','name',x->>'name') order by ord),'[]'::jsonb) from jsonb_array_elements(prev.state->'team') with ordinality z(x,ord))
      is distinct from r.state->'team'
   or (select coalesce(jsonb_agg(x-'attention_id' order by ord),'[]'::jsonb) from jsonb_array_elements(prev.state->'busy') with ordinality z(x,ord))
      is distinct from (select coalesce(jsonb_agg(x-'attention_id' order by ord),'[]'::jsonb) from jsonb_array_elements(r.state->'busy') with ordinality z(x,ord))
   or exists(select 1 from jsonb_array_elements(r.state->'busy') x where nullif(x->>'attention_id','') is null)
   or (select coalesce(jsonb_agg(x-'action' order by ord),'[]'::jsonb) from jsonb_array_elements(prev.state->'log') with ordinality z(x,ord))
      is distinct from (select coalesce(jsonb_agg(x-'action' order by ord),'[]'::jsonb) from jsonb_array_elements(r.state->'log') with ordinality z(x,ord))
 ) then raise exception 'La comprobación de conservación falló. No se ha migrado.'; end if;
end; $preserve$;


-- Cierra todas las RPC antiguas que daban permiso de escritura por código de sala.
drop function if exists public.rf_write(uuid,bigint,jsonb);
drop function if exists public.rf_apply(uuid,bigint,jsonb);
drop function if exists public.rf_read(uuid);
drop function if exists public.rf_apply_v14(uuid,bigint,jsonb,text);
drop function if exists public.rf_read_v14(uuid,bigint,text);
drop function if exists public.rf_history_v14(uuid);

create or replace function rf_private.admin_name(p_token uuid,p_key text) returns text
language sql stable security definer set search_path='' as $$
 select admin from rf_private.admin_keys
 where room_token=p_token and p_key ~ '^[0-9a-f]{64}$'
 and key_hash=sha256(convert_to(p_key,'UTF8')) limit 1
$$;
revoke all on function rf_private.admin_name(uuid,text) from public,anon,authenticated;

-- El canal público contiene solo una señal vacía de invalidación. Nunca estado,
-- código de sala ni credenciales. Incluso si falsifican la señal, no permite escribir.
create or replace function rf_private.topic(p_token uuid) returns text
language sql immutable set search_path='' as $$
 select 'rf141-'||encode(sha256(convert_to('retail-flow-realtime:'||p_token::text,'UTF8')),'hex')
$$;
revoke all on function rf_private.topic(uuid) from public,anon,authenticated;
create or replace function rf_private.snapshot(r rf_private.rooms,actor text,conflict boolean) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('protocol',141,'version',($1).version,'state',($1).state-'log',
 'admin',$2,'conflict',$3,'topic',rf_private.topic(($1).token))
$$;
revoke all on function rf_private.snapshot(rf_private.rooms,text,boolean) from public,anon,authenticated;

create or replace function public.rf_read_v141(p_token uuid,p_version bigint,p_admin_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r rf_private.rooms%rowtype; actor text;
begin
 select * into r from rf_private.rooms where token=p_token;
 if not found then raise exception 'Sala no encontrada' using errcode='42501'; end if;
 actor:=rf_private.admin_name(p_token,p_admin_key);
 if p_version=r.version then
  return jsonb_build_object('protocol',141,'version',r.version,'admin',actor,'unchanged',true,'topic',rf_private.topic(r.token));
 end if;
 return rf_private.snapshot(r,actor,false);
end; $$;

create or replace function public.rf_history_v141(p_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r rf_private.rooms%rowtype;
begin
 select * into r from rf_private.rooms where token=p_token;
 if not found then raise exception 'Sala no encontrada' using errcode='42501'; end if;
 return jsonb_build_object('protocol',141,'version',r.version,'log',r.state->'log');
end; $$;

create or replace function public.rf_apply_v141(p_token uuid,p_version bigint,p_action jsonb,p_admin_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 r rf_private.rooms%rowtype;
 s jsonb; e jsonb; q jsonb; b jsonb; aw jsonb; t jsonb; logs jsonb; rot jsonb; is_returning boolean; finish_matches boolean; request_id text;
 a text; i text; n text; event text; actor text; target integer; rest jsonb;
 idx integer; stamp text;
begin
 -- Rechaza lectores sin adquirir un bloqueo que retrase a los administradores.
 actor:=rf_private.admin_name(p_token,p_admin_key);
 if actor is null then raise exception 'Solo Kartick o Diyal pueden modificar turnos' using errcode='42501'; end if;
 select * into r from rf_private.rooms where token=p_token for update;
 if not found then raise exception 'Sala no encontrada' using errcode='42501'; end if;
 actor:=rf_private.admin_name(p_token,p_admin_key);
 if actor is null then raise exception 'Solo Kartick o Diyal pueden modificar turnos' using errcode='42501'; end if;
 if jsonb_typeof(p_action) is distinct from 'object' or octet_length(p_action::text)>4096 then
  raise exception 'Acción inválida' using errcode='22023';
 end if;
 s:=r.state; t:=s->'team'; q:=s->'queue'; b:=s->'busy'; aw:=s->'away'; logs:=s->'log'; rot:=q;
 a:=p_action->>'type'; i:=p_action->>'id'; request_id:=p_action->>'request_id';
 if request_id is null or request_id !~ '^[A-Za-z0-9-]{1,80}$' then
  raise exception 'Identificador de acción inválido' using errcode='22023';
 end if;
 -- Reintentar una misma solicitud no vuelve a contar la atención.
 if request_id is not null and exists(select 1 from jsonb_array_elements(logs) x where x->>'request_id'=request_id) then
  return rf_private.snapshot(r,actor,false)||jsonb_build_object('duplicate',true);
 end if;
 finish_matches:=a='finish' and exists(
  select 1 from jsonb_array_elements(b) x
  where x->>'id'=i and x->>'at'=p_action->>'at'
  and x->>'attention_id'=p_action->>'attention_id'
 );
 -- Los cambios de orden requieren versión exacta. Una finalización de otra
 -- atención activa con identificador inequívoco puede coexistir con cambios ajenos.
 if r.version is distinct from p_version and not coalesce(
  p_version<r.version and finish_matches and p_action->>'attention_id' is not null,false
 ) then
  return rf_private.snapshot(r,actor,true);
 end if;
 stamp:=to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 select value, (ordinality-1)::integer into e,idx from jsonb_array_elements(t) with ordinality where value->>'id'=i;
 n:=coalesce(e->>'name','Equipo');
 case a
 when 'add' then
  n:=btrim(p_action->>'name');
  if n is null or char_length(n) not between 1 and 40 or i is null or i !~ '^[A-Za-z0-9-]{1,80}$' or e is not null or jsonb_array_length(t)>=100 or exists(select 1 from jsonb_array_elements(t) x where lower(x->>'name')=lower(n)) then raise exception 'Vendedor inválido o duplicado' using errcode='22023'; end if;
  t:=t||jsonb_build_array(jsonb_build_object('id',i,'name',n)); rot:=rot||jsonb_build_array(i); event:='Se incorpora al equipo';
 when 'assign', 'assign_manual', 'returning' then
  if e is null or not (q ? i) or (a='assign' and (q->>0) is distinct from i) then raise exception 'El vendedor no está disponible o ha cambiado el turno' using errcode='22023'; end if;
  is_returning:=a='returning';
  rot:=rot-i;
  b:=b||jsonb_build_array(jsonb_build_object('id',i,'at',stamp,'returning',is_returning,'attention_id',gen_random_uuid()));
  if is_returning then event:='Comienza atención · Cliente recurrente';
  elsif a='assign_manual' then event:='Atención manual';
  else event:='Comienza atención'; end if;
 when 'move' then
  if e is null or not (q ? i) or jsonb_typeof(p_action->'position') is distinct from 'number'
    or (p_action->>'position') !~ '^[0-9]{1,3}$' then raise exception 'Posición inválida' using errcode='22023'; end if;
  target:=(p_action->>'position')::integer;
  if target<0 or target>=jsonb_array_length(q) then raise exception 'Posición inválida' using errcode='22023'; end if;
  rest:=rot-i;
  select coalesce(jsonb_agg(x order by pos),'[]'::jsonb) into rot from (
    select value as x, case when ord<=target then ord*2 else ord*2+2 end as pos
    from jsonb_array_elements(rest) with ordinality as z(value,ord)
    union all select to_jsonb(i),target*2+1
  ) moved;
  event:='Mueve a posición '||(target+1)::text;
 when 'prioritize' then
  if e is null or not (q ? i) then raise exception 'Vendedor no disponible' using errcode='22023'; end if;
  rot:=jsonb_build_array(i)||(rot-i); event:='Se coloca como siguiente';
 when 'skip' then
  if e is null or jsonb_array_length(q)<2 or (q->>0) is distinct from i then raise exception 'El turno ha cambiado' using errcode='22023'; end if;
  rot:=(rot-i)||jsonb_build_array(i); event:='Cede turno';
 when 'away' then
  if e is null or not (q ? i) then raise exception 'El vendedor no está disponible' using errcode='22023'; end if;
  rot:=rot-i; aw:=aw||jsonb_build_array(i); event:='Sale de la cola';
 when 'back' then
  if e is null or not (aw ? i) then raise exception 'No está en pausa' using errcode='22023'; end if;
  aw:=aw-i; rot:=rot||jsonb_build_array(i); event:='Vuelve a la cola';
 when 'finish' then
  if e is null or not coalesce(finish_matches,false) then raise exception 'La atención ha cambiado' using errcode='22023'; end if;
  select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) into b from jsonb_array_elements(b) with ordinality as z(x,ord) where x->>'id'<>i;
  rot:=rot||jsonb_build_array(i); event:='Finaliza atención';
 when 'remove' then
  if e is null or exists(select 1 from jsonb_array_elements(b) x where x->>'id'=i) then raise exception 'Finaliza primero la atención' using errcode='22023'; end if;
  t:=t-idx; rot:=rot-i; aw:=aw-i; event:='Sale del equipo';
 else raise exception 'Acción desconocida' using errcode='22023';
 end case;
 logs:=jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name',n,'action',event,'time',stamp,'request_id',request_id,'actor',actor))||logs;
 select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) into logs from jsonb_array_elements(logs) with ordinality as z(x,ord) where ord<=1000;
 select coalesce(jsonb_agg(z.id order by z.ord),'[]'::jsonb) into q from jsonb_array_elements_text(rot) with ordinality as z(id,ord) where not exists (select 1 from jsonb_array_elements(b) active where active->>'id'=z.id);
 s:=s||jsonb_build_object('rotation',rot,'team',t,'queue',q,'busy',b,'away',aw,'log',logs);
 update rf_private.rooms set state=s,version=version+1,updated_at=now() where token=p_token returning * into r;
 return rf_private.snapshot(r,actor,false);
end; $$;

revoke all on function public.rf_read_v141(uuid,bigint,text) from public,anon,authenticated;
revoke all on function public.rf_history_v141(uuid) from public,anon,authenticated;
revoke all on function public.rf_apply_v141(uuid,bigint,jsonb,text) from public,anon,authenticated;
grant execute on function public.rf_read_v141(uuid,bigint,text) to anon,authenticated;
grant execute on function public.rf_history_v141(uuid) to anon,authenticated;
grant execute on function public.rf_apply_v141(uuid,bigint,jsonb,text) to anon,authenticated;

-- Bloquea una escritura antigua que hubiera empezado antes del mantenimiento.
-- Las mutaciones normales de V1.4 incluyen actor, request_id y versión +1.
create or replace function rf_private.guard_legacy() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.state is distinct from old.state then
  if new.version is distinct from old.version+1 or
     coalesce(new.state->'log'->0->>'actor','') not in ('Kartick','Diyal') or
     nullif(new.state->'log'->0->>'request_id','') is null then
   raise exception 'Actualiza Retail Flow antes de cambiar la sala' using errcode='42501';
  end if;
 end if;
 return new;
end; $$;
revoke all on function rf_private.guard_legacy() from public,anon,authenticated;
create trigger rf141_guard_legacy before update of state on rf_private.rooms
for each row execute function rf_private.guard_legacy();

create or replace function rf_private.notify_room() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.version is distinct from old.version then
  begin
   if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    perform realtime.send('{}'::jsonb,'changed',rf_private.topic(new.token),false);
   end if;
  exception when others then
   -- El aviso es opcional; la escritura se confirma y el cliente tiene sondeo de respaldo.
   null;
  end;
 end if;
 return new;
end; $$;
revoke all on function rf_private.notify_room() from public,anon,authenticated;
drop trigger if exists rf14_notify_room on rf_private.rooms;
create trigger rf14_notify_room after update of version on rf_private.rooms
for each row execute function rf_private.notify_room();

-- Prueba transaccional aislada. No utiliza datos de la tienda.
do $verify$
declare tok uuid:=gen_random_uuid(); key_a text:=repeat('a',64); key_b text:=repeat('b',64);
 r jsonb; aa jsonb; cc jsonb;
begin
 insert into rf_private.rooms(token,state) values(tok,
 '{"team":[{"id":"a","name":"A"},{"id":"b","name":"B"},{"id":"c","name":"C"}],"queue":["a","b","c"],"busy":[],"away":[],"log":[],"day":"2026-01-01T00:00:00Z","store":"Prueba"}'::jsonb);
 insert into rf_private.admin_keys values(tok,'Kartick',sha256(convert_to(key_a,'UTF8'))),(tok,'Diyal',sha256(convert_to(key_b,'UTF8')));
 if has_schema_privilege('anon','rf_private','USAGE') or has_schema_privilege('authenticated','rf_private','USAGE')
 or has_table_privilege('anon','rf_private.rooms','UPDATE') or has_table_privilege('authenticated','rf_private.admin_keys','SELECT')
 or has_function_privilege('anon','rf_private.admin_name(uuid,text)','EXECUTE') then
 raise exception 'Permisos directos no deben existir'; end if;
 begin
 update rf_private.rooms set state=state||jsonb_build_object('queue','[]'::jsonb),version=version+1 where token=tok;
 raise exception 'Escritura antigua sin actor permitida';
 exception when insufficient_privilege then null; end;
 r:=public.rf_read_v141(tok,null,null);
 if r->>'admin' is not null or r->'state' ? 'log' then raise exception 'Lectura pública inválida'; end if;
 if to_regprocedure('public.rf_apply(uuid,bigint,jsonb)') is not null or to_regprocedure('public.rf_write(uuid,bigint,jsonb)') is not null or to_regprocedure('public.rf_apply_v14(uuid,bigint,jsonb,text)') is not null then raise exception 'RPC antigua sigue activa'; end if;
 begin
  perform public.rf_apply_v141(tok,0,'{"type":"assign","id":"a","request_id":"denied"}',null);
  raise exception 'Escritura sin credenciales permitida';
 exception when insufficient_privilege then null; end;
 begin
  perform public.rf_apply_v141(tok,0,'{"type":"assign","id":"a","request_id":"denied2"}',repeat('c',64));
  raise exception 'Clave incorrecta permitida';
 exception when insufficient_privilege then null; end;
 r:=public.rf_read_v141(tok,0,key_b);
 if r->>'admin' is distinct from 'Diyal' or r->>'unchanged' is distinct from 'true' or r ? 'state' then raise exception 'Lectura incremental inválida'; end if;
 r:=public.rf_apply_v141(tok,0,'{"type":"move","id":"c","position":1,"request_id":"move"}',key_a);
 if r->'state'->'queue' is distinct from '["a","c","b"]'::jsonb then raise exception 'Reordenación inválida'; end if;
 r:=public.rf_apply_v141(tok,1,'{"type":"assign","id":"a","request_id":"a"}',key_a); aa:=r->'state'->'busy'->0;
 r:=public.rf_apply_v141(tok,1,'{"type":"assign","id":"a","request_id":"a"}',key_a);
 if r->>'duplicate' is distinct from 'true' or r->>'version' is distinct from '2' then raise exception 'Reintento inválido'; end if;
 r:=public.rf_apply_v141(tok,1,'{"type":"move","id":"b","position":0,"request_id":"stale"}',key_b);
 if r->>'conflict' is distinct from 'true' then raise exception 'Conflicto inválido'; end if;
 r:=public.rf_apply_v141(tok,2,'{"type":"returning","id":"c","request_id":"return"}',key_b); cc:=r->'state'->'busy'->1;
 r:=public.rf_apply_v141(tok,3,'{"type":"assign","id":"b","request_id":"b"}',key_a);
 if r->'state'->'queue' is distinct from '[]'::jsonb then raise exception 'Cola ocupada inválida'; end if;
 r:=public.rf_apply_v141(tok,4,jsonb_build_object('type','finish','id','c','at',cc->>'at','attention_id',cc->>'attention_id','request_id','fin-c'),key_b);
 r:=public.rf_apply_v141(tok,4,jsonb_build_object('type','finish','id','a','at',aa->>'at','attention_id',aa->>'attention_id','request_id','fin-a'),key_a);
 if r->'state'->'queue' is distinct from '["c","a"]'::jsonb then raise exception 'FIFO de finalización inválido'; end if;
 r:=public.rf_apply_v141(tok,6,'{"type":"away","id":"c","request_id":"away"}',key_a);
 r:=public.rf_apply_v141(tok,7,'{"type":"back","id":"c","request_id":"back"}',key_b);
 if r->'state'->'queue' is distinct from '["a","c"]'::jsonb then raise exception 'Salida/reincorporación inválida'; end if;
 r:=public.rf_history_v141(tok);
 if r->'log'->0->>'actor' is distinct from 'Diyal' or r->'log'->1->>'action' is distinct from 'Sale de la cola' then raise exception 'Historial inválido'; end if;
 -- Una clave revocada no debe poder reutilizarse, ni siquiera desde la versión vigente.
 update rf_private.admin_keys set key_hash=sha256(convert_to(repeat('e',64),'UTF8')) where room_token=tok and admin='Kartick';
 r:=public.rf_read_v141(tok,8,key_a);
 if r->>'admin' is not null then raise exception 'Clave revocada aún activa'; end if;
 begin
  perform public.rf_apply_v141(tok,8,'{"type":"move","id":"c","position":0,"request_id":"revoked"}',key_a);
  raise exception 'Escritura con clave revocada permitida';
 exception when insufficient_privilege then null; end;
 delete from rf_private.rooms where token=tok;
end; $verify$;
notify pgrst,'reload schema';
commit;
-- Recoge las claves ahora: se muestran solo si se han creado en esta ejecución.
select room_token as codigo_sala, administrador, clave_privada from pg_temp.rf14_new_keys order by room_token,administrador;

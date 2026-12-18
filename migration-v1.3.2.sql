-- Retail Flow V1.3.2: migración transaccional sobre V1.2, V1.3 o V1.3.1.
-- No recrea la sala ni modifica el estado de ninguna sala existente.
-- Ejecuta una prueba dentro de una sala temporal. Si falla, la migración se revierte.
begin;
create or replace function public.rf_read(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r rf_private.rooms%rowtype;
begin
 select * into r from rf_private.rooms where token=p_token;
 if not found then raise exception 'Sala no encontrada' using errcode='42501'; end if;
 return jsonb_build_object('version',r.version,'state',r.state,'conflict',false,'protocol',132);
end; $$;

create or replace function public.rf_apply(p_token uuid,p_version bigint,p_action jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 r rf_private.rooms%rowtype;
 s jsonb; e jsonb; q jsonb; b jsonb; aw jsonb; t jsonb; logs jsonb; rot jsonb; is_returning boolean; finish_matches boolean; request_id text;
 a text; i text; n text; reason text; result text; field_name text; event text;
 idx integer; stamp text;
begin
 select * into r from rf_private.rooms where token=p_token for update;
 if not found then raise exception 'Sala no encontrada' using errcode='42501'; end if;
 if jsonb_typeof(p_action) is distinct from 'object' or octet_length(p_action::text)>4096 then
  raise exception 'Acción inválida' using errcode='22023';
 end if;
 s:=r.state; t:=s->'team'; q:=s->'queue'; b:=s->'busy'; aw:=s->'away'; logs:=s->'log'; rot:=q;
 a:=p_action->>'type'; i:=p_action->>'id'; request_id:=p_action->>'request_id';
 if request_id is not null and request_id !~ '^[A-Za-z0-9-]{1,80}$' then
  raise exception 'Identificador de acción inválido' using errcode='22023';
 end if;
 -- Reintentar una misma solicitud no vuelve a contar la atención.
 if request_id is not null and exists(select 1 from jsonb_array_elements(logs) x where x->>'request_id'=request_id) then
  return jsonb_build_object('version',r.version,'state',r.state,'conflict',false,'duplicate',true,'protocol',132);
 end if;
 finish_matches:=a='finish' and exists(
  select 1 from jsonb_array_elements(b) x
  where x->>'id'=i and x->>'at'=p_action->>'at'
  and (p_action->>'attention_id' is null or x->>'attention_id'=p_action->>'attention_id')
 );
 -- Los cambios de orden requieren versión exacta. Una finalización de otra
 -- atención activa con identificador inequívoco puede coexistir con cambios ajenos.
 if r.version is distinct from p_version and not coalesce(
  p_version<r.version and finish_matches and p_action->>'attention_id' is not null,false
 ) then
  return jsonb_build_object('version',r.version,'state',r.state,'conflict',true,'protocol',132);
 end if;
 stamp:=to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 select value, (ordinality-1)::integer into e,idx from jsonb_array_elements(t) with ordinality where value->>'id'=i;
 n:=coalesce(e->>'name','Equipo');
 case a
 when 'add' then
  n:=btrim(p_action->>'name');
  if n is null or char_length(n) not between 1 and 40 or i is null or i !~ '^[A-Za-z0-9-]{1,80}$' or e is not null or jsonb_array_length(t)>=100 or exists(select 1 from jsonb_array_elements(t) x where lower(x->>'name')=lower(n)) then raise exception 'Vendedor inválido o duplicado' using errcode='22023'; end if;
  t:=t||jsonb_build_array(jsonb_build_object('id',i,'name',n,'served',0,'sales',0,'noSale',0,'browsing',0)); rot:=rot||jsonb_build_array(i); event:='Se incorpora al equipo';
 when 'assign', 'assign_manual', 'returning' then
  if e is null or not (q ? i) or (a='assign' and (q->>0) is distinct from i) then raise exception 'El vendedor no está disponible o ha cambiado el turno' using errcode='22023'; end if;
  is_returning:=a='returning';
  rot:=rot-i;
  b:=b||jsonb_build_array(jsonb_build_object('id',i,'at',stamp,'returning',is_returning,'attention_id',gen_random_uuid()));
  t:=jsonb_set(t,array[idx::text,'served'],to_jsonb((e->>'served')::integer+1));
  if is_returning then
    t:=jsonb_set(t,array[idx::text,'returning'],to_jsonb(coalesce((e->>'returning')::integer,0)+1));
    event:='Comienza atención · Cliente recurrente';
  elsif a='assign_manual' then event:='Atención manual · Consume turno';
  else event:='Comienza atención'; end if;
 when 'prioritize' then
  if e is null or not (q ? i) then raise exception 'Vendedor no disponible' using errcode='22023'; end if;
  rot:=jsonb_build_array(i)||(rot-i); event:='Se coloca como siguiente';
 when 'skip' then
  if e is null or jsonb_array_length(q)<2 or (q->>0) is distinct from i then raise exception 'El turno ha cambiado' using errcode='22023'; end if;
  rot:=(rot-i)||jsonb_build_array(i); event:='Cede turno';
 when 'away' then
  reason:=p_action->>'reason';
  if e is null or not (q ? i) or reason is null or reason not in ('Descanso','Reposición','Caja','Otro','Fuera de jornada') then raise exception 'Pausa inválida' using errcode='22023'; end if;
  rot:=rot-i; aw:=aw||jsonb_build_array(i); event:='No disponible · '||reason;
 when 'back' then
  if e is null or not (aw ? i) then raise exception 'No está en pausa' using errcode='22023'; end if;
  aw:=aw-i; rot:=rot||jsonb_build_array(i); event:='Vuelve a la cola';
 when 'finish' then
  if e is null or not coalesce(finish_matches,false) then raise exception 'La atención ha cambiado' using errcode='22023'; end if;
  result:=p_action->>'result';
  case result when 'sale' then field_name:='sales'; event:='Finaliza · Venta'; when 'noSale' then field_name:='noSale'; event:='Finaliza · Sin venta'; when 'browsing' then field_name:='browsing'; event:='Finaliza · Solo mirando'; else raise exception 'Resultado inválido' using errcode='22023'; end case;
  select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) into b from jsonb_array_elements(b) with ordinality as z(x,ord) where x->>'id'<>i;
  rot:=rot||jsonb_build_array(i); t:=jsonb_set(t,array[idx::text,field_name],to_jsonb((e->>field_name)::integer+1));
 when 'remove' then
  if e is null or exists(select 1 from jsonb_array_elements(b) x where x->>'id'=i) then raise exception 'Finaliza primero la atención' using errcode='22023'; end if;
  t:=t-idx; rot:=rot-i; aw:=aw-i; event:='Sale del equipo';
 when 'reset' then
  if jsonb_array_length(b)>0 then raise exception 'Hay atenciones activas' using errcode='22023'; end if;
  select coalesce(jsonb_agg(x||jsonb_build_object('served',0,'sales',0,'noSale',0,'browsing',0,'returning',0) order by ord),'[]'::jsonb) into t from jsonb_array_elements(t) with ordinality as z(x,ord);
  logs:='[]'::jsonb; s:=jsonb_set(s,'{day}',to_jsonb(stamp)); n:='Equipo'; event:='Nueva jornada';
 else raise exception 'Acción desconocida' using errcode='22023';
 end case;
 logs:=jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name',n,'action',event,'time',stamp,'request_id',request_id))||logs;
 select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) into logs from jsonb_array_elements(logs) with ordinality as z(x,ord) where ord<=1000;
 select coalesce(jsonb_agg(z.id order by z.ord),'[]'::jsonb) into q from jsonb_array_elements_text(rot) with ordinality as z(id,ord) where not exists (select 1 from jsonb_array_elements(b) active where active->>'id'=z.id);
 s:=s||jsonb_build_object('rotation',rot,'team',t,'queue',q,'busy',b,'away',aw,'log',logs);
 update rf_private.rooms set state=s,version=version+1,updated_at=now() where token=p_token returning * into r;
 return jsonb_build_object('version',r.version,'state',r.state,'conflict',false,'protocol',132);
end; $$;
revoke all on function public.rf_read(uuid) from public;
revoke all on function public.rf_apply(uuid,bigint,jsonb) from public;
grant execute on function public.rf_read(uuid) to anon,authenticated;
grant execute on function public.rf_apply(uuid,bigint,jsonb) to anon,authenticated;


 
-- Prueba aislada del servidor: no utiliza los datos ni el código de la tienda.
do $verify$
declare
 token_test uuid:=gen_random_uuid();
 result jsonb;
 busy_a jsonb;
 busy_c jsonb;
begin
 insert into rf_private.rooms(token,state) values(token_test,jsonb_build_object(
 'team','[{"id":"a","name":"Prueba A","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"b","name":"Prueba B","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"c","name":"Prueba C","served":0,"sales":0,"noSale":0,"browsing":0}]'::jsonb,
 'queue','["a","b","c"]'::jsonb,'busy','[]'::jsonb,'away','[]'::jsonb,'log','[]'::jsonb,'day',now(),'store','Prueba temporal'));
 result:=public.rf_read(token_test);
 if (result->>'protocol')::integer is distinct from 132 then raise exception 'Prueba de protocolo fallida'; end if;
 result:=public.rf_apply(token_test,0,'{"type":"assign","id":"a","request_id":"test-a"}'::jsonb);
 if result->'state'->'queue' is distinct from '["b","c"]'::jsonb then raise exception 'Prueba de asignación fallida'; end if;
 busy_a:=result->'state'->'busy'->0;
 result:=public.rf_apply(token_test,0,'{"type":"assign","id":"a","request_id":"test-a"}'::jsonb);
 if (result->>'duplicate')::boolean is distinct from true or (result->>'version')::integer is distinct from 1 then raise exception 'Prueba de reintento fallida'; end if;
 result:=public.rf_apply(token_test,0,'{"type":"assign","id":"a","request_id":"test-conflict"}'::jsonb);
 if (result->>'conflict')::boolean is distinct from true then raise exception 'Prueba de conflicto fallida'; end if;
 result:=public.rf_apply(token_test,1,'{"type":"returning","id":"c","request_id":"test-c"}'::jsonb);
 busy_c:=result->'state'->'busy'->1;
 if result->'state'->'queue' is distinct from '["b"]'::jsonb then raise exception 'Prueba de recurrente fallida'; end if;
 result:=public.rf_apply(token_test,2,jsonb_build_object('type','finish','id','c','at',busy_c->>'at','attention_id',busy_c->>'attention_id','result','sale','request_id','test-finish-c'));
 if result->'state'->'queue' is distinct from '["b","c"]'::jsonb then raise exception 'Prueba de cola fallida'; end if;
 -- A y C finalizaron desde la misma versión. A aún está activo, debe poder finalizar.
 result:=public.rf_apply(token_test,2,jsonb_build_object('type','finish','id','a','at',busy_a->>'at','attention_id',busy_a->>'attention_id','result','noSale','request_id','test-finish-a'));
 if result->'state'->'queue' is distinct from '["b","c","a"]'::jsonb or (result->>'version')::integer is distinct from 4 then raise exception 'Prueba de finalizaciones independientes fallida'; end if;
 result:=public.rf_apply(token_test,2,jsonb_build_object('type','finish','id','a','at',busy_a->>'at','attention_id',busy_a->>'attention_id','result','noSale','request_id','test-finish-a'));
 if (result->>'duplicate')::boolean is distinct from true or (result->'state'->'team'->0->>'noSale')::integer is distinct from 1 or (result->'state'->'team'->2->>'served')::integer is distinct from 1 or (result->'state'->'team'->2->>'sales')::integer is distinct from 1 then raise exception 'Prueba de contadores fallida'; end if;
 -- No se puede finalizar por segunda vez con una solicitud nueva.
 result:=public.rf_apply(token_test,2,jsonb_build_object('type','finish','id','a','at',busy_a->>'at','attention_id',busy_a->>'attention_id','result','sale','request_id','test-other-finish'));
 if (result->>'conflict')::boolean is distinct from true then raise exception 'Prueba de finalización duplicada fallida'; end if;
 result:=public.rf_apply(token_test,4,'{"type":"prioritize","id":"a","request_id":"test-prioritize"}'::jsonb);
 if result->'state'->'queue' is distinct from '["a","b","c"]'::jsonb then raise exception 'Prueba de prioridad fallida'; end if;
 result:=public.rf_apply(token_test,5,'{"type":"assign_manual","id":"c","request_id":"test-manual"}'::jsonb);
 busy_c:=result->'state'->'busy'->0;
 if result->'state'->'queue' is distinct from '["a","b"]'::jsonb then raise exception 'Prueba de asignación manual fallida'; end if;
 result:=public.rf_apply(token_test,6,'{"type":"away","id":"a","reason":"Descanso"}'::jsonb);
 result:=public.rf_apply(token_test,7,'{"type":"back","id":"a"}'::jsonb);
 if result->'state'->'queue' is distinct from '["b","a"]'::jsonb then raise exception 'Prueba de pausa fallida'; end if;
 result:=public.rf_apply(token_test,8,'{"type":"skip","id":"b"}'::jsonb);
 result:=public.rf_apply(token_test,9,'{"type":"add","id":"d","name":"Prueba D"}'::jsonb);
 result:=public.rf_apply(token_test,10,'{"type":"remove","id":"d"}'::jsonb);
 if result->'state'->'queue' is distinct from '["a","b"]'::jsonb then raise exception 'Prueba de altas y bajas fallida'; end if;
 result:=public.rf_apply(token_test,11,jsonb_build_object('type','finish','id','c','at',busy_c->>'at','attention_id',busy_c->>'attention_id','result','browsing'));
 if result->'state'->'queue' is distinct from '["a","b","c"]'::jsonb then raise exception 'Prueba de reincorporación fallida'; end if;
 result:=public.rf_apply(token_test,12,'{"type":"reset","request_id":"test-reset"}'::jsonb);
 if (result->'state'->'team'->2->>'served')::integer is distinct from 0 or result->'state'->'queue' is distinct from '["a","b","c"]'::jsonb then raise exception 'Prueba de jornada fallida'; end if;
 delete from rf_private.rooms where token=token_test;
end;
$verify$;
commit;
select 'Retail Flow V1.3.2: migración y pruebas SQL correctas' as resultado;

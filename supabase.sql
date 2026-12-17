-- Ejecutar una vez en SQL Editor de Supabase. No utilizar la clave service_role en el navegador.
-- La sala funciona con un UUID privado de alta entropía como credencial compartida.
create schema if not exists rf_private;
revoke all on schema rf_private from public, anon, authenticated;
create table if not exists rf_private.rooms (
  token uuid primary key default gen_random_uuid(),
  version bigint not null default 0,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
revoke all on rf_private.rooms from public, anon, authenticated;
alter table rf_private.rooms enable row level security;

create or replace function public.rf_read(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r rf_private.rooms%rowtype;
begin
 select * into r from rf_private.rooms where token=p_token;
 if not found then raise exception 'Sala no encontrada' using errcode='42501'; end if;
 return jsonb_build_object('version',r.version,'state',r.state,'conflict',false);
end; $$;

-- Eliminar la antigua RPC que permitía sustituir el estado completo.
drop function if exists public.rf_write(uuid,bigint,jsonb);
create or replace function public.rf_apply(p_token uuid,p_version bigint,p_action jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 r rf_private.rooms%rowtype;
 s jsonb; e jsonb; q jsonb; b jsonb; aw jsonb; t jsonb; logs jsonb;
 a text; i text; n text; reason text; result text; field_name text; event text;
 idx integer; stamp text := to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
 select * into r from rf_private.rooms where token=p_token for update;
 if not found then raise exception 'Sala no encontrada' using errcode='42501'; end if;
 if r.version is distinct from p_version then
  return jsonb_build_object('version',r.version,'state',r.state,'conflict',true);
 end if;
 if jsonb_typeof(p_action) is distinct from 'object' or octet_length(p_action::text)>4096 then
  raise exception 'Acción inválida' using errcode='22023';
 end if;
 s:=r.state; t:=s->'team'; q:=s->'queue'; b:=s->'busy'; aw:=s->'away'; logs:=s->'log';
 a:=p_action->>'type'; i:=p_action->>'id';
 select value, (ordinality-1)::integer into e,idx from jsonb_array_elements(t) with ordinality where value->>'id'=i;
 n:=coalesce(e->>'name','Equipo');
 case a
 when 'add' then
  n:=btrim(p_action->>'name');
  if n is null or char_length(n) not between 1 and 40 or i is null or i !~ '^[A-Za-z0-9-]{1,80}$' or e is not null or jsonb_array_length(t)>=100 or exists(select 1 from jsonb_array_elements(t) x where lower(x->>'name')=lower(n)) then raise exception 'Vendedor inválido o duplicado' using errcode='22023'; end if;
  t:=t||jsonb_build_array(jsonb_build_object('id',i,'name',n,'served',0,'sales',0,'noSale',0,'browsing',0)); q:=q||jsonb_build_array(i); event:='Se incorpora al equipo';
 when 'assign' then
  if e is null or (q->>0) is distinct from i then raise exception 'El siguiente vendedor ha cambiado' using errcode='22023'; end if;
  q:=q-0; b:=b||jsonb_build_array(jsonb_build_object('id',i,'at',stamp)); t:=jsonb_set(t,array[idx::text,'served'],to_jsonb((e->>'served')::integer+1)); event:='Comienza atención';
 when 'skip' then
  if e is null or jsonb_array_length(q)<2 or (q->>0) is distinct from i then raise exception 'El turno ha cambiado' using errcode='22023'; end if;
  q:=(q-0)||jsonb_build_array(i); event:='Cede turno';
 when 'away' then
  reason:=p_action->>'reason';
  if e is null or not (q ? i) or reason is null or reason not in ('Descanso','Reposición','Caja','Otro','Fuera de jornada') then raise exception 'Pausa inválida' using errcode='22023'; end if;
  q:=q-i; aw:=aw||jsonb_build_array(i); event:='No disponible · '||reason;
 when 'back' then
  if e is null or not (aw ? i) then raise exception 'No está en pausa' using errcode='22023'; end if;
  aw:=aw-i; q:=q||jsonb_build_array(i); event:='Vuelve a la cola';
 when 'finish' then
  if e is null or not exists(select 1 from jsonb_array_elements(b) x where x->>'id'=i and x->>'at'=p_action->>'at') then raise exception 'La atención ha cambiado' using errcode='22023'; end if;
  result:=p_action->>'result';
  case result when 'sale' then field_name:='sales'; event:='Finaliza · Venta'; when 'noSale' then field_name:='noSale'; event:='Finaliza · Sin venta'; when 'browsing' then field_name:='browsing'; event:='Finaliza · Solo mirando'; else raise exception 'Resultado inválido' using errcode='22023'; end case;
  select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) into b from jsonb_array_elements(b) with ordinality as z(x,ord) where x->>'id'<>i;
  q:=q||jsonb_build_array(i); t:=jsonb_set(t,array[idx::text,field_name],to_jsonb((e->>field_name)::integer+1));
 when 'remove' then
  if e is null or exists(select 1 from jsonb_array_elements(b) x where x->>'id'=i) then raise exception 'Finaliza primero la atención' using errcode='22023'; end if;
  t:=t-idx; q:=q-i; aw:=aw-i; event:='Sale del equipo';
 when 'reset' then
  if jsonb_array_length(b)>0 then raise exception 'Hay atenciones activas' using errcode='22023'; end if;
  select coalesce(jsonb_agg(x||jsonb_build_object('served',0,'sales',0,'noSale',0,'browsing',0) order by ord),'[]'::jsonb) into t from jsonb_array_elements(t) with ordinality as z(x,ord);
  logs:='[]'::jsonb; s:=jsonb_set(s,'{day}',to_jsonb(stamp)); n:='Equipo'; event:='Nueva jornada';
 else raise exception 'Acción desconocida' using errcode='22023';
 end case;
 logs:=jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name',n,'action',event,'time',stamp))||logs;
 select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) into logs from jsonb_array_elements(logs) with ordinality as z(x,ord) where ord<=1000;
 s:=s||jsonb_build_object('team',t,'queue',q,'busy',b,'away',aw,'log',logs);
 update rf_private.rooms set state=s,version=version+1,updated_at=now() where token=p_token returning * into r;
 return jsonb_build_object('version',r.version,'state',r.state,'conflict',false);
end; $$;
revoke all on function public.rf_read(uuid) from public;
revoke all on function public.rf_apply(uuid,bigint,jsonb) from public;
grant execute on function public.rf_read(uuid) to anon,authenticated;
grant execute on function public.rf_apply(uuid,bigint,jsonb) to anon,authenticated;


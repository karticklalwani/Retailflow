-- OPCIONAL: si pierdes una clave o quieres revocarla. Ejecutar en SQL Editor.
-- Sustituir UUID_DE_TU_SALA por el mismo código privado de la sala y elegir
-- SOLO Kartick o Diyal. No ejecutar como parte de una actualización normal.
-- El usuario deberá activar administración en su móvil con la nueva clave.
-- El historial y cola quedan intactos; la otra clave sigue funcionando.
begin;
drop table if exists pg_temp.rf14_recovery;
create temp table rf14_recovery (room_token uuid, administrador text, clave_privada text) on commit preserve rows;
insert into pg_temp.rf14_recovery
select token,'Kartick',replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','')
from rf_private.rooms where token='UUID_DE_TU_SALA'::uuid for update;
do $$
begin
 if (select count(*) from pg_temp.rf14_recovery)<>1 then raise exception 'Sala no encontrada'; end if;
end $$;
insert into rf_private.admin_keys(room_token,admin,key_hash)
select room_token,administrador,sha256(convert_to(clave_privada,'UTF8')) from pg_temp.rf14_recovery
on conflict(room_token,admin) do update set key_hash=excluded.key_hash;
commit;
select administrador,clave_privada from pg_temp.rf14_recovery;

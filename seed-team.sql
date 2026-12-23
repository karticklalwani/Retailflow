-- El bloque siguiente solo se ejecuta al crear una nueva sala.
-- Solo instalación NUEVA: ejecuta una vez, antes de migration-v1.4.1.sql. Guarda el token de forma privada.
insert into rf_private.rooms(state) values (
 jsonb_build_object('team','[{"id":"vendedor-1","name":"Kartick"},{"id":"vendedor-2","name":"Felipa"},{"id":"vendedor-3","name":"Rahul"},{"id":"vendedor-4","name":"Diyal"},{"id":"vendedor-5","name":"Nishu"},{"id":"vendedor-6","name":"Ana"},{"id":"vendedor-7","name":"Yogesh"}]'::jsonb,'queue','["vendedor-1","vendedor-2","vendedor-3","vendedor-4","vendedor-5","vendedor-6","vendedor-7"]'::jsonb,'busy','[]'::jsonb,
 'away','[]'::jsonb,'log','[]'::jsonb,'day',now(),'store','Mi tienda')
) returning token as codigo_privado_de_sala;
-- Para revocar el acceso, un administrador puede reemplazar el token desde SQL Editor:
-- update rf_private.rooms set token=gen_random_uuid() where token='UUID_ANTERIOR' returning token;
